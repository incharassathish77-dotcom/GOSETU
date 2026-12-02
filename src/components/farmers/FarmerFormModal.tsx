import { X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  FarmerRecord,
  FarmerStatus,
  FieldOfficerOption,
} from '../../types/gosetu';

export interface FarmerFormValues {
  farmerId?: string;
  fullName: string;
  phone: string;
  alternatePhone?: string;
  village: string;
  subCluster: string;
  address: string;
  assignedOfficerId: string;
  status: FarmerStatus;
  notes?: string;
  email?: string;
  password?: string;
}

interface FarmerFormModalProps {
  open: boolean;
  initialFarmer: FarmerRecord | null;
  existingFarmers: FarmerRecord[];
  officers: FieldOfficerOption[];
  onClose: () => void;
  onSave: (values: FarmerFormValues, isEdit: boolean) => Promise<void> | void;
}

interface FieldErrors {
  fullName?: string;
  phone?: string;
  alternatePhone?: string;
  village?: string;
  subCluster?: string;
  address?: string;
  email?: string;
  password?: string;
}

export function FarmerFormModal({
  open,
  initialFarmer,
  existingFarmers,
  officers,
  onClose,
  onSave,
}: FarmerFormModalProps) {
  const isEdit = Boolean(initialFarmer);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [village, setVillage] = useState('');
  const [subCluster, setSubCluster] = useState('');
  const [address, setAddress] = useState('');
  const [assignedOfficerId, setAssignedOfficerId] = useState('UNASSIGNED');
  const [status, setStatus] = useState<FarmerStatus>('Active');
  const [notes, setNotes] = useState('');
  const [portalEmail, setPortalEmail] = useState('');
  const [portalPassword, setPortalPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const knownVillages = useMemo(() => {
    const set = new Set<string>();
    for (const f of existingFarmers) {
      if (f.village) set.add(f.village);
    }
    for (const o of officers) {
      for (const v of o.villages) {
        if (v) set.add(v);
      }
    }
    return Array.from(set).sort();
  }, [existingFarmers, officers]);

  useEffect(() => {
    if (!open) return;
    if (initialFarmer) {
      setFullName(initialFarmer.fullName);
      setPhone(initialFarmer.phone);
      setAlternatePhone(initialFarmer.alternatePhone ?? '');
      setVillage(initialFarmer.village);
      setSubCluster(initialFarmer.subCluster);
      setAddress(initialFarmer.address);
      setAssignedOfficerId(initialFarmer.assignedOfficerId || 'UNASSIGNED');
      setStatus(initialFarmer.status);
      setNotes(initialFarmer.notes ?? '');
      setPortalEmail('');
      setPortalPassword('');
    } else {
      const firstOfficer = officers[0];
      setFullName('');
      setPhone('');
      setAlternatePhone('');
      setVillage('');
      setSubCluster(firstOfficer?.subCluster ?? '');
      setAddress('');
      setAssignedOfficerId(firstOfficer?.id ?? 'UNASSIGNED');
      setStatus('Active');
      setNotes('');
      setPortalEmail('');
      setPortalPassword('');
    }
    setErrors({});
    setSubmitError(null);
    setIsSaving(false);
  }, [open, initialFarmer, officers]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleOfficerChange = (nextOfficerId: string) => {
    setAssignedOfficerId(nextOfficerId);
    const officer = officers.find((o) => o.id === nextOfficerId);
    if (officer && !subCluster.trim()) {
      setSubCluster(officer.subCluster);
    }
  };

  const validate = (): boolean => {
    const nextErrors: FieldErrors = {};
    const cleanPhone = phone.replace(/\D/g, '');
    const cleanAlt = alternatePhone.replace(/\D/g, '');

    if (!fullName.trim() || fullName.trim().length < 3) {
      nextErrors.fullName = 'Enter the farmer’s full name (at least 3 characters).';
    }
    if (!/^\d{7,15}$/.test(cleanPhone)) {
      nextErrors.phone = 'Enter a valid primary phone number (7–15 digits).';
    } else {
      const duplicate = existingFarmers.find(
        (f) => f.phone === cleanPhone && f.farmerId !== initialFarmer?.farmerId
      );
      if (duplicate) {
        nextErrors.phone = `This phone number is already linked to ${duplicate.fullName} (${duplicate.farmerId}).`;
      }
    }

    if (alternatePhone.trim() && !/^\d{7,15}$/.test(cleanAlt)) {
      nextErrors.alternatePhone = 'Alternate number must be 7–15 digits.';
    }

    if (!village.trim()) {
      nextErrors.village = 'Enter a village or locality name.';
    }
    if (!subCluster.trim()) {
      nextErrors.subCluster = 'Enter a cluster or operational unit.';
    }
    if (!address.trim() || address.trim().length < 4) {
      nextErrors.address = 'Enter a house, ward, or shed location address.';
    }

    if (!isEdit && (portalEmail.trim() || portalPassword)) {
      if (!portalEmail.trim().includes('@')) {
        nextErrors.email = 'Enter a valid email address for portal login.';
      }
      if (portalPassword.length < 8) {
        nextErrors.password = 'Portal password must be at least 8 characters.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSaving(true);
    try {
      await onSave(
        {
          farmerId: initialFarmer?.farmerId,
          fullName: fullName.trim(),
          phone: phone.replace(/\D/g, ''),
          alternatePhone: alternatePhone.trim()
            ? alternatePhone.replace(/\D/g, '')
            : undefined,
          village: village.trim(),
          subCluster: subCluster.trim(),
          address: address.trim(),
          assignedOfficerId,
          status,
          notes: notes.trim() || undefined,
          email: !isEdit && portalEmail.trim() ? portalEmail.trim() : undefined,
          password:
            !isEdit && portalEmail.trim() ? portalPassword : undefined,
        },
        isEdit
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to save farmer record.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1F1C]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="farmer-form-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#E2E6E1] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E6E1] bg-white px-6 py-4">
          <div>
            <h2
              id="farmer-form-title"
              className="font-display text-lg font-semibold text-[#1A1F1C]"
            >
              {isEdit
                ? `Edit Farmer · ${initialFarmer?.farmerId}`
                : 'Register New Farmer'}
            </h2>
            <p className="mt-0.5 text-xs text-[#626E66]">
              Fields marked with <span className="text-[#B91C1C]">*</span> are
              required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close farmer form"
            className="rounded-md p-1.5 text-[#626E66] hover:bg-[#F1F3F0] hover:text-[#1A1F1C]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6" noValidate>
          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-[#F3C6C6] bg-[#FEF5F5] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
            >
              {submitError}
            </div>
          )}

          {/* Section 1: Personal & Contact */}
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-[#2D6A4F]">
              1. Farmer Identity &amp; Contact
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="farmer-full-name"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Full Name <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="farmer-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter farmer full name"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="farmer-phone"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Primary Contact Number <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="farmer-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="Mobile number"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 font-mono text-sm text-[#1A1F1C] placeholder:font-sans placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.phone}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="farmer-alt-phone"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Alternate Contact Number
                </label>
                <input
                  id="farmer-alt-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  value={alternatePhone}
                  onChange={(e) =>
                    setAlternatePhone(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Optional alternate number"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 font-mono text-sm text-[#1A1F1C] placeholder:font-sans placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                {errors.alternatePhone && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {errors.alternatePhone}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Location & Field Officer Assignment */}
          <div className="border-t border-[#ECEFEA] pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-[#2D6A4F]">
              2. Village Location &amp; Field Officer Assignment
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="farmer-village"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Village / Locality <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="farmer-village"
                  type="text"
                  list="farmer-village-suggestions"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Enter village name"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                <datalist id="farmer-village-suggestions">
                  {knownVillages.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
                {errors.village && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.village}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="farmer-subcluster"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Sub-Cluster / Zone <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="farmer-subcluster"
                  type="text"
                  value={subCluster}
                  onChange={(e) => setSubCluster(e.target.value)}
                  placeholder="e.g. North Cluster"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                {errors.subCluster && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {errors.subCluster}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="farmer-officer"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Assigned Field Officer
                </label>
                <select
                  id="farmer-officer"
                  value={assignedOfficerId}
                  onChange={(e) => handleOfficerChange(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                >
                  <option value="UNASSIGNED">Unassigned (Assign later)</option>
                  {officers.map((officer) => (
                    <option key={officer.id} value={officer.id}>
                      {officer.name} · {officer.subCluster}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="farmer-status"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Membership Status
                </label>
                <select
                  id="farmer-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as FarmerStatus)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="farmer-address"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Farm / Shed Address <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="farmer-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ward, landmark, or shed address"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
                {errors.address && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{errors.address}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="farmer-notes"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Operational Notes
                </label>
                <textarea
                  id="farmer-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes on dairy shed access or herd notes"
                  className="mt-1.5 w-full rounded-md border border-[#D4DBD4] bg-white px-3 py-2 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                />
              </div>
            </div>
          </div>

          {!isEdit && (
            <div className="border-t border-[#ECEFEA] pt-5">
              <h3 className="text-xs font-semibold tracking-wide text-[#2D6A4F]">
                3. Farmer Portal Sign-In (Optional)
              </h3>
              <p className="mt-1 text-xs text-[#626E66]">
                Provide an email and password if this farmer will sign in
                directly to submit requests.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="farmer-portal-email"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Portal Email
                  </label>
                  <input
                    id="farmer-portal-email"
                    type="email"
                    value={portalEmail}
                    onChange={(e) => setPortalEmail(e.target.value)}
                    placeholder="farmer@example.org"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="farmer-portal-password"
                    className="block text-xs font-semibold text-[#3D4640]"
                  >
                    Initial Password
                  </label>
                  <input
                    id="farmer-portal-password"
                    type="password"
                    value={portalPassword}
                    onChange={(e) => setPortalPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                  />
                  {errors.password && (
                    <p className="mt-1 text-xs text-[#B91C1C]">
                      {errors.password}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#ECEFEA] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#D4DBD4] bg-white px-4 py-2 text-xs font-medium text-[#3D4640] transition-colors hover:bg-[#F1F3F0] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md bg-[#163C2B] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#102D20] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSaving
                ? 'Saving...'
                : isEdit
                  ? 'Save Farmer Changes'
                  : 'Register Farmer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
