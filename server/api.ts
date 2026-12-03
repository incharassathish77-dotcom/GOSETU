import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  hashPassword,
  requireAuth,
  requireRole,
  signAuthToken,
  toStakeholderAccount,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  readDb,
  updateDb,
  type DatabaseState,
  type StoredNotification,
  type StoredUser,
} from './store.ts';
import type {
  AnimalGender,
  AnimalHealthStatus,
  AnimalRecord,
  AnimalType,
  ConsultationDetails,
  FarmVisitRecord,
  FarmerRecord,
  FarmerStatus,
  FieldOfficerOption,
  FollowUpRecord,
  LactationStage,
  NotificationItem,
  UserRole,
  VeterinarianRecord,
  VeterinaryCaseRecord,
  VeterinaryCaseStatus,
  VisitObservation,
  WorkspacePayload,
} from '../src/types/gosetu.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDisplayDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatIsoToDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return formatDisplayDate(parsed);
}

function formatTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateTimeLabel(date: Date = new Date()): string {
  return `${formatDisplayDate(date)} · ${formatTimeLabel(date)}`;
}

function nextSequentialId(
  existingIds: string[],
  prefix: string,
  startAt: number
): string {
  const maxNum = existingIds.reduce((max, id) => {
    if (!id.startsWith(prefix)) return max;
    const n = Number.parseInt(id.slice(prefix.length), 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, startAt - 1);
  return `${prefix}${maxNum + 1}`;
}

function nextRequestId(cases: VeterinaryCaseRecord[]): string {
  const year = new Date().getFullYear();
  const prefix = `REQ-${year}-`;
  const maxNum = cases.reduce((max, c) => {
    const tail = c.caseId.split('-').pop() ?? '0';
    const n = Number.parseInt(tail, 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 1000);
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

function addNotification(
  db: DatabaseState,
  title: string,
  detail: string,
  category: NotificationItem['category'],
  targetRoles?: UserRole[],
  targetEntityIds?: string[]
): void {
  const item: StoredNotification = {
    id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title,
    detail,
    timestamp: formatDateTimeLabel(),
    category,
    unread: true,
    targetRoles,
    targetEntityIds,
  };
  db.notifications.unshift(item);
  if (db.notifications.length > 60) {
    db.notifications = db.notifications.slice(0, 60);
  }
}

function isNotificationVisibleToUser(
  item: StoredNotification,
  user: StoredUser
): boolean {
  if (user.role === 'admin') return true;
  if (
    item.targetEntityIds &&
    user.linkedEntityId &&
    item.targetEntityIds.includes(user.linkedEntityId)
  ) {
    return true;
  }
  if (item.targetRoles && item.targetRoles.includes(user.role)) {
    return !item.targetEntityIds;
  }
  return false;
}

function sanitizeNotification(item: StoredNotification): NotificationItem {
  return {
    id: item.id,
    title: item.title,
    detail: item.detail,
    timestamp: item.timestamp,
    category: item.category,
    unread: item.unread,
  };
}

function buildWorkspacePayload(
  db: DatabaseState,
  user: StoredUser
): WorkspacePayload {
  const account = toStakeholderAccount(user, db.settings);
  const userByEntity = new Map<string, StoredUser>();
  for (const u of db.users) {
    if (u.linkedEntityId) {
      userByEntity.set(u.linkedEntityId, u);
    }
  }

  const filterNotifications = () =>
    db.notifications
      .filter((n) => isNotificationVisibleToUser(n, user))
      .map(sanitizeNotification);

  if (user.role === 'admin') {
    return {
      account,
      settings: db.settings,
      farmers: db.farmers.map((f) => {
        const linked = userByEntity.get(f.farmerId);
        return {
          ...f,
          email: linked?.email ?? f.email,
          hasLogin: Boolean(linked),
        };
      }),
      animals: db.animals,
      officers: db.officers.map((o) => {
        const linked = userByEntity.get(o.id);
        return {
          ...o,
          email: linked?.email ?? o.email,
          hasLogin: Boolean(linked),
        };
      }),
      veterinarians: db.veterinarians.map((v) => {
        const linked = userByEntity.get(v.id);
        return {
          ...v,
          email: linked?.email ?? v.email,
          hasLogin: Boolean(linked),
        };
      }),
      visits: db.visits,
      cases: db.cases,
      followUps: db.followUps,
      notifications: filterNotifications(),
    };
  }

  if (user.role === 'field_officer') {
    const officerId = user.linkedEntityId ?? '';
    const visits = db.visits.filter((v) => v.fieldOfficerId === officerId);
    const followUps = db.followUps.filter(
      (f) => f.assignedOfficerId === officerId
    );
    const farmerIds = new Set<string>(
      db.farmers
        .filter((f) => f.assignedOfficerId === officerId)
        .map((f) => f.farmerId)
    );
    for (const v of visits) farmerIds.add(v.farmerId);
    for (const fu of followUps) farmerIds.add(fu.farmerId);

    const farmers = db.farmers.filter((f) => farmerIds.has(f.farmerId));
    const animals = db.animals.filter((a) => farmerIds.has(a.farmerId));
    const cases = db.cases.filter(
      (c) =>
        farmerIds.has(c.farmerId) ||
        (c.reportedByRole === 'field_officer' &&
          c.reportedBy.includes(user.fullName))
    );

    return {
      account,
      settings: db.settings,
      farmers,
      animals,
      officers: db.officers.filter((o) => o.id === officerId),
      veterinarians: [],
      visits,
      cases,
      followUps,
      notifications: filterNotifications(),
    };
  }

  if (user.role === 'veterinarian') {
    const vetId = user.linkedEntityId ?? '';
    const cases = db.cases.filter((c) => c.assignedVetId === vetId);
    const caseIds = new Set(cases.map((c) => c.caseId));
    const farmerIds = new Set(cases.map((c) => c.farmerId));
    const animalIds = new Set(cases.map((c) => c.animalId));
    const followUps = db.followUps.filter((f) => caseIds.has(f.caseId));
    const farmers = db.farmers.filter((f) => farmerIds.has(f.farmerId));
    const animals = db.animals.filter((a) => animalIds.has(a.animalId));

    return {
      account,
      settings: db.settings,
      farmers,
      animals,
      officers: [],
      veterinarians: db.veterinarians.filter((v) => v.id === vetId),
      visits: [],
      cases,
      followUps,
      notifications: filterNotifications(),
    };
  }

  // Farmer role: strictly household records
  const farmerId = user.linkedEntityId ?? '';
  const farmers = db.farmers.filter((f) => f.farmerId === farmerId);
  const animals = db.animals.filter((a) => a.farmerId === farmerId);
  const cases = db.cases.filter((c) => c.farmerId === farmerId);
  const followUps = db.followUps.filter((f) => f.farmerId === farmerId);

  return {
    account,
    settings: db.settings,
    farmers,
    animals,
    officers: [],
    veterinarians: [],
    visits: [],
    cases,
    followUps,
    notifications: filterNotifications(),
  };
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function parseList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- Health & Auth ---
  app.get('/api', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'GOSETU API' });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const db = readDb();
    const hasAdmin = db.users.some((u) => u.role === 'admin');
    res.json({
      needsAdminSetup: !hasAdmin,
      hasAdmin,
      organizationName: db.settings.organizationName,
    });
  });

  app.post('/api/auth/setup-admin', (req: Request, res: Response) => {
    const organizationName = asString(req.body?.organizationName);
    const territoryOrUnit = asString(req.body?.territoryOrUnit);
    const fullName = asString(req.body?.fullName);
    const email = asString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (organizationName.length < 2) {
      res
        .status(400)
        .json({ error: 'Enter your organization or cooperative name.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Enter the administrator full name.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res
        .status(400)
        .json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res
        .status(400)
        .json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const result = updateDb((db) => {
      if (db.users.some((u) => u.role === 'admin')) {
        return { conflict: true as const };
      }

      db.settings.organizationName = organizationName;
      db.settings.territoryOrUnit = territoryOrUnit || 'Headquarters';

      const adminUser: StoredUser = {
        id: 'USR-ADM-1',
        email,
        passwordHash: hashPassword(password),
        role: 'admin',
        fullName,
        territoryOrUnit: db.settings.territoryOrUnit,
        createdAt: new Date().toISOString(),
      };
      db.users.push(adminUser);

      return {
        conflict: false as const,
        user: adminUser,
        settings: db.settings,
      };
    });

    if (result.conflict) {
      res.status(409).json({
        error: 'An administrator account already exists. Please sign in.',
      });
      return;
    }

    const token = signAuthToken(result.user);
    const account = toStakeholderAccount(result.user, result.settings);
    res.status(201).json({ token, account });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const role = req.body?.role as UserRole;
    const fullName = asString(req.body?.fullName);
    const email = asString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const organizationName = asString(req.body?.organizationName);
    const territoryOrUnit = asString(req.body?.territoryOrUnit);
    const phone = asString(req.body?.phone).replace(/\D/g, '');
    const village = asString(req.body?.village);
    const qualification = asString(req.body?.qualification) || 'BVSc & AH';

    if (
      role !== 'admin' &&
      role !== 'field_officer' &&
      role !== 'veterinarian' &&
      role !== 'farmer'
    ) {
      res.status(400).json({ error: 'Select a valid account role.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Enter your full name.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res
        .status(400)
        .json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    if (role === 'admin' && organizationName.length < 2) {
      res
        .status(400)
        .json({ error: 'Enter your organization or cooperative name.' });
      return;
    }
    if (role !== 'admin' && phone.length < 7) {
      res.status(400).json({ error: 'Enter a valid phone number.' });
      return;
    }
    if (role === 'farmer' && village.length < 2) {
      res.status(400).json({ error: 'Enter your village or locality name.' });
      return;
    }

    const result = updateDb((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return {
          status: 409 as const,
          error: 'An account with this email address already exists.',
        };
      }

      if (role === 'admin') {
        if (db.users.some((u) => u.role === 'admin')) {
          return {
            status: 403 as const,
            error:
              'An Organization Administrator already exists. Sign in as administrator or choose Field Officer, Veterinarian, or Farmer.',
          };
        }

        db.settings.organizationName = organizationName;
        db.settings.territoryOrUnit = territoryOrUnit || 'Headquarters';

        const adminUser: StoredUser = {
          id: 'USR-ADM-1',
          email,
          passwordHash: hashPassword(password),
          role: 'admin',
          fullName,
          territoryOrUnit: db.settings.territoryOrUnit,
          createdAt: new Date().toISOString(),
        };
        db.users.push(adminUser);

        return {
          status: 201 as const,
          user: adminUser,
          settings: db.settings,
        };
      }

      if (role === 'field_officer') {
        const officerId = nextSequentialId(
          db.officers.map((o) => o.id),
          'FO-',
          101
        );
        const subCluster = territoryOrUnit || 'Central Cluster';
        const officer: FieldOfficerOption = {
          id: officerId,
          name: fullName,
          subCluster,
          phone,
          villages: [],
          status: 'Active',
          email,
          hasLogin: true,
        };
        db.officers.push(officer);

        const officerUser: StoredUser = {
          id: `USR-${officerId}`,
          email,
          passwordHash: hashPassword(password),
          role: 'field_officer',
          fullName,
          territoryOrUnit: subCluster,
          linkedEntityId: officerId,
          createdAt: new Date().toISOString(),
        };
        db.users.push(officerUser);

        addNotification(
          db,
          `Field Officer registered: ${fullName}`,
          `Joined ${subCluster} via account registration.`,
          'Registry',
          ['admin']
        );

        return {
          status: 201 as const,
          user: officerUser,
          settings: db.settings,
        };
      }

      if (role === 'veterinarian') {
        const vetId = nextSequentialId(
          db.veterinarians.map((v) => v.id),
          'VET-',
          101
        );
        const cluster = territoryOrUnit || 'Central Cluster';
        const vet: VeterinarianRecord = {
          id: vetId,
          name: fullName,
          qualification,
          specialization: 'General Veterinary Practice',
          phone,
          clusters: [cluster],
          availability: 'Available',
          email,
          hasLogin: true,
        };
        db.veterinarians.push(vet);

        const vetUser: StoredUser = {
          id: `USR-${vetId}`,
          email,
          passwordHash: hashPassword(password),
          role: 'veterinarian',
          fullName,
          territoryOrUnit: cluster,
          linkedEntityId: vetId,
          createdAt: new Date().toISOString(),
        };
        db.users.push(vetUser);

        addNotification(
          db,
          `Veterinarian registered: ${fullName}`,
          `${qualification} · ${cluster}`,
          'Registry',
          ['admin']
        );

        return {
          status: 201 as const,
          user: vetUser,
          settings: db.settings,
        };
      }

      // Farmer registration
      if (db.farmers.some((f) => f.phone === phone)) {
        return {
          status: 409 as const,
          error: 'A farmer with this phone number is already registered.',
        };
      }

      const farmerId = nextSequentialId(
        db.farmers.map((f) => f.farmerId),
        'FRM-',
        1001
      );
      const subCluster = territoryOrUnit || 'General Cluster';
      const farmer: FarmerRecord = {
        farmerId,
        fullName,
        phone,
        village,
        subCluster,
        address: village,
        assignedOfficerId: 'UNASSIGNED',
        assignedOfficerName: 'Unassigned',
        registeredSince: formatDisplayDate(),
        status: 'Active',
        email,
        hasLogin: true,
      };
      db.farmers.unshift(farmer);

      const farmerUser: StoredUser = {
        id: `USR-${farmerId}`,
        email,
        passwordHash: hashPassword(password),
        role: 'farmer',
        fullName,
        territoryOrUnit: `Village ${village} · Member #${farmerId}`,
        linkedEntityId: farmerId,
        createdAt: new Date().toISOString(),
      };
      db.users.push(farmerUser);

      addNotification(
        db,
        `Farmer account created: ${fullName}`,
        `Registered from ${village} (${subCluster}).`,
        'Registry',
        ['admin']
      );

      return {
        status: 201 as const,
        user: farmerUser,
        settings: db.settings,
      };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signAuthToken(result.user);
    const account = toStakeholderAccount(result.user, result.settings);
    res.status(201).json({ token, account });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = asString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Enter both email address and password.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const token = signAuthToken(user);
    const account = toStakeholderAccount(user, db.settings);
    res.json({ token, account });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ account: req.auth!.account });
  });

  // --- Workspace Read ---
  app.get(
    '/api/workspace',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const db = readDb();
      res.json(buildWorkspacePayload(db, req.auth!.user));
    }
  );

  // --- Organization Settings ---
  app.put(
    '/api/settings',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const organizationName = asString(req.body?.organizationName);
      const territoryOrUnit = asString(req.body?.territoryOrUnit);
      const supportPhone = asString(req.body?.supportPhone);
      const supportHours = asString(req.body?.supportHours);
      const urgentAlertsEnabled = Boolean(req.body?.urgentAlertsEnabled);
      const overdueAlertsEnabled = Boolean(req.body?.overdueAlertsEnabled);

      if (organizationName.length < 2) {
        res.status(400).json({ error: 'Organization name is required.' });
        return;
      }

      const settings = updateDb((db) => {
        db.settings = {
          organizationName,
          territoryOrUnit: territoryOrUnit || db.settings.territoryOrUnit,
          supportPhone,
          supportHours: supportHours || '08:00 AM – 06:00 PM',
          urgentAlertsEnabled,
          overdueAlertsEnabled,
        };
        return db.settings;
      });

      res.json({ settings });
    }
  );

  // --- Field Officers ---
  app.post(
    '/api/officers',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const name = asString(req.body?.name);
      const subCluster = asString(req.body?.subCluster);
      const phone = asString(req.body?.phone);
      const villages = parseList(req.body?.villages);
      const status = req.body?.status === 'On Leave' ? 'On Leave' : 'Active';
      const email = asString(req.body?.email).toLowerCase();
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2) {
        res.status(400).json({ error: 'Enter the field officer name.' });
        return;
      }
      if (subCluster.length < 2) {
        res
          .status(400)
          .json({ error: 'Enter a sub-cluster or territory name.' });
        return;
      }
      if (phone.length < 7) {
        res.status(400).json({ error: 'Enter a valid phone number.' });
        return;
      }
      if (email) {
        if (!EMAIL_REGEX.test(email)) {
          res.status(400).json({ error: 'Enter a valid login email address.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({
            error: 'Login password must be at least 8 characters long.',
          });
          return;
        }
      }

      const result = updateDb((db) => {
        if (email && db.users.some((u) => u.email.toLowerCase() === email)) {
          return {
            error: 'An account with this email already exists.' as const,
          };
        }

        const id = nextSequentialId(
          db.officers.map((o) => o.id),
          'FO-',
          101
        );
        const officer: FieldOfficerOption = {
          id,
          name,
          subCluster,
          phone,
          villages,
          status,
          email: email || undefined,
          hasLogin: Boolean(email),
        };
        db.officers.push(officer);

        if (email) {
          db.users.push({
            id: `USR-${id}`,
            email,
            passwordHash: hashPassword(password),
            role: 'field_officer',
            fullName: name,
            territoryOrUnit: subCluster,
            linkedEntityId: id,
            createdAt: new Date().toISOString(),
          });
        }

        addNotification(
          db,
          `Field Officer added: ${name}`,
          `Assigned to ${subCluster}.`,
          'Registry',
          ['admin']
        );

        return { officer };
      });

      if ('error' in result) {
        res.status(409).json({ error: result.error });
        return;
      }

      res.status(201).json({ officer: result.officer });
    }
  );

  app.post(
    '/api/officers/reassign-farmer',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const farmerId = asString(req.body?.farmerId);
      const newOfficerId = asString(req.body?.newOfficerId);

      const result = updateDb((db) => {
        const farmer = db.farmers.find((f) => f.farmerId === farmerId);
        const officer = db.officers.find((o) => o.id === newOfficerId);
        if (!farmer || !officer) {
          return { notFound: true as const };
        }

        farmer.assignedOfficerId = officer.id;
        farmer.assignedOfficerName = officer.name;

        addNotification(
          db,
          'Farmer assignment updated',
          `${farmer.fullName} assigned to Field Officer ${officer.name}.`,
          'Field Operations',
          ['admin', 'field_officer'],
          [officer.id, farmer.farmerId]
        );

        return { farmer };
      });

      if ('notFound' in result) {
        res.status(404).json({ error: 'Farmer or Field Officer not found.' });
        return;
      }
      res.json({ farmer: result.farmer });
    }
  );

  // --- Veterinarians ---
  app.post(
    '/api/veterinarians',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const name = asString(req.body?.name);
      const qualification = asString(req.body?.qualification);
      const specialization = asString(req.body?.specialization);
      const phone = asString(req.body?.phone);
      const clusters = parseList(req.body?.clusters);
      const availability =
        req.body?.availability === 'In Field' ||
        req.body?.availability === 'Off Duty'
          ? req.body.availability
          : 'Available';
      const email = asString(req.body?.email).toLowerCase();
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2) {
        res.status(400).json({ error: 'Enter the veterinarian name.' });
        return;
      }
      if (qualification.length < 2) {
        res.status(400).json({ error: 'Enter veterinary qualification.' });
        return;
      }
      if (phone.length < 7) {
        res.status(400).json({ error: 'Enter a valid phone number.' });
        return;
      }
      if (email) {
        if (!EMAIL_REGEX.test(email)) {
          res.status(400).json({ error: 'Enter a valid login email address.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({
            error: 'Login password must be at least 8 characters long.',
          });
          return;
        }
      }

      const result = updateDb((db) => {
        if (email && db.users.some((u) => u.email.toLowerCase() === email)) {
          return {
            error: 'An account with this email already exists.' as const,
          };
        }

        const id = nextSequentialId(
          db.veterinarians.map((v) => v.id),
          'VET-',
          101
        );
        const veterinarian: VeterinarianRecord = {
          id,
          name,
          qualification,
          specialization: specialization || 'General Veterinary Practice',
          phone,
          clusters,
          availability,
          email: email || undefined,
          hasLogin: Boolean(email),
        };
        db.veterinarians.push(veterinarian);

        if (email) {
          db.users.push({
            id: `USR-${id}`,
            email,
            passwordHash: hashPassword(password),
            role: 'veterinarian',
            fullName: name,
            territoryOrUnit: clusters.join(', ') || 'Veterinary Clinical Panel',
            linkedEntityId: id,
            createdAt: new Date().toISOString(),
          });
        }

        addNotification(
          db,
          `Veterinarian added: ${name}`,
          `${qualification} · ${veterinarian.specialization}`,
          'Registry',
          ['admin']
        );

        return { veterinarian };
      });

      if ('error' in result) {
        res.status(409).json({ error: result.error });
        return;
      }

      res.status(201).json({ veterinarian: result.veterinarian });
    }
  );

  app.patch(
    '/api/veterinarians/:id',
    requireAuth,
    requireRole('admin', 'veterinarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const vetId = asString(req.params.id);
      if (
        req.auth!.user.role === 'veterinarian' &&
        req.auth!.user.linkedEntityId !== vetId
      ) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      const availability = req.body?.availability;
      if (
        availability !== 'Available' &&
        availability !== 'In Field' &&
        availability !== 'Off Duty'
      ) {
        res.status(400).json({ error: 'Invalid availability status.' });
        return;
      }

      const updated = updateDb((db) => {
        const vet = db.veterinarians.find((v) => v.id === vetId);
        if (!vet) return null;
        vet.availability = availability;
        return vet;
      });

      if (!updated) {
        res.status(404).json({ error: 'Veterinarian not found.' });
        return;
      }

      res.json({ veterinarian: updated });
    }
  );

  // --- Farmers ---
  app.post(
    '/api/farmers',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const fullName = asString(req.body?.fullName);
      const phone = asString(req.body?.phone).replace(/\D/g, '');
      const alternatePhone = asString(req.body?.alternatePhone).replace(
        /\D/g,
        ''
      );
      const village = asString(req.body?.village);
      const subCluster = asString(req.body?.subCluster);
      const address = asString(req.body?.address);
      const requestedOfficerId = asString(req.body?.assignedOfficerId);
      const status: FarmerStatus =
        req.body?.status === 'Inactive' ? 'Inactive' : 'Active';
      const notes = asString(req.body?.notes);
      const email = asString(req.body?.email).toLowerCase();
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';

      if (fullName.length < 3) {
        res.status(400).json({ error: 'Enter the farmer full name.' });
        return;
      }
      if (phone.length < 7) {
        res.status(400).json({ error: 'Enter a valid primary phone number.' });
        return;
      }
      if (!village || !address) {
        res.status(400).json({ error: 'Village and address are required.' });
        return;
      }
      if (email) {
        if (!EMAIL_REGEX.test(email)) {
          res.status(400).json({ error: 'Enter a valid portal login email.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({
            error: 'Portal login password must be at least 8 characters.',
          });
          return;
        }
      }

      const result = updateDb((db) => {
        if (db.farmers.some((f) => f.phone === phone)) {
          return {
            status: 409 as const,
            error: 'A farmer with this phone number is already registered.',
          };
        }
        if (email && db.users.some((u) => u.email.toLowerCase() === email)) {
          return {
            status: 409 as const,
            error: 'An account with this email already exists.',
          };
        }

        const officer = db.officers.find((o) => o.id === requestedOfficerId);
        const farmerId = nextSequentialId(
          db.farmers.map((f) => f.farmerId),
          'FRM-',
          1001
        );

        const record: FarmerRecord = {
          farmerId,
          fullName,
          phone,
          alternatePhone: alternatePhone || undefined,
          village,
          subCluster: subCluster || officer?.subCluster || 'General Cluster',
          address,
          assignedOfficerId: officer ? officer.id : 'UNASSIGNED',
          assignedOfficerName: officer ? officer.name : 'Unassigned',
          registeredSince: formatDisplayDate(),
          status,
          notes: notes || undefined,
          email: email || undefined,
          hasLogin: Boolean(email),
        };
        db.farmers.unshift(record);

        if (email) {
          db.users.push({
            id: `USR-${farmerId}`,
            email,
            passwordHash: hashPassword(password),
            role: 'farmer',
            fullName,
            territoryOrUnit: `Village ${village} · Member #${farmerId}`,
            linkedEntityId: farmerId,
            createdAt: new Date().toISOString(),
          });
        }

        addNotification(
          db,
          `New farmer registered: ${fullName}`,
          `Assigned to ${record.assignedOfficerName} in ${village}.`,
          'Registry',
          ['admin', 'field_officer'],
          officer ? [officer.id] : undefined
        );

        return { status: 201 as const, farmer: record };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({ farmer: result.farmer });
    }
  );

  app.put(
    '/api/farmers/:id',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const farmerId = asString(req.params.id);
      const fullName = asString(req.body?.fullName);
      const phone = asString(req.body?.phone).replace(/\D/g, '');
      const alternatePhone = asString(req.body?.alternatePhone).replace(
        /\D/g,
        ''
      );
      const village = asString(req.body?.village);
      const subCluster = asString(req.body?.subCluster);
      const address = asString(req.body?.address);
      const requestedOfficerId = asString(req.body?.assignedOfficerId);
      const status: FarmerStatus =
        req.body?.status === 'Inactive' ? 'Inactive' : 'Active';
      const notes = asString(req.body?.notes);

      if (fullName.length < 3 || phone.length < 7 || !village || !address) {
        res.status(400).json({ error: 'Complete all required farmer details.' });
        return;
      }

      const result = updateDb((db) => {
        const idx = db.farmers.findIndex((f) => f.farmerId === farmerId);
        if (idx === -1) {
          return { status: 404 as const, error: 'Farmer not found.' };
        }

        if (
          db.farmers.some(
            (f) => f.phone === phone && f.farmerId !== farmerId
          )
        ) {
          return {
            status: 409 as const,
            error: 'Another farmer already uses this phone number.',
          };
        }

        const existing = db.farmers[idx];
        const officer = db.officers.find((o) => o.id === requestedOfficerId);
        const updated: FarmerRecord = {
          ...existing,
          fullName,
          phone,
          alternatePhone: alternatePhone || undefined,
          village,
          subCluster: subCluster || officer?.subCluster || existing.subCluster,
          address,
          assignedOfficerId: officer ? officer.id : 'UNASSIGNED',
          assignedOfficerName: officer ? officer.name : 'Unassigned',
          status,
          notes: notes || undefined,
        };
        db.farmers[idx] = updated;

        const linkedUser = db.users.find((u) => u.linkedEntityId === farmerId);
        if (linkedUser) {
          linkedUser.fullName = fullName;
          linkedUser.territoryOrUnit = `Village ${village} · Member #${farmerId}`;
        }

        return { status: 200 as const, farmer: updated };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json({ farmer: result.farmer });
    }
  );

  // --- Animals ---
  app.post(
    '/api/animals',
    requireAuth,
    requireRole('admin', 'farmer'),
    (req: AuthenticatedRequest, res: Response) => {
      const requestedFarmerId = asString(req.body?.farmerId);
      const farmerId =
        req.auth!.user.role === 'farmer'
          ? req.auth!.user.linkedEntityId ?? ''
          : requestedFarmerId;
      const earTag = asString(req.body?.earTag).toUpperCase();
      const nameOrLabel = asString(req.body?.nameOrLabel);
      const animalType = req.body?.animalType as AnimalType;
      const breed = asString(req.body?.breed);
      const gender: AnimalGender =
        req.body?.gender === 'Male' ? 'Male' : 'Female';
      const ageYears = Number(req.body?.ageYears ?? 0);
      const ageMonths = Number(req.body?.ageMonths ?? 0);
      const lactationStage = (asString(req.body?.lactationStage) ||
        'Milking') as LactationStage;
      const healthStatus = (asString(req.body?.healthStatus) ||
        'Healthy') as AnimalHealthStatus;
      const notes = asString(req.body?.notes);

      if (!farmerId || earTag.length < 3 || nameOrLabel.length < 2 || !breed) {
        res.status(400).json({ error: 'Complete all required animal fields.' });
        return;
      }
      if (
        animalType !== 'Cattle' &&
        animalType !== 'Buffalo' &&
        animalType !== 'Goat'
      ) {
        res.status(400).json({ error: 'Invalid animal type.' });
        return;
      }

      const result = updateDb((db) => {
        const farmer = db.farmers.find((f) => f.farmerId === farmerId);
        if (!farmer) {
          return { status: 404 as const, error: 'Linked farmer not found.' };
        }
        if (db.animals.some((a) => a.earTag.toUpperCase() === earTag)) {
          return {
            status: 409 as const,
            error: `Ear tag ${earTag} is already registered.`,
          };
        }

        const today = formatDisplayDate();
        const animalId = nextSequentialId(
          db.animals.map((a) => a.animalId),
          'ANM-',
          1001
        );

        const record: AnimalRecord = {
          animalId,
          earTag,
          nameOrLabel,
          farmerId,
          animalType,
          breed,
          gender,
          ageYears: Number.isFinite(ageYears) ? ageYears : 0,
          ageMonths: Number.isFinite(ageMonths) ? ageMonths : 0,
          lactationStage: gender === 'Male' ? 'Not Applicable' : lactationStage,
          healthStatus,
          registeredDate: today,
          lastCheckedDate: today,
          notes: notes || undefined,
        };
        db.animals.unshift(record);
        return { status: 201 as const, animal: record };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({ animal: result.animal });
    }
  );

  app.put(
    '/api/animals/:id',
    requireAuth,
    requireRole('admin', 'farmer'),
    (req: AuthenticatedRequest, res: Response) => {
      const animalId = asString(req.params.id);
      const earTag = asString(req.body?.earTag).toUpperCase();
      const nameOrLabel = asString(req.body?.nameOrLabel);
      const animalType = req.body?.animalType as AnimalType;
      const breed = asString(req.body?.breed);
      const gender: AnimalGender =
        req.body?.gender === 'Male' ? 'Male' : 'Female';
      const ageYears = Number(req.body?.ageYears ?? 0);
      const ageMonths = Number(req.body?.ageMonths ?? 0);
      const lactationStage = (asString(req.body?.lactationStage) ||
        'Milking') as LactationStage;
      const healthStatus = (asString(req.body?.healthStatus) ||
        'Healthy') as AnimalHealthStatus;
      const notes = asString(req.body?.notes);

      const result = updateDb((db) => {
        const idx = db.animals.findIndex((a) => a.animalId === animalId);
        if (idx === -1) {
          return { status: 404 as const, error: 'Animal record not found.' };
        }
        const existing = db.animals[idx];
        if (
          req.auth!.user.role === 'farmer' &&
          existing.farmerId !== req.auth!.user.linkedEntityId
        ) {
          return { status: 403 as const, error: 'Access denied.' };
        }
        if (
          db.animals.some(
            (a) => a.earTag.toUpperCase() === earTag && a.animalId !== animalId
          )
        ) {
          return {
            status: 409 as const,
            error: `Ear tag ${earTag} is already registered.`,
          };
        }

        const requestedFarmerId =
          req.auth!.user.role === 'admin'
            ? asString(req.body?.farmerId) || existing.farmerId
            : existing.farmerId;

        const updated: AnimalRecord = {
          ...existing,
          farmerId: requestedFarmerId,
          earTag: earTag || existing.earTag,
          nameOrLabel: nameOrLabel || existing.nameOrLabel,
          animalType:
            animalType === 'Cattle' ||
            animalType === 'Buffalo' ||
            animalType === 'Goat'
              ? animalType
              : existing.animalType,
          breed: breed || existing.breed,
          gender,
          ageYears: Number.isFinite(ageYears) ? ageYears : existing.ageYears,
          ageMonths: Number.isFinite(ageMonths)
            ? ageMonths
            : existing.ageMonths,
          lactationStage: gender === 'Male' ? 'Not Applicable' : lactationStage,
          healthStatus,
          notes: notes || undefined,
        };
        db.animals[idx] = updated;
        return { status: 200 as const, animal: updated };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json({ animal: result.animal });
    }
  );

  // --- Farm Visits ---
  app.post(
    '/api/visits',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const farmerId = asString(req.body?.farmerId);
      const officerId = asString(req.body?.fieldOfficerId);
      const scheduledDateInput = asString(req.body?.scheduledDate);
      const scheduledTime = asString(req.body?.scheduledTime) || '10:00 AM';
      const purpose = asString(req.body?.purpose);

      if (!farmerId || !officerId || !scheduledDateInput || !purpose) {
        res.status(400).json({
          error: 'Farmer, field officer, date, and visit purpose are required.',
        });
        return;
      }

      const result = updateDb((db) => {
        const farmer = db.farmers.find((f) => f.farmerId === farmerId);
        const officer = db.officers.find((o) => o.id === officerId);
        if (!farmer || !officer) {
          return { notFound: true as const };
        }

        const visitId = nextSequentialId(
          db.visits.map((v) => v.visitId),
          'VST-',
          1001
        );
        const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(scheduledDateInput)
          ? formatIsoToDisplayDate(scheduledDateInput)
          : scheduledDateInput;

        const visit: FarmVisitRecord = {
          visitId,
          farmerId: farmer.farmerId,
          farmerName: farmer.fullName,
          location: farmer.address,
          village: farmer.village,
          subCluster: farmer.subCluster,
          fieldOfficerId: officer.id,
          fieldOfficer: officer.name,
          scheduledDate: formattedDate,
          scheduledTime,
          purpose,
          status: 'Scheduled',
          observations: [],
        };
        db.visits.unshift(visit);

        addNotification(
          db,
          `Farm visit ${visitId} scheduled`,
          `${farmer.fullName} (${farmer.village}) assigned to ${officer.name} for ${formattedDate}.`,
          'Field Operations',
          ['admin', 'field_officer'],
          [officer.id]
        );

        return { visit };
      });

      if ('notFound' in result) {
        res.status(404).json({ error: 'Farmer or field officer not found.' });
        return;
      }

      res.status(201).json({ visit: result.visit });
    }
  );

  app.patch(
    '/api/visits/:id/start',
    requireAuth,
    requireRole('admin', 'field_officer'),
    (req: AuthenticatedRequest, res: Response) => {
      const visitId = asString(req.params.id);
      const result = updateDb((db) => {
        const visit = db.visits.find((v) => v.visitId === visitId);
        if (!visit) return { status: 404 as const, error: 'Visit not found.' };
        if (
          req.auth!.user.role === 'field_officer' &&
          visit.fieldOfficerId !== req.auth!.user.linkedEntityId
        ) {
          return { status: 403 as const, error: 'Access denied.' };
        }
        visit.status = 'In Progress';
        return { status: 200 as const, visit };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ visit: result.visit });
    }
  );

  app.patch(
    '/api/visits/:id/complete',
    requireAuth,
    requireRole('admin', 'field_officer'),
    (req: AuthenticatedRequest, res: Response) => {
      const visitId = asString(req.params.id);
      const result = updateDb((db) => {
        const visit = db.visits.find((v) => v.visitId === visitId);
        if (!visit) return { status: 404 as const, error: 'Visit not found.' };
        if (
          req.auth!.user.role === 'field_officer' &&
          visit.fieldOfficerId !== req.auth!.user.linkedEntityId
        ) {
          return { status: 403 as const, error: 'Access denied.' };
        }
        visit.status = 'Completed';
        visit.completionNotes = 'Completed on-site.';
        return { status: 200 as const, visit };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ visit: result.visit });
    }
  );

  app.patch(
    '/api/visits/:id/cancel',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const visitId = asString(req.params.id);
      const visit = updateDb((db) => {
        const found = db.visits.find((v) => v.visitId === visitId);
        if (!found) return null;
        found.status = 'Cancelled';
        return found;
      });

      if (!visit) {
        res.status(404).json({ error: 'Visit not found.' });
        return;
      }
      res.json({ visit });
    }
  );

  app.post(
    '/api/visits/:id/observations',
    requireAuth,
    requireRole('admin', 'field_officer'),
    (req: AuthenticatedRequest, res: Response) => {
      const visitId = asString(req.params.id);
      const animalId = asString(req.body?.animalId);
      const farmerConcern = asString(req.body?.farmerConcern);
      const observableSymptoms = asString(req.body?.observableSymptoms);
      const appetiteAndYieldNote =
        asString(req.body?.appetiteAndYieldNote) ||
        'Normal feed and water intake observed.';
      const temperatureNote =
        asString(req.body?.temperatureNote) || 'Not measured on-site';
      const raiseVetRequest = Boolean(req.body?.raiseVetRequest);

      if (!animalId || !farmerConcern || !observableSymptoms) {
        res.status(400).json({
          error:
            'Animal, farmer concern, and observable symptoms are required.',
        });
        return;
      }

      const result = updateDb((db) => {
        const visit = db.visits.find((v) => v.visitId === visitId);
        if (!visit) return { status: 404 as const, error: 'Visit not found.' };
        if (
          req.auth!.user.role === 'field_officer' &&
          visit.fieldOfficerId !== req.auth!.user.linkedEntityId
        ) {
          return { status: 403 as const, error: 'Access denied.' };
        }

        const animal = db.animals.find(
          (a) => a.animalId === animalId && a.farmerId === visit.farmerId
        );
        const farmer = db.farmers.find((f) => f.farmerId === visit.farmerId);
        if (!animal || !farmer) {
          return {
            status: 400 as const,
            error: 'Animal does not belong to this visit farmer.',
          };
        }

        const nowLabel = formatDateTimeLabel();
        const observation: VisitObservation = {
          id: `OBS-${Date.now().toString().slice(-5)}`,
          animalId: animal.animalId,
          animalTag: animal.earTag,
          animalName: animal.nameOrLabel,
          farmerConcern,
          observableSymptoms,
          appetiteAndYieldNote,
          temperatureNote,
          recordedAt: nowLabel,
          recordedBy: req.auth!.user.fullName,
        };

        if (visit.status === 'Scheduled') {
          visit.status = 'In Progress';
        }
        visit.observations.unshift(observation);

        let createdCase: VeterinaryCaseRecord | undefined;
        if (raiseVetRequest) {
          const caseId = nextRequestId(db.cases);
          createdCase = {
            caseId,
            requestDate: formatDisplayDate(),
            submittedTime: formatTimeLabel(),
            farmerId: farmer.farmerId,
            farmerName: farmer.fullName,
            village: farmer.village,
            animalId: animal.animalId,
            animalTag: animal.earTag,
            speciesBreed: `${animal.animalType} · ${animal.breed}`,
            concernSummary: farmerConcern,
            fieldObservations: `${observableSymptoms} | ${appetiteAndYieldNote} | ${temperatureNote}`,
            reportedBy: `${req.auth!.user.fullName} (${req.auth!.account.roleLabel})`,
            reportedByRole: req.auth!.user.role,
            assignedVetId: null,
            assignedVet: null,
            priority: 'Priority',
            status: 'Submitted',
            lastUpdated: nowLabel,
            timeline: [
              {
                id: `EVT-${Date.now()}`,
                timestamp: nowLabel,
                actor: req.auth!.user.fullName,
                role: req.auth!.account.roleLabel,
                title: `Observation & Veterinary Request submitted (${visitId})`,
                detail: `${farmerConcern} — ${observableSymptoms}`,
              },
            ],
          };
          db.cases.unshift(createdCase);
          animal.healthStatus = 'Under Care';
          animal.lastCheckedDate = formatDisplayDate();

          addNotification(
            db,
            `New request ${caseId} from ${req.auth!.user.fullName}`,
            `Submitted during farm visit ${visitId} for ${animal.nameOrLabel} (${animal.earTag}).`,
            'Case Queue',
            ['admin']
          );
        }

        return { status: 201 as const, visit, createdCase };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({
        visit: result.visit,
        createdCase: result.createdCase,
      });
    }
  );

  // --- Veterinary Requests & Cases ---
  app.post(
    '/api/cases',
    requireAuth,
    requireRole('admin', 'field_officer', 'farmer'),
    (req: AuthenticatedRequest, res: Response) => {
      const requestedFarmerId = asString(req.body?.farmerId);
      const farmerId =
        req.auth!.user.role === 'farmer'
          ? req.auth!.user.linkedEntityId ?? ''
          : requestedFarmerId;
      const animalId = asString(req.body?.animalId);
      const concernSummary = asString(req.body?.concernSummary);
      const fieldObservations = asString(req.body?.fieldObservations);
      const priority =
        req.body?.priority === 'Routine' || req.body?.priority === 'Urgent'
          ? req.body.priority
          : 'Priority';

      if (!farmerId || !animalId || !concernSummary) {
        res.status(400).json({
          error:
            'Farmer, animal, and health concern description are required.',
        });
        return;
      }

      const result = updateDb((db) => {
        const farmer = db.farmers.find((f) => f.farmerId === farmerId);
        const animal = db.animals.find(
          (a) => a.animalId === animalId && a.farmerId === farmerId
        );
        if (!farmer || !animal) {
          return {
            status: 404 as const,
            error: 'Selected farmer or animal not found.',
          };
        }
        if (
          req.auth!.user.role === 'field_officer' &&
          farmer.assignedOfficerId !== req.auth!.user.linkedEntityId
        ) {
          return {
            status: 403 as const,
            error: 'You can only submit requests for assigned farmers.',
          };
        }

        const nowLabel = formatDateTimeLabel();
        const today = formatDisplayDate();
        const caseId = nextRequestId(db.cases);

        const newCase: VeterinaryCaseRecord = {
          caseId,
          requestDate: today,
          submittedTime: formatTimeLabel(),
          farmerId: farmer.farmerId,
          farmerName: farmer.fullName,
          village: farmer.village,
          animalId: animal.animalId,
          animalTag: animal.earTag,
          speciesBreed: `${animal.animalType} · ${animal.breed}`,
          concernSummary,
          fieldObservations:
            req.auth!.user.role !== 'farmer' && fieldObservations
              ? fieldObservations
              : undefined,
          reportedBy: `${req.auth!.user.fullName} (${req.auth!.account.roleLabel})`,
          reportedByRole: req.auth!.user.role,
          assignedVetId: null,
          assignedVet: null,
          priority,
          status: 'Submitted',
          lastUpdated: nowLabel,
          timeline: [
            {
              id: `EVT-${Date.now()}`,
              timestamp: nowLabel,
              actor: req.auth!.user.fullName,
              role: req.auth!.account.roleLabel,
              title: 'Veterinary assistance request submitted',
              detail: concernSummary,
            },
          ],
        };

        db.cases.unshift(newCase);
        animal.healthStatus = 'Under Care';
        animal.lastCheckedDate = today;

        addNotification(
          db,
          `${priority} request ${caseId} submitted`,
          `${farmer.fullName} (${farmer.village}) — ${concernSummary}`,
          'Case Queue',
          ['admin']
        );

        return { status: 201 as const, caseRecord: newCase };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({ caseRecord: result.caseRecord });
    }
  );

  app.patch(
    '/api/cases/:id/review',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const caseId = asString(req.params.id);
      const updated = updateDb((db) => {
        const found = db.cases.find((c) => c.caseId === caseId);
        if (!found) return null;
        const nowLabel = formatDateTimeLabel();
        found.status = 'Under Review';
        found.lastUpdated = nowLabel;
        found.timeline.push({
          id: `EVT-${Date.now()}`,
          timestamp: nowLabel,
          actor: req.auth!.user.fullName,
          role: 'Organization Administrator',
          title: 'Moved to Under Review',
          detail:
            'Administrative triage started prior to veterinarian assignment.',
        });
        return found;
      });

      if (!updated) {
        res.status(404).json({ error: 'Case not found.' });
        return;
      }
      res.json({ caseRecord: updated });
    }
  );

  app.patch(
    '/api/cases/:id/assign',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const caseId = asString(req.params.id);
      const vetId = asString(req.body?.vetId);
      const note = asString(req.body?.note);

      const result = updateDb((db) => {
        const foundCase = db.cases.find((c) => c.caseId === caseId);
        const vet = db.veterinarians.find((v) => v.id === vetId);
        if (!foundCase || !vet) return null;

        const nowLabel = formatDateTimeLabel();
        foundCase.assignedVetId = vet.id;
        foundCase.assignedVet = vet.name;
        foundCase.status = 'Assigned';
        foundCase.lastUpdated = nowLabel;
        foundCase.timeline.push({
          id: `EVT-${Date.now()}`,
          timestamp: nowLabel,
          actor: req.auth!.user.fullName,
          role: 'Organization Administrator',
          title: `Assigned to ${vet.name}`,
          detail: note || `Routed to ${vet.name} (${vet.specialization}).`,
        });

        addNotification(
          db,
          `Case ${caseId} assigned to ${vet.name}`,
          note || 'Awaiting clinical consultation.',
          'Case Queue',
          ['admin', 'veterinarian'],
          [vet.id, foundCase.farmerId]
        );

        return foundCase;
      });

      if (!result) {
        res.status(404).json({ error: 'Case or veterinarian not found.' });
        return;
      }
      res.json({ caseRecord: result });
    }
  );

  app.put(
    '/api/cases/:id/consultation',
    requireAuth,
    requireRole('veterinarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const caseId = asString(req.params.id);
      const examFindings = asString(req.body?.examFindings);
      const diagnosis = asString(req.body?.diagnosis);
      const treatmentPlan = asString(req.body?.treatmentPlan);
      const vitalNotes =
        asString(req.body?.vitalNotes) || 'Recorded during consultation';
      const veterinaryInstructions =
        asString(req.body?.veterinaryInstructions) ||
        'Monitor feed intake, hydration, and milk yield daily.';
      const nextStatus = req.body?.nextStatus as VeterinaryCaseStatus;

      if (!examFindings || !diagnosis || !treatmentPlan) {
        res.status(400).json({
          error:
            'Examination findings, diagnosis, and treatment plan are required.',
        });
        return;
      }
      if (
        nextStatus !== 'In Consultation' &&
        nextStatus !== 'Follow-up Required' &&
        nextStatus !== 'Resolved'
      ) {
        res.status(400).json({ error: 'Invalid consultation outcome status.' });
        return;
      }

      const rawMeds = Array.isArray(req.body?.medications)
        ? req.body.medications
        : [];
      const medications = rawMeds
        .map((m: Record<string, unknown>) => ({
          name: asString(m?.name),
          dosage: asString(m?.dosage),
          duration: asString(m?.duration),
        }))
        .filter((m: { name: string }) => m.name.length > 0);

      const result = updateDb((db) => {
        const foundCase = db.cases.find((c) => c.caseId === caseId);
        if (!foundCase) {
          return { status: 404 as const, error: 'Case not found.' };
        }
        if (foundCase.assignedVetId !== req.auth!.user.linkedEntityId) {
          return {
            status: 403 as const,
            error:
              'You can only update consultations for cases assigned to you.',
          };
        }

        const nowLabel = formatDateTimeLabel();
        const consultation: ConsultationDetails = {
          examDate: nowLabel,
          vitalNotes,
          examFindings,
          diagnosis,
          treatmentPlan,
          medications,
          veterinaryInstructions,
          recordedByVet: req.auth!.user.fullName,
        };

        foundCase.consultation = consultation;
        foundCase.status = nextStatus;
        foundCase.lastUpdated = nowLabel;
        foundCase.timeline.push({
          id: `EVT-${Date.now()}`,
          timestamp: nowLabel,
          actor: req.auth!.user.fullName,
          role: 'Veterinarian',
          title: `Consultation documented (${nextStatus})`,
          detail: `Diagnosis: ${diagnosis} · Plan: ${treatmentPlan}`,
        });

        const animal = db.animals.find(
          (a) => a.animalId === foundCase.animalId
        );
        if (animal) {
          animal.healthStatus =
            nextStatus === 'Resolved'
              ? 'Healthy'
              : nextStatus === 'Follow-up Required'
                ? 'Follow-up'
                : 'Under Care';
          animal.lastCheckedDate = formatDisplayDate();
        }

        return { status: 200 as const, caseRecord: foundCase };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ caseRecord: result.caseRecord });
    }
  );

  app.post(
    '/api/cases/:id/followups',
    requireAuth,
    requireRole('veterinarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const caseId = asString(req.params.id);
      const dueDateIso = asString(req.body?.dueDateIso);
      const instructionNote = asString(req.body?.instructionNote);

      if (!dueDateIso || !instructionNote) {
        res.status(400).json({
          error: 'Follow-up due date and instructions are required.',
        });
        return;
      }

      const result = updateDb((db) => {
        const foundCase = db.cases.find((c) => c.caseId === caseId);
        if (!foundCase) {
          return { status: 404 as const, error: 'Case not found.' };
        }
        if (foundCase.assignedVetId !== req.auth!.user.linkedEntityId) {
          return {
            status: 403 as const,
            error:
              'You can only schedule follow-ups for cases assigned to you.',
          };
        }

        const farmer = db.farmers.find(
          (f) => f.farmerId === foundCase.farmerId
        );
        const dueLabel = formatIsoToDisplayDate(dueDateIso);
        const followUpId = nextSequentialId(
          db.followUps.map((f) => f.followUpId),
          'FU-',
          1001
        );
        const nowLabel = formatDateTimeLabel();

        const followUp: FollowUpRecord = {
          followUpId,
          caseId: foundCase.caseId,
          farmerId: foundCase.farmerId,
          farmerName: foundCase.farmerName,
          animalId: foundCase.animalId,
          animalTag: foundCase.animalTag,
          assignedOfficerId: farmer?.assignedOfficerId ?? 'UNASSIGNED',
          assignedPerson: farmer?.assignedOfficerName ?? 'Unassigned',
          scheduledByVet: req.auth!.user.fullName,
          dueDate: dueLabel,
          instructionNote,
          status: 'Scheduled',
        };
        db.followUps.unshift(followUp);

        foundCase.status = 'Follow-up Required';
        foundCase.lastUpdated = nowLabel;
        foundCase.timeline.push({
          id: `EVT-${Date.now()}`,
          timestamp: nowLabel,
          actor: req.auth!.user.fullName,
          role: 'Veterinarian',
          title: `Follow-up ${followUpId} scheduled for ${dueLabel}`,
          detail: `Assigned to ${followUp.assignedPerson}: ${instructionNote}`,
        });

        const animal = db.animals.find(
          (a) => a.animalId === foundCase.animalId
        );
        if (animal) {
          animal.healthStatus = 'Follow-up';
        }

        addNotification(
          db,
          `Follow-up ${followUpId} scheduled (${dueLabel})`,
          `${followUp.assignedPerson} assigned to check ${foundCase.animalTag}.`,
          'Follow-up',
          ['admin', 'field_officer'],
          farmer?.assignedOfficerId
            ? [farmer.assignedOfficerId, foundCase.farmerId]
            : [foundCase.farmerId]
        );

        return { status: 201 as const, followUp, caseRecord: foundCase };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({
        followUp: result.followUp,
        caseRecord: result.caseRecord,
      });
    }
  );

  app.patch(
    '/api/cases/:id/close',
    requireAuth,
    requireRole('veterinarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const caseId = asString(req.params.id);
      const result = updateDb((db) => {
        const foundCase = db.cases.find((c) => c.caseId === caseId);
        if (!foundCase) {
          return { status: 404 as const, error: 'Case not found.' };
        }
        if (foundCase.assignedVetId !== req.auth!.user.linkedEntityId) {
          return {
            status: 403 as const,
            error: 'You can only close cases assigned to you.',
          };
        }

        const nowLabel = formatDateTimeLabel();
        foundCase.status = 'Closed';
        foundCase.lastUpdated = nowLabel;
        foundCase.timeline.push({
          id: `EVT-${Date.now()}`,
          timestamp: nowLabel,
          actor: req.auth!.user.fullName,
          role: 'Veterinarian',
          title: 'Case Closed',
          detail: 'Clinical care completed and animal recovery confirmed.',
        });

        const animal = db.animals.find(
          (a) => a.animalId === foundCase.animalId
        );
        if (animal) {
          animal.healthStatus = 'Healthy';
          animal.lastCheckedDate = formatDisplayDate();
        }

        return { status: 200 as const, caseRecord: foundCase };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ caseRecord: result.caseRecord });
    }
  );

  // --- Follow-ups ---
  app.patch(
    '/api/followups/:id/complete',
    requireAuth,
    requireRole('admin', 'field_officer'),
    (req: AuthenticatedRequest, res: Response) => {
      const followUpId = asString(req.params.id);
      const officerUpdateNote = asString(req.body?.officerUpdateNote);
      if (!officerUpdateNote) {
        res.status(400).json({ error: 'Enter a verification note.' });
        return;
      }

      const result = updateDb((db) => {
        const targetFu = db.followUps.find((f) => f.followUpId === followUpId);
        if (!targetFu) {
          return { status: 404 as const, error: 'Follow-up not found.' };
        }
        if (
          req.auth!.user.role === 'field_officer' &&
          targetFu.assignedOfficerId !== req.auth!.user.linkedEntityId
        ) {
          return { status: 403 as const, error: 'Access denied.' };
        }

        const nowLabel = formatDateTimeLabel();
        targetFu.status = 'Completed';
        targetFu.officerUpdateNote = officerUpdateNote;
        targetFu.completedAt = nowLabel;

        const linkedCase = db.cases.find((c) => c.caseId === targetFu.caseId);
        if (linkedCase) {
          linkedCase.lastUpdated = nowLabel;
          linkedCase.timeline.push({
            id: `EVT-${Date.now()}`,
            timestamp: nowLabel,
            actor: req.auth!.user.fullName,
            role: req.auth!.account.roleLabel,
            title: `Follow-up ${followUpId} completed`,
            detail: officerUpdateNote,
          });
        }

        addNotification(
          db,
          `Follow-up ${followUpId} verified`,
          `${targetFu.animalTag} (${targetFu.farmerName}): ${officerUpdateNote}`,
          'Follow-up',
          ['admin', 'veterinarian'],
          linkedCase?.assignedVetId ? [linkedCase.assignedVetId] : undefined
        );

        return { status: 200 as const, followUp: targetFu };
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ followUp: result.followUp });
    }
  );

  // --- Notifications ---
  app.patch(
    '/api/notifications/:id/read',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = asString(req.params.id);
      const user = req.auth!.user;
      updateDb((db) => {
        const target = db.notifications.find((n) => n.id === id);
        if (target && isNotificationVisibleToUser(target, user)) {
          target.unread = false;
        }
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/notifications/read-all',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.auth!.user;
      updateDb((db) => {
        for (const n of db.notifications) {
          if (isNotificationVisibleToUser(n, user)) {
            n.unread = false;
          }
        }
      });
      res.json({ ok: true });
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      console.error('GOSETU API error:', err);
      res.status(500).json({ error: 'Internal server error.' });
    }
  );

  return app;
}
