import { HeartPulse, MapPin, Phone, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ToastBanner } from '../components/ui/ToastBanner';
import type { VeterinarianRecord, VeterinaryCaseRecord } from '../types/gosetu';

interface CreateVeterinarianInput {
  name: string;
  qualification: string;
  specialization: string;
  phone: string;
  clusters: string[];
  availability: 'Available' | 'In Field' | 'Off Duty';
  email?: string;
  password?: string;
}

interface VeterinariansPageProps {
  veterinarians: VeterinarianRecord[];
  cases: VeterinaryCaseRecord[];
  onCreateVeterinarian: (payload: CreateVeterinarianInput) => Promise<void>;
  onUpdateAvailability: (
    vetId: string,
    availability: 'Available' | 'In Field' | 'Off Duty'
  ) => Promise<void>;
  onOpenCase: (caseId: string) => void;
  toastMessage: string | null;
  onDismissToast: () => void;
}

export function VeterinariansPage({
  veterinarians,
  cases,
  onCreateVeterinarian,
  onUpdateAvailability,
  onOpenCase,
  toastMessage,
  onDismissToast,
}: VeterinariansPageProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [phone, setPhone] = useState('');
  const [clustersText, setClustersText] = useState('');
  const [availability, setAvailability] = useState<
    'Available' | 'In Field' | 'Off Duty'
  >('Available');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenAdd = () => {
    setName('');
    setQualification('');
    setSpecialization('');
    setPhone('');
    setClustersText('');
    setAvailability('Available');
    setEmail('');
    setPassword('');
    setError(null);
    setIsSaving(false);
    setAddOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Enter the veterinarian full name.');
      return;
    }
    if (qualification.trim().length < 2) {
      setError('Enter qualification (e.g. BVSc & AH, MVSc).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid phone number.');
      return;
    }
    if (email.trim() || password) {
      if (!email.trim().includes('@')) {
        setError('Enter a valid login email address.');
        return;
      }
      if (password.length < 8) {
        setError('Login password must be at least 8 characters.');
        return;
      }
    }

    setIsSaving(true);
    try {
      await onCreateVeterinarian({
        name: name.trim(),
        qualification: qualification.trim(),
        specialization:
          specialization.trim() || 'General Veterinary Practice',
        phone: phone.trim(),
        clusters: clustersText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        availability,
        email: email.trim() || undefined,
        password: email.trim() ? password : undefined,
      });
      setAddOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to add veterinarian.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner message={toastMessage} onDismiss={onDismissToast} />

      <div className="flex flex-col gap-4 border-b border-[#E2E6E1] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1A1F1C]">
            Veterinarian Management
          </h1>
          <p className="mt-1 text-xs text-[#4F5A53]">
            Panel veterinarians, clinical specializations, cluster coverage, and
            current assigned caseloads.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#163C2B] px-4 text-xs font-semibold text-white hover:bg-[#102D20] self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Veterinarian</span>
        </button>
      </div>

      {veterinarians.length === 0 ? (
        <div className="rounded-lg border border-[#E2E6E1] bg-white px-6 py-12 text-center shadow-xs">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md bg-[#EDF2EE] text-[#163C2B]">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-base font-semibold text-[#1A1F1C]">
            No veterinarians added yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#626E66]">
            Add panel veterinarians and their login credentials so incoming
            veterinary cases can be assigned for clinical consultation.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#163C2B] px-4 text-xs font-semibold text-white hover:bg-[#102D20]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Veterinarian</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {veterinarians.map((vet) => {
            const vetCases = cases.filter((c) => c.assignedVetId === vet.id);
            const activeCases = vetCases.filter(
              (c) =>
                c.status !== 'Closed' &&
                c.status !== 'Resolved' &&
                c.status !== 'Cancelled'
            );
            const completedCases = vetCases.filter(
              (c) => c.status === 'Resolved' || c.status === 'Closed'
            );

            return (
              <section
                key={vet.id}
                className="flex flex-col justify-between rounded-lg border border-[#E2E6E1] bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#EDF2EE] text-[#163C2B]">
                        <HeartPulse className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h2 className="font-display text-base font-semibold text-[#1A1F1C]">
                          {vet.name}
                        </h2>
                        <p className="text-[11px] text-[#626E66]">
                          {vet.qualification}
                        </p>
                      </div>
                    </div>

                    <select
                      aria-label={`Availability for ${vet.name}`}
                      value={vet.availability}
                      onChange={(e) =>
                        onUpdateAvailability(
                          vet.id,
                          e.target.value as 'Available' | 'In Field' | 'Off Duty'
                        )
                      }
                      className="rounded-md border border-[#D4DBD4] bg-white px-2 py-1 text-[11px] font-medium text-[#1A1F1C]"
                    >
                      <option value="Available">Available</option>
                      <option value="In Field">In Field</option>
                      <option value="Off Duty">Off Duty</option>
                    </select>
                  </div>

                  <p className="mt-3 text-xs font-medium text-[#163C2B]">
                    {vet.specialization}
                  </p>

                  <div className="mt-3 space-y-1.5 text-xs text-[#4F5A53]">
                    <p className="flex items-center gap-1.5 font-mono">
                      <Phone className="h-3.5 w-3.5 text-[#52796F]" aria-hidden="true" />
                      <span>{vet.phone}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#52796F]" aria-hidden="true" />
                      <span>
                        {vet.clusters.length > 0
                          ? vet.clusters.join(', ')
                          : 'All clusters'}
                      </span>
                    </p>
                    {vet.email && (
                      <p className="text-[11px] text-[#626E66]">
                        Portal login: {vet.email}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-md border border-[#ECEFEA] bg-[#FAFBF9] p-3 text-center">
                    <div>
                      <p className="font-display text-lg font-semibold text-[#1A1F1C] tabular-nums">
                        {activeCases.length}
                      </p>
                      <p className="text-[11px] text-[#626E66]">Active Cases</p>
                    </div>
                    <div>
                      <p className="font-display text-lg font-semibold text-[#166534] tabular-nums">
                        {completedCases.length}
                      </p>
                      <p className="text-[11px] text-[#626E66]">
                        Resolved / Closed
                      </p>
                    </div>
                  </div>

                  {activeCases.length > 0 && (
                    <div className="mt-4 border-t border-[#ECEFEA] pt-3">
                      <p className="text-[11px] font-semibold text-[#626E66]">
                        Current Assigned Cases
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {activeCases.map((c) => (
                          <li key={c.caseId}>
                            <button
                              type="button"
                              onClick={() => onOpenCase(c.caseId)}
                              className="flex w-full items-center justify-between rounded border border-[#ECEFEA] bg-white px-2.5 py-1.5 text-left text-xs hover:bg-[#F7F8F6]"
                            >
                              <span className="font-mono font-medium text-[#163C2B]">
                                {c.caseId}
                              </span>
                              <span className="truncate text-[#4F5A53]">
                                {c.farmerName} · {c.status}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Add Veterinarian Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1F1C]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-vet-title"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#E2E6E1] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E6E1] px-6 py-4">
              <div>
                <h3
                  id="add-vet-title"
                  className="font-display text-lg font-semibold text-[#1A1F1C]"
                >
                  Add Veterinarian
                </h3>
                <p className="mt-0.5 text-xs text-[#626E66]">
                  Register a panel veterinarian and optionally enable portal
                  login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close modal"
                className="rounded p-1 text-[#626E66] hover:bg-[#F1F3F0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-[#F3C6C6] bg-[#FEF5F5] px-3 py-2 text-xs text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="vet-name"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Full Name <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="vet-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. Full Name"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="vet-qual"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Qualification <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="vet-qual"
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. BVSc & AH"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="vet-phone"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Phone Number <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="vet-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contact number"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 font-mono text-sm text-[#1A1F1C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="vet-spec"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Specialization
                  </label>
                  <input
                    id="vet-spec"
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Dairy Medicine"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="vet-avail"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Initial Availability
                  </label>
                  <select
                    id="vet-avail"
                    value={availability}
                    onChange={(e) =>
                      setAvailability(
                        e.target.value as 'Available' | 'In Field' | 'Off Duty'
                      )
                    }
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                  >
                    <option value="Available">Available</option>
                    <option value="In Field">In Field</option>
                    <option value="Off Duty">Off Duty</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="vet-clusters"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Assigned Clusters (Comma-separated)
                </label>
                <input
                  id="vet-clusters"
                  type="text"
                  value={clustersText}
                  onChange={(e) => setClustersText(e.target.value)}
                  placeholder="e.g. North Zone, Central Zone"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                />
              </div>

              <div className="border-t border-[#ECEFEA] pt-4">
                <p className="text-xs font-semibold text-[#2D6A4F]">
                  Portal Login Credentials (Optional)
                </p>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="vet-email"
                      className="block text-xs font-semibold text-[#3D4640]"
                    >
                      Login Email
                    </label>
                    <input
                      id="vet-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@organization.org"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="vet-password"
                      className="block text-xs font-semibold text-[#3D4640]"
                    >
                      Initial Password
                    </label>
                    <input
                      id="vet-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#ECEFEA] pt-4">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-md border border-[#D4DBD4] bg-white px-4 py-2 text-xs font-medium text-[#3D4640]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-md bg-[#163C2B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#102D20] disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : 'Add Veterinarian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
