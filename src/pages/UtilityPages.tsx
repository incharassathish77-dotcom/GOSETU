import { CheckCircle2, HelpCircle, Phone, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ROLE_GOVERNANCE_NOTES } from '../config/constants';
import type { OrganizationSettings, StakeholderAccount } from '../types/gosetu';

interface UtilityPageProps {
  mode: 'settings' | 'help';
  account: StakeholderAccount;
  settings: OrganizationSettings;
  onSaveSettings?: (next: OrganizationSettings) => Promise<void>;
}

export function UtilityPages({
  mode,
  account,
  settings,
  onSaveSettings,
}: UtilityPageProps) {
  const [organizationName, setOrganizationName] = useState(
    settings.organizationName
  );
  const [territoryOrUnit, setTerritoryOrUnit] = useState(
    settings.territoryOrUnit
  );
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [supportHours, setSupportHours] = useState(settings.supportHours);
  const [urgentAlertsEnabled, setUrgentAlertsEnabled] = useState(
    settings.urgentAlertsEnabled
  );
  const [overdueAlertsEnabled, setOverdueAlertsEnabled] = useState(
    settings.overdueAlertsEnabled
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrganizationName(settings.organizationName);
    setTerritoryOrUnit(settings.territoryOrUnit);
    setSupportPhone(settings.supportPhone);
    setSupportHours(settings.supportHours);
    setUrgentAlertsEnabled(settings.urgentAlertsEnabled);
    setOverdueAlertsEnabled(settings.overdueAlertsEnabled);
  }, [settings]);

  if (mode === 'help') {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E6E1] pb-5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1A1F1C]">
            Help &amp; Operational Support
          </h1>
          <p className="mt-1 text-xs text-[#4F5A53]">
            Workflow reference and coordination support for{' '}
            {settings.organizationName}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-lg border border-[#E2E6E1] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1A1F1C]">
              <HelpCircle className="h-4 w-4 text-[#163C2B]" aria-hidden="true" />
              <span>End-to-End Care Coordination Workflow</span>
            </div>
            <ol className="mt-4 space-y-2.5 text-xs text-[#3D4640]">
              <li>
                <span className="font-semibold text-[#1A1F1C]">
                  1. Registry Onboarding:
                </span>{' '}
                Administrators register farmers, tag livestock, and assign a
                primary Field Officer.
              </li>
              <li>
                <span className="font-semibold text-[#1A1F1C]">
                  2. Farm Visits &amp; Observations:
                </span>{' '}
                Field Officers execute scheduled visits, record observable signs,
                and submit Veterinary Assistance Requests when needed.
              </li>
              <li>
                <span className="font-semibold text-[#1A1F1C]">
                  3. Triage &amp; Case Assignment:
                </span>{' '}
                Administrators review incoming requests and assign them to a
                panel Veterinarian.
              </li>
              <li>
                <span className="font-semibold text-[#1A1F1C]">
                  4. Consultation &amp; Follow-up:
                </span>{' '}
                Veterinarians record clinical findings, diagnosis, medications,
                and schedule Field Officer follow-ups before closing cases.
              </li>
            </ol>
          </section>

          <section className="rounded-lg border border-[#E2E6E1] bg-white p-5 shadow-xs">
            <h2 className="font-display text-sm font-semibold text-[#1A1F1C]">
              Organization Coordination Desk
            </h2>
            <div className="mt-4 space-y-3 text-xs text-[#4F5A53]">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#52796F]" aria-hidden="true" />
                <span>
                  Operations Helpline:{' '}
                  <span className="font-mono font-semibold text-[#1A1F1C]">
                    {settings.supportPhone || 'Not configured in Settings'}
                  </span>
                </span>
              </p>
              <p>Support Hours: {settings.supportHours}</p>
              <p className="rounded-md border border-[#ECEFEA] bg-[#FAFBF9] p-3">
                For acute livestock emergencies, flag Veterinary Assistance
                Requests as{' '}
                <span className="font-semibold text-[#B91C1C]">Urgent</span>{' '}
                priority for immediate Administrator dispatch.
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const isAdmin = account.role === 'admin';

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSaveSettings || !isAdmin) return;
    setError(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      await onSaveSettings({
        organizationName: organizationName.trim(),
        territoryOrUnit: territoryOrUnit.trim(),
        supportPhone: supportPhone.trim(),
        supportHours: supportHours.trim(),
        urgentAlertsEnabled,
        overdueAlertsEnabled,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E6E1] pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1A1F1C]">
          Workspace Settings &amp; Role Governance
        </h1>
        <p className="mt-1 text-xs text-[#4F5A53]">
          Manage organization profile, support contact, notification settings,
          and role boundaries.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-[#E2E6E1] bg-white p-5 shadow-xs">
          <h2 className="font-display text-base font-semibold text-[#1A1F1C]">
            Organization &amp; Alert Configuration
          </h2>

          <form onSubmit={handleSave} className="mt-4 space-y-4">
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
                htmlFor="set-org-name"
                className="block text-xs font-semibold text-[#3D4640]"
              >
                Organization Name
              </label>
              <input
                id="set-org-name"
                type="text"
                disabled={!isAdmin}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-xs text-[#1A1F1C] disabled:bg-[#F7F8F6]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-territory"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Primary Region / Unit
                </label>
                <input
                  id="set-territory"
                  type="text"
                  disabled={!isAdmin}
                  value={territoryOrUnit}
                  onChange={(e) => setTerritoryOrUnit(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-xs text-[#1A1F1C] disabled:bg-[#F7F8F6]"
                />
              </div>
              <div>
                <label
                  htmlFor="set-support-phone"
                  className="block text-xs font-semibold text-[#3D4640]"
                >
                  Operations Helpline Phone
                </label>
                <input
                  id="set-support-phone"
                  type="text"
                  disabled={!isAdmin}
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  placeholder="Optional support phone"
                  className="mt-1.5 h-9 w-full rounded-md border border-[#D4DBD4] bg-white px-3 font-mono text-xs text-[#1A1F1C] disabled:bg-[#F7F8F6]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="set-hours"
                className="block text-xs font-semibold text-[#3D4640]"
              >
                Support Working Hours
              </label>
              <input
                id="set-hours"
                type="text"
                disabled={!isAdmin}
                value={supportHours}
                onChange={(e) => setSupportHours(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-[#D4DBD4] bg-white px-3 text-xs text-[#1A1F1C] disabled:bg-[#F7F8F6]"
              />
            </div>

            <label className="flex items-center justify-between gap-4 rounded-md border border-[#ECEFEA] bg-[#FAFBF9] p-3.5 text-xs cursor-pointer">
              <div>
                <p className="font-semibold text-[#1A1F1C]">
                  Urgent Veterinary Request Alerts
                </p>
                <p className="mt-0.5 text-[#626E66]">
                  Surface immediate notifications when Urgent requests arrive
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={urgentAlertsEnabled}
                onChange={(e) => setUrgentAlertsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#B8C2BA] text-[#163C2B]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-md border border-[#ECEFEA] bg-[#FAFBF9] p-3.5 text-xs cursor-pointer">
              <div>
                <p className="font-semibold text-[#1A1F1C]">
                  Overdue Follow-up Escalations
                </p>
                <p className="mt-0.5 text-[#626E66]">
                  Flag follow-up visits past their scheduled due date
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={overdueAlertsEnabled}
                onChange={(e) => setOverdueAlertsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#B8C2BA] text-[#163C2B]"
              />
            </label>

            {isAdmin && (
              <div className="flex items-center justify-between pt-2">
                <div>
                  {savedNotice && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Settings saved.</span>
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-[#163C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D20] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            )}
          </form>
        </section>

        <section className="rounded-lg border border-[#E2E6E1] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#163C2B]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#1A1F1C]">
              Role Governance Matrix
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {ROLE_GOVERNANCE_NOTES.map((item) => (
              <div
                key={item.role}
                className="rounded-md border border-[#ECEFEA] bg-[#FAFBF9] p-3 text-xs"
              >
                <p className="font-semibold text-[#1A1F1C]">{item.roleLabel}</p>
                <p className="mt-0.5 text-[#4F5A53]">{item.restrictionsNote}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
