import {
  ArrowRight,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { StakeholderAccount, UserRole } from '../types/gosetu';

interface LoginPageProps {
  onAuthSuccess: (token: string, account: StakeholderAccount) => void;
}

type AuthMode = 'login' | 'register';

const LOGIN_PHOTO_URL =
  '/src/assets/images/gosetu_login_field_care_1794909992970.jpg';

const CLUSTER_OPTIONS = [
  'Headquarters',
  'North Cluster',
  'Central Cluster',
  'South Cluster',
  'East Cluster',
  'West Cluster',
];

const QUALIFICATION_OPTIONS = [
  'BVSc & AH',
  'MVSc',
  'BVSc',
  'Veterinary Diploma',
];

export function LoginPage({ onAuthSuccess }: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [organizationBanner, setOrganizationBanner] = useState('GOSETU');

  // Create Account fields
  const [role, setRole] = useState<UserRole>('farmer');
  const [organizationName, setOrganizationName] = useState('');
  const [territoryOrUnit, setTerritoryOrUnit] = useState('Central Cluster');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [qualification, setQualification] = useState('BVSc & AH');

  // Shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [serverOfflineMessage, setServerOfflineMessage] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageError, setImageError] = useState(false);

  const loadAuthStatus = useCallback(async () => {
    setCheckingStatus(true);
    setServerOfflineMessage(null);
    try {
      const status = await api.getAuthStatus();
      const adminConfigured =
        typeof status.hasAdmin === 'boolean'
          ? status.hasAdmin
          : !status.needsAdminSetup;
      setHasAdmin(adminConfigured);
      if (status.organizationName) {
        setOrganizationBanner(status.organizationName);
      }
      if (!adminConfigured) {
        setMode('register');
        setRole('admin');
        setTerritoryOrUnit('Headquarters');
      } else {
        setMode('login');
        setRole((current) => (current === 'admin' ? 'farmer' : current));
      }
    } catch (err) {
      const detail =
        err instanceof Error && err.message ? ` (${err.message})` : '';
      setServerOfflineMessage(
        `Unable to connect to server${detail}. Check connection and retry.`
      );
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    if (nextMode === 'register' && hasAdmin && role === 'admin') {
      setRole('farmer');
    }
  };

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setErrorMessage(null);
    if (nextRole === 'admin') {
      setTerritoryOrUnit('Headquarters');
    } else if (territoryOrUnit === 'Headquarters') {
      setTerritoryOrUnit('Central Cluster');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setErrorMessage('Enter both your email address and password.');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await api.login({ email: email.trim(), password });
        onAuthSuccess(res.token, res.account);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to sign in.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Create Account validation
    if (fullName.trim().length < 2) {
      setErrorMessage('Enter your full name.');
      return;
    }
    if (role === 'admin' && organizationName.trim().length < 2) {
      setErrorMessage('Enter your organization or cooperative name.');
      return;
    }
    if (role !== 'admin' && phone.replace(/\D/g, '').length < 7) {
      setErrorMessage('Enter a valid phone number.');
      return;
    }
    if (role === 'farmer' && village.trim().length < 2) {
      setErrorMessage('Enter your village or locality name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.register({
        role,
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        organizationName:
          role === 'admin' ? organizationName.trim() : undefined,
        territoryOrUnit,
        phone: role !== 'admin' ? phone.trim() : undefined,
        village: role === 'farmer' ? village.trim() : undefined,
        qualification: role === 'veterinarian' ? qualification : undefined,
      });
      onAuthSuccess(res.token, res.account);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to create account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#1A1F1C] lg:grid lg:grid-cols-12">
      {/* Left Documentary Brand Panel */}
      <div className="relative hidden overflow-hidden bg-[#102D20] lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        {!imageError && (
          <img
            src={LOGIN_PHOTO_URL}
            alt="Veterinarian and field officer examining dairy cattle at a cooperative farm"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}

        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0C2117]/95 via-[#102D20]/65 to-[#102D20]/45"
          aria-hidden="true"
        />

        {/* Brand Mark */}
        <div className="relative z-10 p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-white/25 bg-[#163C2B] text-white">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v18" />
                <path d="M5 9c0-3 3.5-5 7-5s7 2 7 5" />
                <path d="M6 15c1.5 2 3.8 3 6 3s4.5-1 6-3" />
              </svg>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl font-bold tracking-tight text-white">
                GOSETU
              </span>
              <span className="text-sm font-medium text-[#C4D7CC]">गोसेतु</span>
            </div>
          </div>
        </div>

        {/* Institutional Copy */}
        <div className="relative z-10 p-10">
          <p className="text-xs font-semibold tracking-wide text-[#C4D7CC]">
            Connecting Care. Protecting Livestock.
          </p>
          <h1 className="mt-3 max-w-md font-display text-3xl font-semibold leading-tight text-white [text-wrap:balance]">
            Coordinated field operations and veterinary care for livestock
            organizations.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#D8E3DC]">
            Centralize farmer and animal registries, field officer farm visits,
            veterinary case routing, and clinical follow-ups in one structured
            system.
          </p>

          <div className="mt-8 border-t border-white/15 pt-5 text-xs text-[#C4D7CC]">
            <span>{organizationBanner}</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Stakeholder Workspace Portal</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          {/* Mobile Brand Lockup */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#163C2B] text-white">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v18" />
                <path d="M5 9c0-3 3.5-5 7-5s7 2 7 5" />
                <path d="M6 15c1.5 2 3.8 3 6 3s4.5-1 6-3" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-lg font-bold text-[#163C2B]">
                  GOSETU
                </span>
                <span className="text-xs font-medium text-[#52796F]">गोसेतु</span>
              </div>
              <p className="text-xs text-[#626E66]">
                Connecting Care. Protecting Livestock.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E6E1] bg-white p-6 shadow-xs sm:p-8">
            {/* Mode Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Account access mode"
              className="grid grid-cols-2 gap-1 rounded-md bg-[#F1F4F0] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`h-9 rounded text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#163C2B] shadow-xs'
                    : 'text-[#4F5A53] hover:text-[#1A1F1C]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`h-9 rounded text-sm font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#163C2B] shadow-xs'
                    : 'text-[#4F5A53] hover:text-[#1A1F1C]'
                }`}
              >
                Create Account
              </button>
            </div>

            {checkingStatus ? (
              <div className="py-12 text-center text-sm text-[#4F5A53]">
                Checking workspace status...
              </div>
            ) : (
              <>
                <div className="mt-6">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1A1F1C]">
                    {mode === 'login'
                      ? 'Sign in to GOSETU'
                      : !hasAdmin && role === 'admin'
                        ? 'Create Organization Account'
                        : 'Create Stakeholder Account'}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#4F5A53]">
                    {mode === 'login'
                      ? 'Enter your email address and password to open your workspace.'
                      : !hasAdmin
                        ? 'Select your role below. Start as Organization Administrator to initialize your workspace.'
                        : 'Select your role and fill in your details to get started.'}
                  </p>
                </div>

                {serverOfflineMessage && (
                  <div
                    role="alert"
                    className="mt-4 flex items-center justify-between gap-3 rounded-md border border-[#F3C6C6] bg-[#FEF5F5] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                  >
                    <span>{serverOfflineMessage}</span>
                    <button
                      type="button"
                      onClick={() => void loadAuthStatus()}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E5A9A9] bg-white px-2.5 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                )}

                {mode === 'register' && !hasAdmin && (
                  <div className="mt-4 flex items-start gap-2 rounded-md border border-[#E2E6E1] bg-[#FAFBF9] px-3.5 py-2.5">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#2D6A4F]"
                      aria-hidden="true"
                    />
                    <p className="text-xs leading-relaxed text-[#4F5A53]">
                      First-time workspace setup: create the primary
                      Organization Administrator first, or register a stakeholder
                      account.
                    </p>
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="mt-6 space-y-4"
                  noValidate
                >
                  {errorMessage && (
                    <div
                      role="alert"
                      className="rounded-md border border-[#F3C6C6] bg-[#FEF5F5] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  {mode === 'register' && (
                    <>
                      {/* Role Dropdown */}
                      <div>
                        <label
                          htmlFor="register-role"
                          className="block text-xs font-semibold text-[#3D4640]"
                        >
                          Account Role
                        </label>
                        <div className="relative mt-1.5">
                          <select
                            id="register-role"
                            value={role}
                            onChange={(e) =>
                              handleRoleChange(e.target.value as UserRole)
                            }
                            className="h-10 w-full appearance-none rounded-md border border-[#D4DBD4] bg-white pl-3 pr-9 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                          >
                            <option value="admin" disabled={hasAdmin}>
                              {hasAdmin
                                ? 'Organization Administrator (Already configured)'
                                : 'Organization Administrator'}
                            </option>
                            <option value="field_officer">Field Officer</option>
                            <option value="veterinarian">Veterinarian</option>
                            <option value="farmer">Farmer</option>
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      {/* Full Name */}
                      <div>
                        <label
                          htmlFor="register-name"
                          className="block text-xs font-semibold text-[#3D4640]"
                        >
                          Full Name
                        </label>
                        <div className="relative mt-1.5">
                          <UserRound
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                            aria-hidden="true"
                          />
                          <input
                            id="register-name"
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                            placeholder="Enter your full name"
                          />
                        </div>
                      </div>

                      {/* Role-Specific Fields */}
                      {role === 'admin' ? (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="register-org"
                              className="block text-xs font-semibold text-[#3D4640]"
                            >
                              Organization Name
                            </label>
                            <div className="relative mt-1.5">
                              <Building2
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                aria-hidden="true"
                              />
                              <input
                                id="register-org"
                                type="text"
                                value={organizationName}
                                onChange={(e) =>
                                  setOrganizationName(e.target.value)
                                }
                                className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                                placeholder="Cooperative name"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="register-region"
                              className="block text-xs font-semibold text-[#3D4640]"
                            >
                              Region / Cluster
                            </label>
                            <div className="relative mt-1.5">
                              <select
                                id="register-region"
                                value={territoryOrUnit}
                                onChange={(e) =>
                                  setTerritoryOrUnit(e.target.value)
                                }
                                className="h-10 w-full appearance-none rounded-md border border-[#D4DBD4] bg-white pl-3 pr-9 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                              >
                                {CLUSTER_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown
                                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                aria-hidden="true"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="register-phone"
                              className="block text-xs font-semibold text-[#3D4640]"
                            >
                              Phone Number
                            </label>
                            <div className="relative mt-1.5">
                              <Phone
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                aria-hidden="true"
                              />
                              <input
                                id="register-phone"
                                type="tel"
                                autoComplete="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                                placeholder="10-digit mobile"
                              />
                            </div>
                          </div>

                          {role === 'veterinarian' ? (
                            <div>
                              <label
                                htmlFor="register-qualification"
                                className="block text-xs font-semibold text-[#3D4640]"
                              >
                                Qualification
                              </label>
                              <div className="relative mt-1.5">
                                <GraduationCap
                                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                  aria-hidden="true"
                                />
                                <select
                                  id="register-qualification"
                                  value={qualification}
                                  onChange={(e) =>
                                    setQualification(e.target.value)
                                  }
                                  className="h-10 w-full appearance-none rounded-md border border-[#D4DBD4] bg-white pl-9 pr-9 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                                >
                                  {QUALIFICATION_OPTIONS.map((q) => (
                                    <option key={q} value={q}>
                                      {q}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                  aria-hidden="true"
                                />
                              </div>
                            </div>
                          ) : role === 'farmer' ? (
                            <div>
                              <label
                                htmlFor="register-village"
                                className="block text-xs font-semibold text-[#3D4640]"
                              >
                                Village / Locality
                              </label>
                              <div className="relative mt-1.5">
                                <MapPin
                                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                  aria-hidden="true"
                                />
                                <input
                                  id="register-village"
                                  type="text"
                                  value={village}
                                  onChange={(e) => setVillage(e.target.value)}
                                  className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                                  placeholder="Enter village name"
                                />
                              </div>
                            </div>
                          ) : (
                            <div>
                              <label
                                htmlFor="register-cluster"
                                className="block text-xs font-semibold text-[#3D4640]"
                              >
                                Assigned Cluster
                              </label>
                              <div className="relative mt-1.5">
                                <select
                                  id="register-cluster"
                                  value={territoryOrUnit}
                                  onChange={(e) =>
                                    setTerritoryOrUnit(e.target.value)
                                  }
                                  className="h-10 w-full appearance-none rounded-md border border-[#D4DBD4] bg-white pl-3 pr-9 text-sm text-[#1A1F1C] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                                >
                                  {CLUSTER_OPTIONS.filter(
                                    (opt) => opt !== 'Headquarters'
                                  ).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                                  aria-hidden="true"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-semibold text-[#3D4640]"
                    >
                      Email Address
                    </label>
                    <div className="relative mt-1.5">
                      <Mail
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-3 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                        placeholder="name@organization.org"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[#3D4640]"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626E66]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'register'
                            ? 'new-password'
                            : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-10 w-full rounded-md border border-[#D4DBD4] bg-white pl-9 pr-10 text-sm text-[#1A1F1C] placeholder:text-[#7E8981] focus:border-[#163C2B] focus:outline-none focus:ring-1 focus:ring-[#163C2B]"
                        placeholder={
                          mode === 'register'
                            ? 'Minimum 8 characters'
                            : 'Enter password'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#626E66] hover:bg-[#F1F3F0] hover:text-[#1A1F1C]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#163C2B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#102D20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#163C2B] disabled:opacity-65"
                  >
                    <span>
                      {isSubmitting
                        ? mode === 'register'
                          ? 'Creating account...'
                          : 'Signing in...'
                        : mode === 'register'
                          ? !hasAdmin && role === 'admin'
                            ? 'Create Organization & Sign In'
                            : 'Create Account'
                          : 'Sign In'}
                    </span>
                    {!isSubmitting && (
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </form>

                <div className="mt-5 border-t border-[#E8ECE7] pt-4 text-center text-xs text-[#4F5A53]">
                  {mode === 'login' ? (
                    <>
                      Need a GOSETU account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#163C2B] hover:underline"
                      >
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-[#163C2B] hover:underline"
                      >
                        Sign in instead
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
