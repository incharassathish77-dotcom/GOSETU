import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AnimalRecord,
  FarmVisitRecord,
  FarmerRecord,
  FieldOfficerOption,
  FollowUpRecord,
  NotificationItem,
  OrganizationSettings,
  UserRole,
  VeterinarianRecord,
  VeterinaryCaseRecord,
} from '../src/types/gosetu.ts';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  fullName: string;
  territoryOrUnit: string;
  linkedEntityId?: string;
  createdAt: string;
}

export interface StoredNotification extends NotificationItem {
  targetRoles?: UserRole[];
  targetEntityIds?: string[];
}

export interface DatabaseState {
  users: StoredUser[];
  settings: OrganizationSettings;
  officers: FieldOfficerOption[];
  veterinarians: VeterinarianRecord[];
  farmers: FarmerRecord[];
  animals: AnimalRecord[];
  visits: FarmVisitRecord[];
  cases: VeterinaryCaseRecord[];
  followUps: FollowUpRecord[];
  notifications: StoredNotification[];
}

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'gosetu-data')
    : path.resolve(process.cwd(), 'data');

const DB_FILE = path.join(DATA_DIR, 'gosetu-db.json');
let memoryCache: DatabaseState | null = null;

function createEmptyState(): DatabaseState {
  return {
    users: [],
    settings: {
      organizationName: 'GOSETU Organization',
      territoryOrUnit: 'Operations Workspace',
      supportPhone: '',
      supportHours: '08:00 AM – 06:00 PM',
      urgentAlertsEnabled: true,
      overdueAlertsEnabled: true,
    },
    officers: [],
    veterinarians: [],
    farmers: [],
    animals: [],
    visits: [],
    cases: [],
    followUps: [],
    notifications: [],
  };
}

function normalizeState(raw: Partial<DatabaseState>): DatabaseState {
  const empty = createEmptyState();
  return {
    users: Array.isArray(raw.users) ? raw.users : empty.users,
    settings: {
      ...empty.settings,
      ...(raw.settings ?? {}),
    },
    officers: Array.isArray(raw.officers) ? raw.officers : empty.officers,
    veterinarians: Array.isArray(raw.veterinarians)
      ? raw.veterinarians
      : empty.veterinarians,
    farmers: Array.isArray(raw.farmers) ? raw.farmers : empty.farmers,
    animals: Array.isArray(raw.animals) ? raw.animals : empty.animals,
    visits: Array.isArray(raw.visits) ? raw.visits : empty.visits,
    cases: Array.isArray(raw.cases) ? raw.cases : empty.cases,
    followUps: Array.isArray(raw.followUps) ? raw.followUps : empty.followUps,
    notifications: Array.isArray(raw.notifications)
      ? raw.notifications
      : empty.notifications,
  };
}

function cloneState(state: DatabaseState): DatabaseState {
  return JSON.parse(JSON.stringify(state)) as DatabaseState;
}

export function readDb(): DatabaseState {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      if (content.trim()) {
        const parsed = normalizeState(
          JSON.parse(content) as Partial<DatabaseState>
        );
        memoryCache = cloneState(parsed);
        return parsed;
      }
    }
  } catch {
    // Fall through to in-memory cache or empty state
  }

  if (memoryCache) {
    return cloneState(memoryCache);
  }
  return createEmptyState();
}

export function writeDb(state: DatabaseState): void {
  const normalized = normalizeState(state);
  memoryCache = cloneState(normalized);

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = path.join(DATA_DIR, `gosetu-db.${process.pid}.tmp`);
    fs.writeFileSync(tmpFile, JSON.stringify(normalized, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // If primary data directory is read-only, try OS temp directory
    const fallbackDir = path.join(os.tmpdir(), 'gosetu-data');
    if (fallbackDir !== DATA_DIR) {
      try {
        fs.mkdirSync(fallbackDir, { recursive: true });
        const fallbackFile = path.join(fallbackDir, 'gosetu-db.json');
        const tmpFile = path.join(fallbackDir, `gosetu-db.${process.pid}.tmp`);
        fs.writeFileSync(tmpFile, JSON.stringify(normalized, null, 2), 'utf-8');
        fs.renameSync(tmpFile, fallbackFile);
      } catch {
        // Keep in-memory state when filesystem is non-writable
      }
    }
  }
}

export function updateDb<T>(mutator: (state: DatabaseState) => T): T {
  const state = readDb();
  const result = mutator(state);
  writeDb(state);
  return result;
}
