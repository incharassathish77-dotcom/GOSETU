import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type {
  OrganizationSettings,
  StakeholderAccount,
  UserRole,
} from '../src/types/gosetu.ts';
import type { StoredUser } from './store.ts';
import { readDb } from './store.ts';

const TOKEN_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  linkedEntityId?: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: {
    user: StoredUser;
    account: StakeholderAccount;
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signAuthToken(user: StoredUser): string {
  const payload: AuthTokenPayload = {
    userId: user.id,
    role: user.role,
    linkedEntityId: user.linkedEntityId,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf-8')
    ) as AuthTokenPayload;
    if (!payload.userId || !payload.role || !payload.exp) return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function computeInitials(fullName: string): string {
  const words = fullName
    .replace(/^Dr\.\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'GS';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function getRoleMetadata(role: UserRole): {
  roleLabel: string;
  accessScopeSummary: string;
  restrictionsNote: string;
} {
  switch (role) {
    case 'admin':
      return {
        roleLabel: 'Organization Administrator',
        accessScopeSummary:
          'Full operational oversight across farmer and animal registries, staff allocation, request triage, veterinarian assignment, follow-up monitoring, and reports.',
        restrictionsNote:
          'Administrative coordination role; clinical diagnoses and prescriptions are authored solely by Veterinarians.',
      };
    case 'field_officer':
      return {
        roleLabel: 'Field Officer',
        accessScopeSummary:
          'Assigned farmers, farm visit execution, observation recording, veterinary assistance request submission, and follow-up status updates.',
        restrictionsNote:
          'Observation and coordination only. Disease diagnosis and treatment prescription tools are restricted to Veterinarians.',
      };
    case 'veterinarian':
      return {
        roleLabel: 'Veterinarian',
        accessScopeSummary:
          'Assigned veterinary cases, animal health history review, clinical examination, diagnosis, treatment documentation, follow-up scheduling, and case closure.',
        restrictionsNote:
          'Only licensed Veterinarians may enter clinical assessments, diagnoses, and treatment decisions.',
      };
    case 'farmer':
      return {
        roleLabel: 'Farmer',
        accessScopeSummary:
          'Farmer profile, registered livestock list, animal health updates, veterinary assistance request submission, request status tracking, and follow-up instructions.',
        restrictionsNote:
          'Self-service portal scoped strictly to household livestock records.',
      };
  }
}

export function toStakeholderAccount(
  user: StoredUser,
  settings: OrganizationSettings
): StakeholderAccount {
  const meta = getRoleMetadata(user.role);
  return {
    id: user.id,
    role: user.role,
    roleLabel: meta.roleLabel,
    fullName: user.fullName,
    initials: computeInitials(user.fullName),
    email: user.email,
    organization: settings.organizationName,
    territoryOrUnit: user.territoryOrUnit || settings.territoryOrUnit,
    linkedEntityId: user.linkedEntityId,
    accessScopeSummary: meta.accessScopeSummary,
    restrictionsNote: meta.restrictionsNote,
  };
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  req.auth = {
    user,
    account: toStakeholderAccount(user, db.settings),
  };
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.auth.user.role)) {
      res.status(403).json({
        error: 'You do not have permission to perform this action.',
      });
      return;
    }
    next();
  };
}
