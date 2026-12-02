import fs from 'node:fs';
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gosetu-db.json');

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

export function readDb(): DatabaseState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return createEmptyState();
    }
    const content = fs.readFileSync(DB_FILE, 'utf-8');
    if (!content.trim()) {
      return createEmptyState();
    }
    const parsed = JSON.parse(content) as Partial<DatabaseState>;
    return normalizeState(parsed);
  } catch {
    return createEmptyState();
  }
}

export function writeDb(state: DatabaseState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.join(DATA_DIR, `gosetu-db.${process.pid}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function updateDb<T>(mutator: (state: DatabaseState) => T): T {
  const state = readDb();
  const result = mutator(state);
  writeDb(state);
  return result;
}
