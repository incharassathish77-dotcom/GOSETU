import { useCallback, useState } from 'react';
import { AnimalFormModal, type AnimalFormValues } from './components/animals/AnimalFormModal';
import { AssignVetModal } from './components/cases/AssignVetModal';
import { VetRequestFormModal } from './components/cases/VetRequestFormModal';
import { FarmerFormModal, type FarmerFormValues } from './components/farmers/FarmerFormModal';
import { AppShell } from './components/layout/AppShell';
import { FarmVisitFormModal } from './components/operations/FarmVisitFormModal';
import { ObservationModal } from './components/operations/ObservationModal';
import { ConfirmationDialog } from './components/ui/ConfirmationDialog';
import { ROLE_NAV_CONFIG, UTILITY_NAV_ITEMS } from './config/constants';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AnimalsPage } from './pages/AnimalsPage';
import { FarmVisitsPage } from './pages/FarmVisitsPage';
import { FarmerPortalPage } from './pages/FarmerPortalPage';
import { FarmersPage } from './pages/FarmersPage';
import { FieldOfficerWorkspacePage } from './pages/FieldOfficerWorkspacePage';
import { FieldOfficersPage } from './pages/FieldOfficersPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { UtilityPages } from './pages/UtilityPages';
import { VetWorkspacePage } from './pages/VetWorkspacePage';
import { VeterinariansPage } from './pages/VeterinariansPage';
import { VeterinaryCasesPage } from './pages/VeterinaryCasesPage';
import { api } from './services/api';
import type {
  AnimalRecord,
  ConsultationDetails,
  FarmVisitRecord,
  FarmerRecord,
  OrganizationSettings,
  StakeholderAccount,
  VeterinarianRecord,
  VeterinaryCaseRecord,
  VeterinaryCaseStatus,
  WorkspacePayload,
} from './types/gosetu';

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeNavId, setActiveNavId] = useState<string>('dashboard');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  // Selection State
  const [selectedFarmerId, setSelectedFarmerId] = useState<string | null>(null);
  const [selectedAnimalId, setSelectedAnimalId] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  // Modal State
  const [farmerModalOpen, setFarmerModalOpen] = useState(false);
  const [editingFarmer, setEditingFarmer] = useState<FarmerRecord | null>(null);

  const [animalModalOpen, setAnimalModalOpen] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<AnimalRecord | null>(null);
  const [prefilledFarmerId, setPrefilledFarmerId] = useState<string | undefined>(
    undefined
  );
  const [lockFarmerSelection, setLockFarmerSelection] = useState(false);

  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [observingVisit, setObservingVisit] = useState<FarmVisitRecord | null>(null);
  const [vetRequestModalOpen, setVetRequestModalOpen] = useState(false);
  const [assigningCase, setAssigningCase] = useState<VeterinaryCaseRecord | null>(
    null
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const resetViewSelections = () => {
    setGlobalSearch('');
    setSelectedFarmerId(null);
    setSelectedAnimalId(null);
    setSelectedCaseId(null);
    setToastMessage(null);
  };

  const refreshWorkspace = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? authToken;
      if (!token) return;
      const nextWorkspace = await api.getWorkspace(token);
      setWorkspace(nextWorkspace);
    },
    [authToken]
  );

  const handleAuthSuccess = async (
    token: string,
    _account: StakeholderAccount
  ) => {
    setAuthToken(token);
    setWorkspaceError(null);
    setLoadingWorkspace(true);
    setActiveNavId('dashboard');
    resetViewSelections();
    try {
      const data = await api.getWorkspace(token);
      setWorkspace(data);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load workspace.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleConfirmSignOut = () => {
    setSignOutDialogOpen(false);
    setAuthToken(null);
    setWorkspace(null);
    setWorkspaceError(null);
    setActiveNavId('dashboard');
    resetViewSelections();
  };

  const handleSelectNav = (id: string) => {
    setActiveNavId(id);
    setSelectedFarmerId(null);
    setSelectedAnimalId(null);
    setSelectedCaseId(null);
    setToastMessage(null);
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!authToken) return;
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((item) =>
              item.id === id ? { ...item, unread: false } : item
            ),
          }
        : prev
    );
    try {
      await api.markNotificationRead(authToken, id);
    } catch {
      await refreshWorkspace();
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!authToken) return;
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((item) => ({
              ...item,
              unread: false,
            })),
          }
        : prev
    );
    try {
      await api.markAllNotificationsRead(authToken);
    } catch {
      await refreshWorkspace();
    }
  };

  // --- Organization Settings & Staff ---
  const handleSaveSettings = async (nextSettings: OrganizationSettings) => {
    if (!authToken) return;
    await api.updateSettings(authToken, nextSettings);
    await refreshWorkspace();
    setToastMessage('Organization settings updated.');
  };

  const handleCreateOfficer = async (payload: {
    name: string;
    subCluster: string;
    phone: string;
    villages: string[];
    status: 'Active' | 'On Leave';
    email?: string;
    password?: string;
  }) => {
    if (!authToken) return;
    const { officer } = await api.createOfficer(authToken, payload);
    await refreshWorkspace();
    setToastMessage(
      `Added field officer ${officer.name} (${officer.id}) for ${officer.subCluster}.`
    );
  };

  const handleReassignFarmer = async (farmerId: string, newOfficerId: string) => {
    if (!authToken) return;
    try {
      const { farmer } = await api.reassignFarmer(authToken, {
        farmerId,
        newOfficerId,
      });
      await refreshWorkspace();
      setToastMessage(
        `Reassigned ${farmer.fullName} (${farmer.village}) to ${farmer.assignedOfficerName}.`
      );
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to reassign farmer.'
      );
    }
  };

  const handleCreateVeterinarian = async (payload: {
    name: string;
    qualification: string;
    specialization: string;
    phone: string;
    clusters: string[];
    availability: 'Available' | 'In Field' | 'Off Duty';
    email?: string;
    password?: string;
  }) => {
    if (!authToken) return;
    const { veterinarian } = await api.createVeterinarian(authToken, payload);
    await refreshWorkspace();
    setToastMessage(
      `Added panel veterinarian ${veterinarian.name} (${veterinarian.id}).`
    );
  };

  const handleUpdateVetAvailability = async (
    vetId: string,
    availability: 'Available' | 'In Field' | 'Off Duty'
  ) => {
    if (!authToken) return;
    try {
      const { veterinarian } = await api.updateVeterinarianAvailability(
        authToken,
        vetId,
        availability
      );
      await refreshWorkspace();
      setToastMessage(
        `Updated ${veterinarian.name} availability to ${veterinarian.availability}.`
      );
    } catch (err) {
      setToastMessage(
        err instanceof Error
          ? err.message
          : 'Unable to update veterinarian availability.'
      );
    }
  };

  // --- Farmer & Animal Registry Mutators ---
  const handleOpenNewFarmer = () => {
    setEditingFarmer(null);
    setFarmerModalOpen(true);
  };

  const handleOpenEditFarmer = (farmer: FarmerRecord) => {
    setEditingFarmer(farmer);
    setFarmerModalOpen(true);
  };

  const handleSaveFarmer = async (values: FarmerFormValues, isEdit: boolean) => {
    if (!authToken) return;
    if (isEdit && values.farmerId) {
      const { farmer } = await api.updateFarmer(authToken, values.farmerId, {
        fullName: values.fullName,
        phone: values.phone,
        alternatePhone: values.alternatePhone,
        village: values.village,
        subCluster: values.subCluster,
        address: values.address,
        assignedOfficerId: values.assignedOfficerId,
        status: values.status,
        notes: values.notes,
      });
      await refreshWorkspace();
      setFarmerModalOpen(false);
      setEditingFarmer(null);
      setToastMessage(
        `Updated farmer profile for ${farmer.fullName} (${farmer.farmerId}).`
      );
    } else {
      const { farmer } = await api.createFarmer(authToken, {
        fullName: values.fullName,
        phone: values.phone,
        alternatePhone: values.alternatePhone,
        village: values.village,
        subCluster: values.subCluster,
        address: values.address,
        assignedOfficerId: values.assignedOfficerId,
        status: values.status,
        notes: values.notes,
        email: values.email,
        password: values.password,
      });
      await refreshWorkspace();
      setFarmerModalOpen(false);
      setEditingFarmer(null);
      setActiveNavId('farmers');
      setSelectedFarmerId(farmer.farmerId);
      setToastMessage(
        `Registered new farmer ${farmer.fullName} (${farmer.farmerId}).`
      );
    }
  };

  const handleOpenNewAnimal = (farmerId?: string, lockFarmer = false) => {
    setEditingAnimal(null);
    setPrefilledFarmerId(farmerId);
    setLockFarmerSelection(lockFarmer);
    setAnimalModalOpen(true);
  };

  const handleOpenEditAnimal = (animal: AnimalRecord) => {
    setEditingAnimal(animal);
    setPrefilledFarmerId(animal.farmerId);
    setLockFarmerSelection(false);
    setAnimalModalOpen(true);
  };

  const handleSaveAnimal = async (values: AnimalFormValues, isEdit: boolean) => {
    if (!authToken) return;
    if (isEdit && values.animalId) {
      const { animal } = await api.updateAnimal(authToken, values.animalId, {
        earTag: values.earTag,
        nameOrLabel: values.nameOrLabel,
        farmerId: values.farmerId,
        animalType: values.animalType,
        breed: values.breed,
        gender: values.gender,
        ageYears: values.ageYears,
        ageMonths: values.ageMonths,
        lactationStage: values.lactationStage,
        healthStatus: values.healthStatus,
        notes: values.notes,
      });
      await refreshWorkspace();
      setToastMessage(
        `Updated animal record for ${animal.nameOrLabel} (${animal.earTag}).`
      );
    } else {
      const { animal } = await api.createAnimal(authToken, {
        earTag: values.earTag,
        nameOrLabel: values.nameOrLabel,
        farmerId: values.farmerId,
        animalType: values.animalType,
        breed: values.breed,
        gender: values.gender,
        ageYears: values.ageYears,
        ageMonths: values.ageMonths,
        lactationStage: values.lactationStage,
        healthStatus: values.healthStatus,
        notes: values.notes,
      });
      await refreshWorkspace();
      setToastMessage(
        `Registered animal ${animal.nameOrLabel} (${animal.earTag}).`
      );
    }
    setAnimalModalOpen(false);
    setEditingAnimal(null);
    setPrefilledFarmerId(undefined);
    setLockFarmerSelection(false);
  };

  // --- Field Operations & Farm Visits ---
  const handleSaveScheduledVisit = async (payload: {
    farmerId: string;
    fieldOfficerId: string;
    scheduledDate: string;
    scheduledTime: string;
    purpose: string;
  }) => {
    if (!authToken) return;
    const { visit } = await api.createVisit(authToken, payload);
    await refreshWorkspace();
    setVisitModalOpen(false);
    setToastMessage(
      `Scheduled farm visit ${visit.visitId} for ${visit.farmerName} (${visit.fieldOfficer}).`
    );
  };

  const handleStartVisit = async (visitId: string) => {
    if (!authToken) return;
    try {
      await api.startVisit(authToken, visitId);
      await refreshWorkspace();
      setToastMessage(
        `Started farm visit ${visitId}. You can now record observations.`
      );
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to start farm visit.'
      );
    }
  };

  const handleCompleteVisit = async (visitId: string) => {
    if (!authToken) return;
    try {
      await api.completeVisit(authToken, visitId);
      await refreshWorkspace();
      setToastMessage(`Marked farm visit ${visitId} as Completed.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to complete farm visit.'
      );
    }
  };

  const handleCancelVisit = async (visitId: string) => {
    if (!authToken) return;
    try {
      await api.cancelVisit(authToken, visitId);
      await refreshWorkspace();
      setToastMessage(`Cancelled farm visit ${visitId}.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to cancel farm visit.'
      );
    }
  };

  const handleSaveObservation = async (
    visitId: string,
    payload: {
      animalId: string;
      farmerConcern: string;
      observableSymptoms: string;
      appetiteAndYieldNote: string;
      temperatureNote: string;
      raiseVetRequest: boolean;
    }
  ) => {
    if (!authToken) return;
    const res = await api.addObservation(authToken, visitId, payload);
    await refreshWorkspace();
    setObservingVisit(null);
    if (res.createdCase) {
      setToastMessage(
        `Saved field observation and submitted veterinary request ${res.createdCase.caseId}.`
      );
    } else {
      setToastMessage('Saved field observation for farm visit.');
    }
  };

  // --- Veterinary Requests, Case Assignment, Consultations, Follow-ups, Closure ---
  const handleSubmitVetRequest = async (payload: {
    farmerId: string;
    animalId: string;
    priority: 'Routine' | 'Priority' | 'Urgent';
    concernSummary: string;
    fieldObservations?: string;
  }) => {
    if (!authToken) return;
    const { caseRecord } = await api.createCase(authToken, payload);
    await refreshWorkspace();
    setVetRequestModalOpen(false);
    setToastMessage(
      `Submitted veterinary assistance request ${caseRecord.caseId} for ${caseRecord.animalTag}.`
    );
  };

  const handleMarkUnderReview = async (caseId: string) => {
    if (!authToken) return;
    try {
      await api.markCaseUnderReview(authToken, caseId);
      await refreshWorkspace();
      setToastMessage(`Case ${caseId} marked as Under Review.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to update case status.'
      );
    }
  };

  const handleAssignVet = async (
    caseId: string,
    vet: VeterinarianRecord,
    note: string
  ) => {
    if (!authToken) return;
    try {
      await api.assignCaseVet(authToken, caseId, { vetId: vet.id, note });
      await refreshWorkspace();
      setAssigningCase(null);
      setToastMessage(`Assigned case ${caseId} to ${vet.name}.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to assign veterinarian.'
      );
    }
  };

  const handleSaveConsultation = async (
    caseId: string,
    consultation: ConsultationDetails,
    nextStatus: VeterinaryCaseStatus
  ) => {
    if (!authToken) return;
    try {
      await api.saveConsultation(authToken, caseId, {
        vitalNotes: consultation.vitalNotes,
        examFindings: consultation.examFindings,
        diagnosis: consultation.diagnosis,
        treatmentPlan: consultation.treatmentPlan,
        medications: consultation.medications,
        veterinaryInstructions: consultation.veterinaryInstructions,
        nextStatus,
      });
      await refreshWorkspace();
      setToastMessage(
        `Saved clinical consultation for ${caseId} (${nextStatus}).`
      );
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to save consultation.'
      );
    }
  };

  const handleScheduleFollowUp = async (
    caseId: string,
    dueDateIso: string,
    instructionNote: string
  ) => {
    if (!authToken) return;
    try {
      const { followUp } = await api.scheduleFollowUp(authToken, caseId, {
        dueDateIso,
        instructionNote,
      });
      await refreshWorkspace();
      setToastMessage(
        `Scheduled follow-up ${followUp.followUpId} for ${followUp.dueDate}.`
      );
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to schedule follow-up.'
      );
    }
  };

  const handleUpdateFollowUpStatus = async (
    followUpId: string,
    officerUpdateNote: string
  ) => {
    if (!authToken) return;
    try {
      await api.completeFollowUp(authToken, followUpId, officerUpdateNote);
      await refreshWorkspace();
      setToastMessage(`Marked follow-up ${followUpId} as Completed.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to update follow-up.'
      );
    }
  };

  const handleCloseCase = async (caseId: string) => {
    if (!authToken) return;
    try {
      await api.closeCase(authToken, caseId);
      await refreshWorkspace();
      setToastMessage(`Closed case ${caseId}. Animal status updated to Healthy.`);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to close case.'
      );
    }
  };

  const handleOpenCaseDossier = (caseId: string) => {
    if (!workspace) return;
    if (
      workspace.account.role === 'admin' ||
      workspace.account.role === 'veterinarian'
    ) {
      setActiveNavId('veterinary-cases');
    } else {
      setActiveNavId('veterinary-requests');
    }
    setSelectedCaseId(caseId);
  };

  if (!authToken) {
    return <LoginPage onAuthSuccess={handleAuthSuccess} />;
  }

  if (loadingWorkspace && !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4 text-sm text-[#4F5A53]">
        Loading your GOSETU workspace...
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
        <div className="w-full max-w-md rounded-lg border border-[#E2E6E1] bg-white p-6 text-center shadow-xs">
          <h1 className="font-display text-lg font-semibold text-[#1A1F1C]">
            Unable to open workspace
          </h1>
          <p className="mt-2 text-xs text-[#626E66]">
            {workspaceError || 'Your session could not be loaded.'}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => refreshWorkspace()}
              className="rounded-md bg-[#163C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D20]"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleConfirmSignOut}
              className="rounded-md border border-[#D4DBD4] bg-white px-4 py-2 text-xs font-medium text-[#3D4640] hover:bg-[#F1F3F0]"
            >
              Return to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    account: activeAccount,
    settings,
    farmers,
    animals,
    officers,
    veterinarians,
    visits,
    cases,
    followUps,
    notifications,
  } = workspace;

  const navItems = ROLE_NAV_CONFIG[activeAccount.role];
  const currentNavItem =
    navItems.find((item) => item.id === activeNavId) ??
    (activeNavId === 'help'
      ? UTILITY_NAV_ITEMS.help
      : activeNavId === 'settings'
        ? UTILITY_NAV_ITEMS.settings
        : navItems[0]);

  const loggedInFarmerRecord =
    farmers.find((f) => f.farmerId === activeAccount.linkedEntityId) ??
    farmers[0];
  const currentOfficerId = activeAccount.linkedEntityId ?? '';
  const currentVetId = activeAccount.linkedEntityId ?? '';
  const currentVetName = activeAccount.fullName;

  const renderMainContent = () => {
    if (currentNavItem.id === 'help' || currentNavItem.id === 'settings') {
      return (
        <UtilityPages
          mode={currentNavItem.id as 'help' | 'settings'}
          account={activeAccount}
          settings={settings}
          onSaveSettings={handleSaveSettings}
        />
      );
    }

    // --- Organization Administrator Views ---
    if (activeAccount.role === 'admin') {
      switch (currentNavItem.id) {
        case 'dashboard':
          return (
            <AdminDashboardPage
              account={activeAccount}
              globalSearch={globalSearch}
              onClearGlobalSearch={() => setGlobalSearch('')}
              onNavigateModule={handleSelectNav}
              onRefresh={() => refreshWorkspace()}
              totalFarmersCount={farmers.length}
              totalAnimalsCount={animals.length}
              officers={officers}
              visits={visits}
              cases={cases}
              followUps={followUps}
              onQuickRegisterFarmer={handleOpenNewFarmer}
              onOpenCaseDossier={handleOpenCaseDossier}
            />
          );
        case 'farmers':
          return (
            <FarmersPage
              farmers={farmers}
              animals={animals}
              officers={officers}
              visits={visits}
              cases={cases}
              globalSearch={globalSearch}
              selectedFarmerId={selectedFarmerId}
              onSelectFarmerId={setSelectedFarmerId}
              onOpenNewFarmer={handleOpenNewFarmer}
              onOpenEditFarmer={handleOpenEditFarmer}
              onOpenNewAnimalForFarmer={(fId) => handleOpenNewAnimal(fId, true)}
              onOpenAnimalProfile={(aId) => {
                setActiveNavId('animals');
                setSelectedAnimalId(aId);
              }}
              onOpenCaseDossier={handleOpenCaseDossier}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'animals':
          return (
            <AnimalsPage
              animals={animals}
              farmers={farmers}
              cases={cases}
              followUps={followUps}
              globalSearch={globalSearch}
              selectedAnimalId={selectedAnimalId}
              onSelectAnimalId={setSelectedAnimalId}
              onOpenNewAnimal={() => handleOpenNewAnimal(undefined, false)}
              onOpenEditAnimal={handleOpenEditAnimal}
              onOpenFarmerProfile={(fId) => {
                setActiveNavId('farmers');
                setSelectedFarmerId(fId);
              }}
              onOpenCaseDossier={handleOpenCaseDossier}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'field-officers':
          return (
            <FieldOfficersPage
              officers={officers}
              farmers={farmers}
              visits={visits}
              followUps={followUps}
              onCreateOfficer={handleCreateOfficer}
              onReassignFarmer={handleReassignFarmer}
              onOpenFarmerProfile={(fId) => {
                setActiveNavId('farmers');
                setSelectedFarmerId(fId);
              }}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'farm-visits':
          return (
            <FarmVisitsPage
              role="admin"
              visits={visits}
              animals={animals}
              globalSearch={globalSearch}
              onOpenScheduleVisit={() => setVisitModalOpen(true)}
              onStartVisit={handleStartVisit}
              onCompleteVisit={handleCompleteVisit}
              onCancelVisit={handleCancelVisit}
              onOpenObservationModal={setObservingVisit}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'veterinary-requests':
        case 'veterinary-cases':
          return (
            <VeterinaryCasesPage
              mode={
                currentNavItem.id === 'veterinary-requests'
                  ? 'requests'
                  : 'cases'
              }
              role="admin"
              cases={cases}
              farmers={farmers}
              animals={animals}
              followUps={followUps}
              globalSearch={globalSearch}
              selectedCaseId={selectedCaseId}
              onSelectCaseId={setSelectedCaseId}
              onOpenNewRequest={() => setVetRequestModalOpen(true)}
              onOpenAssignVet={setAssigningCase}
              onMarkUnderReview={handleMarkUnderReview}
              onSaveConsultation={handleSaveConsultation}
              onScheduleFollowUp={handleScheduleFollowUp}
              onCloseCase={handleCloseCase}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'veterinarians':
          return (
            <VeterinariansPage
              veterinarians={veterinarians}
              cases={cases}
              onCreateVeterinarian={handleCreateVeterinarian}
              onUpdateAvailability={handleUpdateVetAvailability}
              onOpenCase={handleOpenCaseDossier}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'follow-ups':
          return (
            <FollowUpsPage
              role="admin"
              followUps={followUps}
              globalSearch={globalSearch}
              onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
              onOpenCaseDossier={handleOpenCaseDossier}
              toastMessage={toastMessage}
              onDismissToast={() => setToastMessage(null)}
            />
          );
        case 'reports':
          return (
            <ReportsPage
              farmers={farmers}
              animals={animals}
              officers={officers}
              veterinarians={veterinarians}
              visits={visits}
              cases={cases}
              followUps={followUps}
            />
          );
      }
    }

    // --- Field Officer Views ---
    if (activeAccount.role === 'field_officer') {
      if (
        currentNavItem.id === 'dashboard' ||
        currentNavItem.id === 'assigned-farmers'
      ) {
        return (
          <FieldOfficerWorkspacePage
            activeNavId={currentNavItem.id}
            account={activeAccount}
            officerId={currentOfficerId}
            farmers={farmers}
            animals={animals}
            visits={visits}
            followUps={followUps}
            onNavigate={handleSelectNav}
            onStartVisit={handleStartVisit}
            onOpenObservationModal={setObservingVisit}
            onOpenNewRequest={() => setVetRequestModalOpen(true)}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      if (currentNavItem.id === 'farm-visits') {
        return (
          <FarmVisitsPage
            role="field_officer"
            officerId={currentOfficerId}
            visits={visits}
            animals={animals}
            globalSearch={globalSearch}
            onStartVisit={handleStartVisit}
            onCompleteVisit={handleCompleteVisit}
            onCancelVisit={handleCancelVisit}
            onOpenObservationModal={setObservingVisit}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      if (currentNavItem.id === 'veterinary-requests') {
        return (
          <VeterinaryCasesPage
            mode="requests"
            role="field_officer"
            cases={cases}
            farmers={farmers}
            animals={animals}
            followUps={followUps}
            globalSearch={globalSearch}
            selectedCaseId={selectedCaseId}
            onSelectCaseId={setSelectedCaseId}
            onOpenNewRequest={() => setVetRequestModalOpen(true)}
            onSaveConsultation={handleSaveConsultation}
            onScheduleFollowUp={handleScheduleFollowUp}
            onCloseCase={handleCloseCase}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      if (currentNavItem.id === 'follow-ups') {
        return (
          <FollowUpsPage
            role="field_officer"
            officerId={currentOfficerId}
            followUps={followUps}
            globalSearch={globalSearch}
            onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
            onOpenCaseDossier={handleOpenCaseDossier}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }
    }

    // --- Veterinarian Views ---
    if (activeAccount.role === 'veterinarian') {
      if (currentNavItem.id === 'dashboard') {
        return (
          <VetWorkspacePage
            account={activeAccount}
            vetId={currentVetId}
            cases={cases}
            followUps={followUps}
            onNavigate={handleSelectNav}
            onOpenCase={handleOpenCaseDossier}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      if (
        currentNavItem.id === 'veterinary-cases' ||
        currentNavItem.id === 'consultations'
      ) {
        return (
          <VeterinaryCasesPage
            mode={
              currentNavItem.id === 'consultations' ? 'consultations' : 'cases'
            }
            role="veterinarian"
            currentVetId={currentVetId}
            currentVetName={currentVetName}
            cases={cases}
            farmers={farmers}
            animals={animals}
            followUps={followUps}
            globalSearch={globalSearch}
            selectedCaseId={selectedCaseId}
            onSelectCaseId={setSelectedCaseId}
            onSaveConsultation={handleSaveConsultation}
            onScheduleFollowUp={handleScheduleFollowUp}
            onCloseCase={handleCloseCase}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      if (currentNavItem.id === 'follow-ups') {
        return (
          <FollowUpsPage
            role="veterinarian"
            followUps={followUps}
            globalSearch={globalSearch}
            onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
            onOpenCaseDossier={handleOpenCaseDossier}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }
    }

    // --- Farmer Views ---
    if (activeAccount.role === 'farmer') {
      if (!loggedInFarmerRecord) {
        return (
          <div className="rounded-lg border border-[#E2E6E1] bg-white p-6 text-xs text-[#4F5A53]">
            Your farmer membership profile is not linked yet. Contact your
            Organization Administrator for assistance.
          </div>
        );
      }

      if (currentNavItem.id === 'veterinary-requests') {
        return (
          <VeterinaryCasesPage
            mode="requests"
            role="farmer"
            currentFarmerId={loggedInFarmerRecord.farmerId}
            cases={cases}
            farmers={farmers}
            animals={animals}
            followUps={followUps}
            globalSearch={globalSearch}
            selectedCaseId={selectedCaseId}
            onSelectCaseId={setSelectedCaseId}
            onOpenNewRequest={() => setVetRequestModalOpen(true)}
            onSaveConsultation={handleSaveConsultation}
            onScheduleFollowUp={handleScheduleFollowUp}
            onCloseCase={handleCloseCase}
            toastMessage={toastMessage}
            onDismissToast={() => setToastMessage(null)}
          />
        );
      }

      return (
        <FarmerPortalPage
          activeNavId={currentNavItem.id}
          farmer={loggedInFarmerRecord}
          animals={animals}
          cases={cases}
          followUps={followUps}
          onNavigate={handleSelectNav}
          onRegisterAnimal={() =>
            handleOpenNewAnimal(loggedInFarmerRecord.farmerId, true)
          }
          onOpenNewRequest={() => setVetRequestModalOpen(true)}
          onOpenCaseDossier={handleOpenCaseDossier}
          toastMessage={toastMessage}
          onDismissToast={() => setToastMessage(null)}
        />
      );
    }

    return null;
  };

  return (
    <>
      <AppShell
        account={activeAccount}
        navItems={navItems}
        activeNavId={currentNavItem.id}
        activePageTitle={currentNavItem.label}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        onSelectNav={handleSelectNav}
        onRequestSignOut={() => setSignOutDialogOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      >
        {renderMainContent()}
      </AppShell>

      <FarmerFormModal
        open={farmerModalOpen}
        initialFarmer={editingFarmer}
        existingFarmers={farmers}
        officers={officers}
        onClose={() => {
          setFarmerModalOpen(false);
          setEditingFarmer(null);
        }}
        onSave={handleSaveFarmer}
      />

      <AnimalFormModal
        open={animalModalOpen}
        initialAnimal={editingAnimal}
        prefilledFarmerId={prefilledFarmerId}
        lockFarmerSelection={lockFarmerSelection}
        farmers={farmers}
        existingAnimals={animals}
        onClose={() => {
          setAnimalModalOpen(false);
          setEditingAnimal(null);
          setPrefilledFarmerId(undefined);
          setLockFarmerSelection(false);
        }}
        onSave={handleSaveAnimal}
      />

      <FarmVisitFormModal
        open={visitModalOpen}
        farmers={farmers}
        fieldOfficers={officers}
        onClose={() => setVisitModalOpen(false)}
        onSave={handleSaveScheduledVisit}
      />

      <ObservationModal
        open={Boolean(observingVisit)}
        visit={observingVisit}
        farmerAnimals={animals.filter(
          (a) => a.farmerId === observingVisit?.farmerId
        )}
        onClose={() => setObservingVisit(null)}
        onSave={handleSaveObservation}
      />

      <VetRequestFormModal
        open={vetRequestModalOpen}
        role={activeAccount.role}
        lockedFarmerId={
          activeAccount.role === 'farmer' && loggedInFarmerRecord
            ? loggedInFarmerRecord.farmerId
            : undefined
        }
        farmers={farmers}
        animals={animals}
        onClose={() => setVetRequestModalOpen(false)}
        onSubmit={handleSubmitVetRequest}
      />

      <AssignVetModal
        open={Boolean(assigningCase)}
        caseRecord={assigningCase}
        veterinarians={veterinarians}
        allCases={cases}
        onClose={() => setAssigningCase(null)}
        onAssign={handleAssignVet}
      />

      <ConfirmationDialog
        open={signOutDialogOpen}
        title="Logout of current session?"
        description={`You are signed in as ${activeAccount.fullName} (${activeAccount.roleLabel}). Signing out will return you to the login screen.`}
        confirmLabel="Logout"
        cancelLabel="Stay signed in"
        onConfirm={handleConfirmSignOut}
        onCancel={() => setSignOutDialogOpen(false)}
      />
    </>
  );
}
