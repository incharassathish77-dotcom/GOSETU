import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { FarmerRecord, FieldOfficerOption } from '../../types/gosetu';
import { addDaysIsoDate } from '../../utils/date';

interface FarmVisitFormModalProps {
  open: boolean;
  farmers: FarmerRecord[];
  fieldOfficers: FieldOfficerOption[];
  onClose: () => void;
  onSave: (payload: {
    farmerId: string;
    fieldOfficerId: string;
    scheduledDate: string;
    scheduledTime: string;
    purpose: string;
  }) => Promise<void> | void;
}

export function FarmVisitFormModal({
  open,
  farmers,
  fieldOfficers,
  onClose,
  onSave,
}: FarmVisitFormModalProps) {
  const activeFarmers = farmers.filter((f) => f.status === 'Active');
  const [farmerId, setFarmerId] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(addDaysIsoDate(1));
  const [scheduledTime, setScheduledTime] = useState('10:00 AM');
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const first = activeFarmers[0] ?? farmers[0];
    setFarmerId(first?.farmerId ?? '');
    const defaultOfficer =
      first && first.assignedOfficerId !== 'UNASSIGNED'
        ? first.assignedOfficerId
        : fieldOfficers[0]?.id ?? '';
    setOfficerId(defaultOfficer);
    setScheduledDate(addDaysIsoDate(1));
    setScheduledTime('10:00 AM');
    setPurpose('');
    setError(null);
    setIsSaving(false);
  }, [open, farmers, fieldOfficers]);

  const handleFarmerChange = (nextId: string) => {
    setFarmerId(nextId);
    const found = farmers.find((f) => f.farmerId === nextId);
    if (found && found.assignedOfficerId !== 'UNASSIGNED') {
      setOfficerId(found.assignedOfficerId);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!farmerId || !officerId || !scheduledDate || !purpose.trim()) {
      setError('Complete farmer, field officer, date, and visit purpose.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        farmerId,
        fieldOfficerId: officerId,
        scheduledDate,
        scheduledTime,
        purpose: purpose.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule visit.');
    } finally {
      setIsSaving(false);
    }
  };

  const canSchedule = farmers.length > 0 && fieldOfficers.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1F1C]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[#E2E6E1] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E6E1] px-6 py-4">
          <div>
            <h2
              id="visit-modal-title"
              className="font-display text-lg font-semibold text-[#1A1F1C]"
            >
              Schedule Farm Visit
            </h2>
            <p className="mt-0.5 text-xs text-[#626E66]">
              Assign a field officer visit for routine herd checks or follow-ups.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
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

          {!canSchedule && (
            <div className="rounded-md border border-[#F3D9A6] bg-[#FEF6E7] px-3 py-2 text-xs text-[#92400E]">
              Register at least one farmer and one field officer before scheduling
              a farm visit.
            </div>
          )}

          <div>
            <label
              htmlFor="visit-farmer"
              className="block text-xs font-semibold text-[#3D4640]"
            >
              Farmer &amp; Farm Location <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="visit-farmer"
              value={farmerId}
              onChange={(e) => handleFarmerChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
            >
              {farmers.length === 0 ? (
                <option value="">No farmers registered</option>
              ) : (
                farmers.map((f) => (
                  <option key={f.farmerId} value={f.farmerId}>
                    {f.fullName} ({f.village}) · {f.farmerId}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="visit-officer"
              className="block text-xs font-semibold text-[#3D4640]"
            >
              Assigned Field Officer <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="visit-officer"
              value={officerId}
              onChange={(e) => setOfficerId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
            >
              {fieldOfficers.length === 0 ? (
                <option value="">No field officers registered</option>
              ) : (
                fieldOfficers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · {o.subCluster}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="visit-date"
                className="block text-xs font-semibold text-[#3D4640]"
              >
                Scheduled Date <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="visit-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
              />
            </div>

            <div>
              <label
                htmlFor="visit-time"
                className="block text-xs font-semibold text-[#3D4640]"
              >
                Time Slot
              </label>
              <select
                id="visit-time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
              >
                <option value="08:30 AM">08:30 AM</option>
                <option value="10:00 AM">10:00 AM</option>
                <option value="11:30 AM">11:30 AM</option>
                <option value="02:00 PM">02:00 PM</option>
                <option value="04:00 PM">04:00 PM</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="visit-purpose"
              className="block text-xs font-semibold text-[#3D4640]"
            >
              Visit Purpose <span className="text-[#B91C1C]">*</span>
            </label>
            <textarea
              id="visit-purpose"
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Routine herd inspection, ear-tag verification, or follow-up check"
              className="mt-1.5 w-full rounded-md border border-[#D4DBD4] bg-white px-3 py-2 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#ECEFEA] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#D4DBD4] bg-white px-4 py-2 text-xs font-medium text-[#3D4640] hover:bg-[#F1F3F0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSchedule || isSaving}
              className="rounded-md bg-[#163C2B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#102D20] disabled:opacity-50"
            >
              {isSaving ? 'Scheduling...' : 'Schedule Visit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
