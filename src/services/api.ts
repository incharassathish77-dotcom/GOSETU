import type {
  AnimalRecord,
  ConsultationDetails,
  FarmVisitRecord,
  FarmerRecord,
  FieldOfficerOption,
  FollowUpRecord,
  OrganizationSettings,
  StakeholderAccount,
  VeterinarianRecord,
  VeterinaryCaseRecord,
  VeterinaryCaseStatus,
  WorkspacePayload,
} from '../types/gosetu';

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = (
    isJson ? await response.json().catch(() => ({})) : {}
  ) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  if (!isJson) {
    throw new Error('Server API is unavailable. Expected JSON response.');
  }

  return data;
}

export interface AuthStatusResponse {
  needsAdminSetup: boolean;
  hasAdmin?: boolean;
  organizationName: string;
}

export interface AuthSuccessResponse {
  token: string;
  account: StakeholderAccount;
}

export const api = {
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),

  setupAdmin: (payload: {
    organizationName: string;
    territoryOrUnit: string;
    fullName: string;
    email: string;
    password: string;
  }) =>
    request<AuthSuccessResponse>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    role: 'admin' | 'field_officer' | 'veterinarian' | 'farmer';
    fullName: string;
    email: string;
    password: string;
    organizationName?: string;
    territoryOrUnit?: string;
    phone?: string;
    village?: string;
    qualification?: string;
  }) =>
    request<AuthSuccessResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthSuccessResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWorkspace: (token: string) =>
    request<WorkspacePayload>('/api/workspace', {}, token),

  updateSettings: (token: string, payload: OrganizationSettings) =>
    request<{ settings: OrganizationSettings }>(
      '/api/settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createOfficer: (
    token: string,
    payload: {
      name: string;
      subCluster: string;
      phone: string;
      villages: string[];
      status: 'Active' | 'On Leave';
      email?: string;
      password?: string;
    }
  ) =>
    request<{ officer: FieldOfficerOption }>(
      '/api/officers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  reassignFarmer: (
    token: string,
    payload: { farmerId: string; newOfficerId: string }
  ) =>
    request<{ farmer: FarmerRecord }>(
      '/api/officers/reassign-farmer',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createVeterinarian: (
    token: string,
    payload: {
      name: string;
      qualification: string;
      specialization: string;
      phone: string;
      clusters: string[];
      availability: 'Available' | 'In Field' | 'Off Duty';
      email?: string;
      password?: string;
    }
  ) =>
    request<{ veterinarian: VeterinarianRecord }>(
      '/api/veterinarians',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateVeterinarianAvailability: (
    token: string,
    vetId: string,
    availability: 'Available' | 'In Field' | 'Off Duty'
  ) =>
    request<{ veterinarian: VeterinarianRecord }>(
      `/api/veterinarians/${encodeURIComponent(vetId)}`,
      { method: 'PATCH', body: JSON.stringify({ availability }) },
      token
    ),

  createFarmer: (
    token: string,
    payload: {
      fullName: string;
      phone: string;
      alternatePhone?: string;
      village: string;
      subCluster: string;
      address: string;
      assignedOfficerId: string;
      status: 'Active' | 'Inactive';
      notes?: string;
      email?: string;
      password?: string;
    }
  ) =>
    request<{ farmer: FarmerRecord }>(
      '/api/farmers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateFarmer: (
    token: string,
    farmerId: string,
    payload: {
      fullName: string;
      phone: string;
      alternatePhone?: string;
      village: string;
      subCluster: string;
      address: string;
      assignedOfficerId: string;
      status: 'Active' | 'Inactive';
      notes?: string;
    }
  ) =>
    request<{ farmer: FarmerRecord }>(
      `/api/farmers/${encodeURIComponent(farmerId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createAnimal: (
    token: string,
    payload: Omit<
      AnimalRecord,
      'animalId' | 'registeredDate' | 'lastCheckedDate'
    >
  ) =>
    request<{ animal: AnimalRecord }>(
      '/api/animals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateAnimal: (
    token: string,
    animalId: string,
    payload: Omit<
      AnimalRecord,
      'animalId' | 'registeredDate' | 'lastCheckedDate'
    >
  ) =>
    request<{ animal: AnimalRecord }>(
      `/api/animals/${encodeURIComponent(animalId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createVisit: (
    token: string,
    payload: {
      farmerId: string;
      fieldOfficerId: string;
      scheduledDate: string;
      scheduledTime: string;
      purpose: string;
    }
  ) =>
    request<{ visit: FarmVisitRecord }>(
      '/api/visits',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  startVisit: (token: string, visitId: string) =>
    request<{ visit: FarmVisitRecord }>(
      `/api/visits/${encodeURIComponent(visitId)}/start`,
      { method: 'PATCH' },
      token
    ),

  completeVisit: (token: string, visitId: string) =>
    request<{ visit: FarmVisitRecord }>(
      `/api/visits/${encodeURIComponent(visitId)}/complete`,
      { method: 'PATCH' },
      token
    ),

  cancelVisit: (token: string, visitId: string) =>
    request<{ visit: FarmVisitRecord }>(
      `/api/visits/${encodeURIComponent(visitId)}/cancel`,
      { method: 'PATCH' },
      token
    ),

  addObservation: (
    token: string,
    visitId: string,
    payload: {
      animalId: string;
      farmerConcern: string;
      observableSymptoms: string;
      appetiteAndYieldNote: string;
      temperatureNote: string;
      raiseVetRequest: boolean;
    }
  ) =>
    request<{ visit: FarmVisitRecord; createdCase?: VeterinaryCaseRecord }>(
      `/api/visits/${encodeURIComponent(visitId)}/observations`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createCase: (
    token: string,
    payload: {
      farmerId: string;
      animalId: string;
      priority: 'Routine' | 'Priority' | 'Urgent';
      concernSummary: string;
      fieldObservations?: string;
    }
  ) =>
    request<{ caseRecord: VeterinaryCaseRecord }>(
      '/api/cases',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  markCaseUnderReview: (token: string, caseId: string) =>
    request<{ caseRecord: VeterinaryCaseRecord }>(
      `/api/cases/${encodeURIComponent(caseId)}/review`,
      { method: 'PATCH' },
      token
    ),

  assignCaseVet: (
    token: string,
    caseId: string,
    payload: { vetId: string; note: string }
  ) =>
    request<{ caseRecord: VeterinaryCaseRecord }>(
      `/api/cases/${encodeURIComponent(caseId)}/assign`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  saveConsultation: (
    token: string,
    caseId: string,
    payload: {
      vitalNotes: string;
      examFindings: string;
      diagnosis: string;
      treatmentPlan: string;
      medications: ConsultationDetails['medications'];
      veterinaryInstructions: string;
      nextStatus: VeterinaryCaseStatus;
    }
  ) =>
    request<{ caseRecord: VeterinaryCaseRecord }>(
      `/api/cases/${encodeURIComponent(caseId)}/consultation`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  scheduleFollowUp: (
    token: string,
    caseId: string,
    payload: { dueDateIso: string; instructionNote: string }
  ) =>
    request<{ followUp: FollowUpRecord; caseRecord: VeterinaryCaseRecord }>(
      `/api/cases/${encodeURIComponent(caseId)}/followups`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  closeCase: (token: string, caseId: string) =>
    request<{ caseRecord: VeterinaryCaseRecord }>(
      `/api/cases/${encodeURIComponent(caseId)}/close`,
      { method: 'PATCH' },
      token
    ),

  completeFollowUp: (
    token: string,
    followUpId: string,
    officerUpdateNote: string
  ) =>
    request<{ followUp: FollowUpRecord }>(
      `/api/followups/${encodeURIComponent(followUpId)}/complete`,
      { method: 'PATCH', body: JSON.stringify({ officerUpdateNote }) },
      token
    ),

  markNotificationRead: (token: string, id: string) =>
    request<{ ok: boolean }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' },
      token
    ),

  markAllNotificationsRead: (token: string) =>
    request<{ ok: boolean }>(
      '/api/notifications/read-all',
      { method: 'POST' },
      token
    ),
};
