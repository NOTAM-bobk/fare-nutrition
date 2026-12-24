import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  History,
  Info,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import type {
  ActivityLevel,
  BiologicalSex,
  PrimaryGoal,
  Profile,
  Units,
} from '@/types';
import { useApp } from '@/context/AppContext';
import { exportCSV, exportJSON, exportReportPDF } from '@/lib/export';
import {
  IN_TO_CM,
  LB_TO_KG,
  cn,
  formatWater,
  round,
  round1,
  safeError,
} from '@/lib/utils';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/Button';
import { Field, Input, Label, Select } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';

type ConfirmAction = 'photos' | 'history' | 'account';

const SEX_OPTIONS: { value: BiologicalSex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Another / intersex' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting — little exercise' },
  { value: 'lightly_active', label: 'Lightly active — 1–2 days a week' },
  { value: 'moderately_active', label: 'Moderately active — 3–4 days a week' },
  { value: 'very_active', label: 'Very active — 5–6 days a week' },
  { value: 'extremely_active', label: 'Extremely active — daily or physical job' },
];

const GOAL_OPTIONS: { value: PrimaryGoal; label: string }[] = [
  { value: 'healthy_eating', label: 'Eat more balanced meals' },
  { value: 'maintain_weight', label: 'Maintain my weight' },
  { value: 'consistency', label: 'Build a consistent routine' },
  { value: 'athletic_performance', label: 'Support athletic performance' },
  { value: 'build_muscle', label: 'Build muscle' },
  { value: 'energy_recovery', label: 'Steady energy & recovery' },
];

const PREF_OPTIONS: { value: string; label: string }[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'gluten_free', label: 'Gluten-free' },
  { value: 'dairy_free', label: 'Dairy-free' },
];

const ALLERGY_OPTIONS: { value: string; label: string }[] = [
  { value: 'peanuts', label: 'Peanuts' },
  { value: 'tree_nuts', label: 'Tree nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'soy', label: 'Soy' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'wheat', label: 'Wheat' },
  { value: 'fish', label: 'Fish' },
  { value: 'sesame', label: 'Sesame' },
];

interface ProfileForm {
  name: string;
  age: string;
  sex: BiologicalSex | '';
  activity: ActivityLevel | '';
  goal: PrimaryGoal | '';
  units: Units;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weight: string;
}

type ProfileErrorKey = 'name' | 'age' | 'height' | 'weight';
type ProfileErrors = Partial<Record<ProfileErrorKey, string>>;

function cmToFeetInches(cm: number): { ft: string; inch: string } {
  const totalIn = cm / IN_TO_CM;
  let ft = Math.floor(totalIn / 12);
  let inches = Math.round(totalIn - ft * 12);
  if (inches >= 12) {
    ft += 1;
    inches = 0;
  }
  return { ft: String(ft), inch: String(inches) };
}

function profileToForm(profile: Profile | null): ProfileForm {
  const units: Units = profile?.units ?? 'imperial';
  const base = {
    name: profile?.name ?? '',
    age: profile?.age != null ? String(profile.age) : '',
    sex: profile?.biological_sex ?? ('' as const),
    activity: profile?.activity_level ?? ('' as const),
    goal: profile?.primary_goal ?? ('' as const),
    units,
  };
  if (units === 'metric') {
    return {
      ...base,
      heightCm: profile?.height_cm != null ? String(round(profile.height_cm, 1)) : '',
      heightFt: '',
      heightIn: '',
      weight: profile?.weight_kg != null ? String(round(profile.weight_kg, 1)) : '',
    };
  }
  const ht = profile?.height_cm != null ? cmToFeetInches(profile.height_cm) : { ft: '', inch: '' };
  return {
    ...base,
    heightCm: '',
    heightFt: ht.ft,
    heightIn: ht.inch,
    weight: profile?.weight_kg != null ? String(Math.round(profile.weight_kg / LB_TO_KG)) : '',
  };
}

function convertProfileUnits(form: ProfileForm, next: Units): ProfileForm {
  if (form.units === next) return form;
  const num = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  if (next === 'imperial') {
    const cm = num(form.heightCm);
    const kg = num(form.weight);
    const ht = cm != null ? cmToFeetInches(cm) : { ft: '', inch: '' };
    return {
      ...form,
      units: 'imperial',
      heightCm: '',
      heightFt: ht.ft,
      heightIn: ht.inch,
      weight: kg != null ? String(Math.round(kg / LB_TO_KG)) : '',
    };
  }
  const ft = num(form.heightFt);
  const inch = Number(form.heightIn) || 0;
  const totalIn = ft != null ? ft * 12 + inch : null;
  const lb = num(form.weight);
  return {
    ...form,
    units: 'metric',
    heightCm: totalIn != null && totalIn > 0 ? String(round(totalIn * IN_TO_CM, 1)) : '',
    heightFt: '',
    heightIn: '',
    weight: lb != null ? String(round(lb * LB_TO_KG, 1)) : '',
  };
}

function validateProfile(form: ProfileForm): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Enter your name so Fare knows what to call you.';
  else if (name.length > 80) errors.name = 'Keep your name under 80 characters.';

  if (form.age.trim() !== '') {
    const age = Number(form.age);
    if (!Number.isFinite(age) || age < 13 || age > 120) errors.age = 'Enter an age between 13 and 120.';
  }

  if (form.units === 'metric') {
    if (form.heightCm.trim() !== '') {
      const cm = Number(form.heightCm.replace(',', '.'));
      if (!Number.isFinite(cm) || cm < 100 || cm > 250) errors.height = 'Use a height between 100 and 250 cm.';
    }
    if (form.weight.trim() !== '') {
      const kg = Number(form.weight.replace(',', '.'));
      if (!Number.isFinite(kg) || kg < 30 || kg > 300) errors.weight = 'Use a weight between 30 and 300 kg.';
    }
  } else {
    if (form.heightFt.trim() !== '' || form.heightIn.trim() !== '') {
      const ft = Number(form.heightFt || 0);
      const inch = Number(form.heightIn || 0);
      const totalIn = ft * 12 + inch;
      if (!Number.isFinite(totalIn) || totalIn < 39 || totalIn > 98 || inch < 0 || inch > 11) {
        errors.height = 'Use a height between 3′3″ and 8′2″.';
      }
    }
    if (form.weight.trim() !== '') {
      const lb = Number(form.weight.replace(',', '.'));
      if (!Number.isFinite(lb) || lb < 66 || lb > 660) errors.weight = 'Use a weight between 66 and 660 lb.';
    }
  }
  return errors;
}

function buildProfilePatch(form: ProfileForm) {
  const age = form.age.trim() === '' ? null : Math.round(Number(form.age));
  let height_cm: number | null = null;
  if (form.units === 'metric') {
    if (form.heightCm.trim() !== '') height_cm = round1(Number(form.heightCm.replace(',', '.')));
  } else if (form.heightFt.trim() !== '' || form.heightIn.trim() !== '') {
    const totalIn = Number(form.heightFt || 0) * 12 + Number(form.heightIn || 0);
    if (totalIn > 0) height_cm = round1(totalIn * IN_TO_CM);
  }
  let weight_kg: number | null = null;
  if (form.weight.trim() !== '') {
    const w = Number(form.weight.replace(',', '.'));
    weight_kg = form.units === 'metric' ? round1(w) : round1(w * LB_TO_KG);
  }
  return {
    name: form.name.trim().slice(0, 80),
    age,
    biological_sex: form.sex === '' ? null : form.sex,
    activity_level: form.activity === '' ? null : form.activity,
    primary_goal: form.goal === '' ? null : form.goal,
    units: form.units,
    height_cm,
    weight_kg,
  } satisfies Partial<Profile>;
}

function profilePrefsSnapshot(profile: Profile | null) {
  return JSON.stringify({
    prefs: [...(profile?.dietary_preferences ?? [])].sort(),
    allergies: [...(profile?.allergies ?? [])].sort(),
    otherDiet: profile?.other_dietary ?? '',
    otherAllergies: profile?.other_allergies ?? '',
    timezone: profile?.timezone ?? '',
  });
}

const FALLBACK_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function listTimeZones(current: string): string[] {
  let zones: string[] = [];
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    zones = intl.supportedValuesOf?.('timeZone') ?? [];
  } catch {
    zones = [];
  }
  const base = zones.length > 0 ? zones : FALLBACK_TIMEZONES;
  return Array.from(new Set([current, ...(base.includes('UTC') ? base : ['UTC', ...base])].filter(Boolean)));
}

export function SettingsPage() {
  const {
    mode,
    user,
    profile,
    goals,
    entries,
    water,
    theme,
    toggleTheme,
    updateProfile,
    deleteFoodHistory,
    deleteMealPhotos,
    deleteAccount,
    signOut,
    requestPasswordReset,
    showToast,
  } = useApp();

  const units: Units = profile?.units ?? 'imperial';

  // ---- Profile form ----
  const [profileForm, setProfileForm] = useState<ProfileForm>(() => profileToForm(profile));
  const [profileBaseline, setProfileBaseline] = useState(() => JSON.stringify(profileToForm(profile)));
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({});
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const updateProfileField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setProfileForm((prev) => ({ ...prev, [key]: value }));
    setProfileError(null);
    if (errorsKeyFor(key) && profileErrors[errorsKeyFor(key) as ProfileErrorKey]) {
      const errorKey = errorsKeyFor(key) as ProfileErrorKey;
      setProfileErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
  };

  const profileDirty = JSON.stringify(profileForm) !== profileBaseline;

  const handleUnitChange = (next: Units) => {
    if (next === profileForm.units) return;
    setProfileForm((prev) => convertProfileUnits(prev, next));
    setProfileErrors((prev) => {
      const nextErrors = { ...prev };
      delete nextErrors.height;
      delete nextErrors.weight;
      return nextErrors;
    });
  };

  const resetProfileForm = () => {
    const fresh = profileToForm(profile);
    setProfileForm(fresh);
    setProfileBaseline(JSON.stringify(fresh));
    setProfileErrors({});
    setProfileError(null);
  };

  const handleProfileSave = async () => {
    setProfileError(null);
    const errors = validateProfile(profileForm);
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) {
      setProfileError('Check the highlighted fields before saving.');
      return;
    }
    const submitted = profileForm;
    setSavingProfile(true);
    try {
      await updateProfile(buildProfilePatch(profileForm));
      setProfileBaseline(JSON.stringify(submitted));
      showToast('Profile updated');
    } catch (e) {
      setProfileError(safeError(e, 'We could not save your profile. Please try again.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const profileIsMinor = profileForm.age.trim() !== '' && Number(profileForm.age) < 18;

  // ---- Preferences form ----
  const savedPrefs = useMemo(() => profilePrefsSnapshot(profile), [profile]);
  const [prefs, setPrefs] = useState<string[]>(() => [...(profile?.dietary_preferences ?? [])]);
  const [allergies, setAllergies] = useState<string[]>(() => [...(profile?.allergies ?? [])]);
  const [otherDiet, setOtherDiet] = useState(profile?.other_dietary ?? '');
  const [otherAllergies, setOtherAllergies] = useState(profile?.other_allergies ?? '');
  const [timezone, setTimezone] = useState(
    profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  );
  const timezoneOptions = useMemo(() => listTimeZones(timezone), [timezone]);
  const [prefsBaseline, setPrefsBaseline] = useState(() => profilePrefsSnapshot(profile));
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);

  const currentPrefsSnapshot = JSON.stringify({
    prefs: [...prefs].sort(),
    allergies: [...allergies].sort(),
    otherDiet,
    otherAllergies,
    timezone,
  });
  const prefsDirty = currentPrefsSnapshot !== prefsBaseline;

  const toggleValue = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
    setPrefsError(null);
  };

  const resetPrefs = () => {
    setPrefs([...(profile?.dietary_preferences ?? [])]);
    setAllergies([...(profile?.allergies ?? [])]);
    setOtherDiet(profile?.other_dietary ?? '');
    setOtherAllergies(profile?.other_allergies ?? '');
    setTimezone(profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    setPrefsBaseline(savedPrefs);
    setPrefsError(null);
  };

  const handlePrefsSave = async () => {
    setPrefsError(null);
    setSavingPrefs(true);
    try {
      await updateProfile({
        dietary_preferences: prefs,
        allergies,
        other_dietary: otherDiet.trim().slice(0, 200),
        other_allergies: otherAllergies.trim().slice(0, 200),
        timezone,
      });
      setPrefsBaseline(currentPrefsSnapshot);
      showToast('Food preferences updated');
    } catch (e) {
      setPrefsError(safeError(e, 'We could not save your preferences. Please try again.'));
    } finally {
      setSavingPrefs(false);
    }
  };

  // ---- Appearance (instant) ----
  const themeOptions: { value: 'light' | 'dark'; label: string; description: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', description: 'Warm paper, forest green, and soft lime.', icon: Sun },
    { value: 'dark', label: 'Dark', description: 'Deep forest with gentle, low-glare contrast.', icon: Moon },
  ];

  // ---- Exports ----
  const handleExport = (kind: 'json' | 'csv' | 'pdf') => {
    try {
      const bundle = { profile, goals, entries, water };
      if (kind === 'json') {
        exportJSON(bundle);
        showToast('JSON export downloaded');
      } else if (kind === 'csv') {
        exportCSV(entries);
        showToast('CSV export downloaded');
      } else {
        exportReportPDF(bundle);
        showToast('Report opened — use your browser’s print dialog to save it as a PDF.', 'info');
      }
    } catch (e) {
      showToast(safeError(e, 'We could not create that export. Please try again.'), 'error');
    }
  };

  // ---- Confirm actions ----
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [deleteText, setDeleteText] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const closeConfirm = () => {
    if (confirmBusy) return;
    setConfirmAction(null);
    setDeleteText('');
    setConfirmError(null);
  };

  const openConfirm = (action: ConfirmAction) => {
    setConfirmError(null);
    setDeleteText('');
    setConfirmAction(action);
  };

  const runConfirm = async () => {
    if (!confirmAction) return;
    setConfirmError(null);
    setConfirmBusy(true);
    try {
      if (confirmAction === 'photos') {
        const count = await deleteMealPhotos();
        showToast(
          count > 0
            ? `Removed ${count} meal ${count === 1 ? 'photo' : 'photos'}`
            : 'No stored meal photos to remove',
          count > 0 ? 'success' : 'info',
        );
      } else if (confirmAction === 'history') {
        await deleteFoodHistory();
        showToast('Food and water history deleted');
      } else if (confirmAction === 'account') {
        if (mode === 'cloud' && deleteText.trim().toUpperCase() !== 'DELETE') {
          setConfirmError('Type DELETE to confirm account deletion.');
          setConfirmBusy(false);
          return;
        }
        await deleteAccount();
        showToast(mode === 'demo' ? 'Demo session ended' : 'Your account has been deleted');
      }
      setConfirmAction(null);
      setDeleteText('');
    } catch (e) {
      setConfirmError(safeError(e, 'That action could not be completed. Please try again.'));
    } finally {
      setConfirmBusy(false);
    }
  };

  // ---- Account actions ----
  const [signingOut, setSigningOut] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch (e) {
      showToast(safeError(e, 'We could not sign you out. Please try again.'), 'error');
      setSigningOut(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    setResetting(true);
    try {
      const res = await requestPasswordReset(user.email);
      if (res.error) showToast(res.error, 'error');
      else showToast(`Password reset email sent to ${user.email}`, 'success');
    } catch (e) {
      showToast(safeError(e, 'We could not send a reset email. Please try again.'), 'error');
    } finally {
      setResetting(false);
    }
  };

  const confirmCopy: Record<ConfirmAction, { title: string; description: string; cta: string }> = {
    photos: {
      title: 'Remove meal photos?',
      description:
        'This deletes the photos attached to your logged meals but keeps every food entry, calorie, and note. It cannot be undone.',
      cta: 'Remove photos',
    },
    history: {
      title: 'Delete all food & water history?',
      description:
        'Every logged meal, ingredient, and water entry will be removed. Your profile, goals, saved foods, saved meals, and chat stay. This cannot be undone.',
      cta: 'Delete history',
    },
    account: {
      title: 'Delete your account?',
      description:
        mode === 'demo'
          ? 'This ends the demo session and erases its meals, goals, saved items, and chat from this browser. This cannot be undone.'
          : 'This permanently removes your profile, diary, goals, saved foods, saved meals, chat history, and meal photos. This cannot be undone.',
      cta: mode === 'demo' ? 'Delete demo data' : 'Delete my account',
    },
  };

  const activeConfirm = confirmAction ? confirmCopy[confirmAction] : null;
  const accountDeleteBlocked = confirmAction === 'account' && mode === 'cloud' && deleteText.trim().toUpperCase() !== 'DELETE';

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[13px] font-semibold text-leaf">Settings</p>
        <h1 className="title-xl mt-1.5 text-ink">Make Fare yours.</h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
          Update your profile, food preferences, appearance, and data. Everything here belongs to you.
        </p>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {/* Profile */}
          <section className="card-surface p-5 sm:p-6" aria-labelledby="settings-profile-title">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                <User className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 id="settings-profile-title" className="title-md text-ink">
                  Profile &amp; body details
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  These details help Fare estimate gentle starting targets. They are never shown to anyone else.
                </p>
              </div>
            </div>

            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void handleProfileSave();
              }}
              noValidate
            >
              {profileError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {profileError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="settings-name" error={profileErrors.name}>
                  <Input
                    id="settings-name"
                    value={profileForm.name}
                    onChange={(e) => updateProfileField('name', e.target.value)}
                    maxLength={80}
                    autoComplete="name"
                    invalid={Boolean(profileErrors.name)}
                    placeholder="Your name"
                  />
                </Field>
                <Field label="Email" htmlFor="settings-email" hint="Used to sign in">
                  <Input id="settings-email" value={user?.email ?? ''} disabled readOnly />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Age"
                  htmlFor="settings-age"
                  hint="Optional"
                  error={profileErrors.age}
                >
                  <Input
                    id="settings-age"
                    type="text"
                    inputMode="numeric"
                    value={profileForm.age}
                    onChange={(e) => updateProfileField('age', e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                    placeholder="e.g. 32"
                    invalid={Boolean(profileErrors.age)}
                    className="tnum"
                  />
                </Field>
                <Field label="Sex used for estimates" htmlFor="settings-sex" hint="Optional">
                  <Select
                    id="settings-sex"
                    value={profileForm.sex}
                    onChange={(e) => updateProfileField('sex', e.target.value as BiologicalSex | '')}
                  >
                    <option value="">Not specified</option>
                    {SEX_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {profileIsMinor && (
                <div className="flex items-start gap-2.5 rounded-2xl bg-primary-soft px-4 py-3 text-[12.5px] leading-relaxed text-muted">
                  <Info className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                  <span>
                    Because you’re under 18, calorie targets stay off. Fare will use balanced macro and hydration starting
                    points instead.
                  </span>
                </div>
              )}

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">Height &amp; weight</span>
                  <div className="inline-flex rounded-xl bg-surface-2 p-1" role="group" aria-label="Measurement units">
                    {(['imperial', 'metric'] as Units[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => handleUnitChange(u)}
                        aria-pressed={profileForm.units === u}
                        className={cn(
                          'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                          profileForm.units === u ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
                        )}
                      >
                        {u === 'imperial' ? 'Imperial' : 'Metric'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {profileForm.units === 'metric' ? (
                    <Field label="Height" htmlFor="settings-height-cm" hint="Optional" error={profileErrors.height}>
                      <div className="relative">
                        <Input
                          id="settings-height-cm"
                          type="text"
                          inputMode="decimal"
                          value={profileForm.heightCm}
                          onChange={(e) =>
                            updateProfileField('heightCm', e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))
                          }
                          placeholder="e.g. 172"
                          invalid={Boolean(profileErrors.height)}
                          className="tnum pr-11"
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">cm</span>
                      </div>
                    </Field>
                  ) : (
                    <Field label="Height" htmlFor="settings-height-ft" hint="Optional" error={profileErrors.height}>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="relative">
                          <Input
                            id="settings-height-ft"
                            type="text"
                            inputMode="numeric"
                            value={profileForm.heightFt}
                            onChange={(e) => updateProfileField('heightFt', e.target.value.replace(/[^\d]/g, '').slice(0, 1))}
                            placeholder="5"
                            aria-label="Height feet"
                            invalid={Boolean(profileErrors.height)}
                            className="tnum pr-7"
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">ft</span>
                        </div>
                        <div className="relative">
                          <Input
                            id="settings-height-in"
                            type="text"
                            inputMode="numeric"
                            value={profileForm.heightIn}
                            onChange={(e) => updateProfileField('heightIn', e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                            placeholder="8"
                            aria-label="Height inches"
                            invalid={Boolean(profileErrors.height)}
                            className="tnum pr-8"
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">in</span>
                        </div>
                      </div>
                    </Field>
                  )}

                  <Field
                    label="Weight"
                    htmlFor="settings-weight"
                    hint="Optional"
                    error={profileErrors.weight}
                  >
                    <div className="relative">
                      <Input
                        id="settings-weight"
                        type="text"
                        inputMode="decimal"
                        value={profileForm.weight}
                        onChange={(e) =>
                          updateProfileField(
                            'weight',
                            e.target.value.replace(/[^\d.,]/g, '').replace(/([.,].*)[.,]/g, '$1').slice(0, 6),
                          )
                        }
                        placeholder={profileForm.units === 'metric' ? 'e.g. 70' : 'e.g. 154'}
                        invalid={Boolean(profileErrors.weight)}
                        className="tnum pr-10"
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">
                        {profileForm.units === 'metric' ? 'kg' : 'lb'}
                      </span>
                    </div>
                  </Field>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Activity level" htmlFor="settings-activity" hint="Optional">
                  <Select
                    id="settings-activity"
                    value={profileForm.activity}
                    onChange={(e) => updateProfileField('activity', e.target.value as ActivityLevel | '')}
                  >
                    <option value="">Not specified</option>
                    {ACTIVITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Primary goal" htmlFor="settings-goal" hint="Optional">
                  <Select
                    id="settings-goal"
                    value={profileForm.goal}
                    onChange={(e) => updateProfileField('goal', e.target.value as PrimaryGoal | '')}
                  >
                    <option value="">Not specified</option>
                    {GOAL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
                <Info className="mt-0.5 size-3.5 shrink-0 text-leaf" aria-hidden />
                <span>
                  Changed your body details or goal? Recalculate your suggested daily targets in{' '}
                  <Link to="/app/goals" className="font-semibold text-leaf underline decoration-leaf/30 underline-offset-2 hover:decoration-leaf">
                    Goals
                  </Link>
                  .
                </span>
              </p>

              <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted">{profileDirty ? 'You have unsaved profile changes.' : 'Profile is up to date.'}</p>
                <div className="flex items-center gap-2.5">
                  <Button variant="outline" onClick={resetProfileForm} disabled={!profileDirty || savingProfile}>
                    Discard
                  </Button>
                  <Button type="submit" loading={savingProfile} disabled={!profileDirty}>
                    Save profile
                  </Button>
                </div>
              </div>
            </form>
          </section>

          {/* Dietary preferences */}
          <section className="card-surface p-5 sm:p-6" aria-labelledby="settings-prefs-title">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                <Target className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 id="settings-prefs-title" className="title-md text-ink">
                  Food preferences &amp; allergies
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  Fare highlights foods that fit your preferences and flags library foods that contain your allergens.
                </p>
              </div>
            </div>

            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void handlePrefsSave();
              }}
            >
              {prefsError && (
                <div className="rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  {prefsError}
                </div>
              )}

              <div>
                <Label>Dietary preferences</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Dietary preferences">
                  {PREF_OPTIONS.map((option) => {
                    const active = prefs.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleValue(prefs, option.value, setPrefs)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition',
                          active
                            ? 'border-primary bg-primary text-primary-fg'
                            : 'border-line bg-surface text-muted hover:border-[#3e7e5b]/40 hover:bg-surface-2 hover:text-ink',
                        )}
                      >
                        {active && <Check className="size-3.5" strokeWidth={2.6} aria-hidden />}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label>Allergies &amp; intolerances</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Allergies and intolerances">
                  {ALLERGY_OPTIONS.map((option) => {
                    const active = allergies.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleValue(allergies, option.value, setAllergies)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition',
                          active
                            ? 'border-[#b4653c] bg-[#fdf0e6] text-[#8a4a2b]'
                            : 'border-line bg-surface text-muted hover:border-[#3e7e5b]/40 hover:bg-surface-2 hover:text-ink',
                        )}
                      >
                        {active && <Check className="size-3.5" strokeWidth={2.6} aria-hidden />}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                  Allergen flags cover Fare’s built-in food library and are a helpful guide, not a guarantee. Always check
                  packaging and ask when eating out.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Other dietary notes" htmlFor="settings-other-diet" hint="Optional">
                  <Input
                    id="settings-other-diet"
                    value={otherDiet}
                    onChange={(e) => {
                      setOtherDiet(e.target.value);
                      setPrefsError(null);
                    }}
                    maxLength={200}
                    placeholder="e.g. low FODMAP, halal, no pork"
                  />
                </Field>
                <Field label="Other allergies" htmlFor="settings-other-allergies" hint="Optional">
                  <Input
                    id="settings-other-allergies"
                    value={otherAllergies}
                    onChange={(e) => {
                      setOtherAllergies(e.target.value);
                      setPrefsError(null);
                    }}
                    maxLength={200}
                    placeholder="e.g. kiwi, mustard"
                  />
                </Field>
              </div>

              <Field label="Time zone" htmlFor="settings-timezone" hint="Saved with your profile">
                <Select
                  id="settings-timezone"
                  value={timezone}
                  onChange={(e) => {
                    setTimezone(e.target.value);
                    setPrefsError(null);
                  }}
                >
                  {timezoneOptions.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted">{prefsDirty ? 'You have unsaved preference changes.' : 'Preferences are up to date.'}</p>
                <div className="flex items-center gap-2.5">
                  <Button variant="outline" onClick={resetPrefs} disabled={!prefsDirty || savingPrefs}>
                    Discard
                  </Button>
                  <Button type="submit" loading={savingPrefs} disabled={!prefsDirty}>
                    Save preferences
                  </Button>
                </div>
              </div>
            </form>
          </section>

          {/* Appearance */}
          <section className="card-surface p-5 sm:p-6" aria-labelledby="settings-appearance-title">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                <Palette className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 id="settings-appearance-title" className="title-md text-ink">
                  Appearance
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  Choose how Fare looks. Your choice is saved on this device.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2" role="group" aria-label="Color theme">
              {themeOptions.map((option) => {
                const active = theme === option.value;
                const isLight = option.value === 'light';
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (!active) toggleTheme();
                    }}
                    className={cn(
                      'group rounded-2xl border p-3.5 text-left transition focus-visible:ring-2 focus-visible:ring-[var(--focus)]',
                      active ? 'border-primary bg-primary-soft/60 shadow-card' : 'border-line bg-surface hover:bg-surface-2/60',
                    )}
                  >
                    <div
                      className={cn(
                        'relative mb-3 h-[84px] overflow-hidden rounded-xl border',
                        isLight ? 'border-[#e2dfd4] bg-[#f7f4ec]' : 'border-[#254434] bg-[#0f2318]',
                      )}
                      aria-hidden
                    >
                      <div className={cn('absolute inset-y-0 left-0 w-8 p-1.5', isLight ? 'bg-[#173f2a]' : 'bg-[#0a1a11]')}>
                        <div className="mx-auto mt-1 size-3 rounded-full bg-[#d6f28b]" />
                        <div className="mx-auto mt-3 h-1 w-4 rounded-full bg-white/25" />
                        <div className="mx-auto mt-1.5 h-1 w-4 rounded-full bg-[#d6f28b]/80" />
                        <div className="mx-auto mt-1.5 h-1 w-4 rounded-full bg-white/15" />
                      </div>
                      <div className="absolute inset-y-0 left-8 right-0 p-2.5">
                        <div className={cn('h-1.5 w-14 rounded-full', isLight ? 'bg-[#c8c5b8]' : 'bg-white/25')} />
                        <div className={cn('mt-2 h-8 w-[62%] rounded-lg', isLight ? 'bg-white shadow-sm' : 'bg-[#1b3a2a]')} />
                        <div className="mt-2 flex gap-1.5">
                          <div className={cn('h-1.5 flex-1 rounded-full', isLight ? 'bg-[#dfe8db]' : 'bg-[#2c5640]')} />
                          <div className={cn('h-1.5 w-5 rounded-full', isLight ? 'bg-[#d6f28b]' : 'bg-[#d6f28b]/70')} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <option.icon className="size-4 text-leaf" aria-hidden />
                        {option.label}
                      </span>
                      {active && (
                        <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-fg">
                          <Check className="size-3" strokeWidth={3} aria-hidden />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Export */}
          <section className="card-surface p-5 sm:p-6" aria-labelledby="settings-export-title">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                <Download className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 id="settings-export-title" className="title-md text-ink">
                  Export your data
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  Take a copy of your diary whenever you like. Exports are created in your browser and are never uploaded.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <ExportButton
                icon={FileJson}
                title="JSON"
                description="Everything: profile, goals, meals, and water."
                meta={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
                onClick={() => handleExport('json')}
              />
              <ExportButton
                icon={FileSpreadsheet}
                title="CSV"
                description="A spreadsheet of every logged meal and nutrient."
                meta={`${entries.length} ${entries.length === 1 ? 'row' : 'rows'}`}
                onClick={() => handleExport('csv')}
              />
              <ExportButton
                icon={FileText}
                title="PDF report"
                description="A printable summary with goals and recent days."
                meta="Opens print dialog"
                onClick={() => handleExport('pdf')}
              />
            </div>
          </section>

          {/* Privacy & data */}
          <section className="card-surface p-5 sm:p-6" aria-labelledby="settings-privacy-title">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-leaf">
                <ShieldCheck className="size-[18px]" aria-hidden />
              </span>
              <div>
                <h2 id="settings-privacy-title" className="title-md text-ink">
                  Privacy &amp; data
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  {mode === 'demo'
                    ? 'You are exploring the demo. Everything lives in this browser’s local storage and never leaves this device.'
                    : 'Your diary is stored in your private account and protected with row-level security. Only you can read it.'}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <DataActionRow
                icon={Camera}
                title="Remove meal photos"
                description="Deletes photos attached to logged meals. Foods, calories, and notes stay."
                actionLabel="Remove photos"
                onClick={() => openConfirm('photos')}
              />
              <DataActionRow
                icon={History}
                title="Delete food & water history"
                description="Clears every logged meal and water entry. Profile, goals, saved items, and chat stay."
                actionLabel="Delete history"
                onClick={() => openConfirm('history')}
              />
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--danger)]/25 bg-[var(--danger-soft)]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface text-[var(--danger-ink)]">
                    <Trash2 className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">
                      {mode === 'demo' ? 'Delete demo data' : 'Delete account'}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {mode === 'demo'
                        ? 'Ends the demo and erases its data from this browser.'
                        : 'Permanently removes your account and all of its data.'}
                    </p>
                  </div>
                </div>
                <Button variant="danger-soft" size="sm" onClick={() => openConfirm('account')} className="shrink-0 self-start sm:self-auto">
                  {mode === 'demo' ? 'Delete demo data' : 'Delete account'}
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 xl:sticky xl:top-6">
          <section className="card-surface overflow-hidden">
            <div className="hero-glow px-5 py-6 text-white sm:px-6">
              <Avatar name={profile?.name} src={profile?.avatar_url} size="lg" className="ring-2 ring-white/25" />
              <h2 className="font-display mt-3 text-[1.35rem] font-bold leading-tight tracking-[-0.03em]">
                {profile?.name || 'Fare member'}
              </h2>
              <p className="mt-0.5 truncate text-[12.5px] text-white/75">{user?.email}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-pear backdrop-blur-sm">
                {mode === 'demo' ? <SparkleDot /> : <ShieldCheck className="size-3" aria-hidden />}
                {mode === 'demo' ? 'Demo explorer' : 'Cloud account'}
              </span>
            </div>
            <div className="space-y-2 px-5 py-5 sm:px-6">
              <Link
                to="/app/goals"
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 text-[13px] font-semibold text-ink transition hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <Target className="size-4 text-leaf" aria-hidden />
                  Daily goals
                </span>
                <span className="flex items-center gap-1 text-xs font-medium text-muted">
                  {formatWater(goals?.water_target_ml ?? 2400, units, { compact: true })} water
                  <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>

              {mode === 'cloud' && user?.email && (
                <Button variant="outline" className="w-full" onClick={() => void handlePasswordReset()} loading={resetting}>
                  {!resetting && <KeyRound className="size-4" aria-hidden />}
                  Send password reset email
                </Button>
              )}
              <Button variant="outline" className="w-full" onClick={() => void handleSignOut()} loading={signingOut}>
                {!signingOut && <LogOut className="size-4" aria-hidden />}
                {mode === 'demo' ? 'Exit demo' : 'Sign out'}
              </Button>
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-3xl border border-line bg-surface px-4 py-4">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
            <p className="text-[11.5px] leading-relaxed text-muted">
              Fare is a general wellness tool and does not provide medical advice, diagnosis, or treatment. Nutrition
              estimates are approximate.
            </p>
          </div>
        </aside>
      </div>

      {/* Confirmation sheet */}
      <Sheet
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) closeConfirm();
        }}
        side="center"
        className="sm:max-w-[460px]"
        title={activeConfirm?.title ?? ''}
        description={activeConfirm?.description}
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={closeConfirm} disabled={confirmBusy}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void runConfirm()}
              loading={confirmBusy}
              disabled={accountDeleteBlocked}
            >
              {activeConfirm?.cta}
            </Button>
          </div>
        }
      >
        {confirmAction === 'account' && mode === 'cloud' && (
          <div>
            <Label htmlFor="delete-account-confirm" hint="Case-sensitive">
              Type DELETE to confirm
            </Label>
            <Input
              id="delete-account-confirm"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              aria-describedby="delete-account-help"
            />
            <p id="delete-account-help" className="mt-2 text-xs leading-relaxed text-muted">
              This action cannot be undone. Your account, diary, and saved items will be permanently removed.
            </p>
          </div>
        )}
        {confirmAction === 'photos' && (
          <div className="rounded-2xl bg-surface-2/70 px-4 py-3 text-[13px] leading-relaxed text-muted">
            {mode === 'demo'
              ? 'Uploaded photos in the demo are stored in this browser and will be removed. Sample plate images are part of the app and stay available.'
              : 'Photos stored for your scanned and uploaded meals will be deleted from private storage. Your diary entries stay, and new photos can be added later.'}
          </div>
        )}
        {confirmAction === 'history' && (
          <div className="rounded-2xl bg-surface-2/70 px-4 py-3 text-[13px] leading-relaxed text-muted">
            You currently have <span className="font-semibold text-ink">{entries.length}</span>{' '}
            {entries.length === 1 ? 'food entry' : 'food entries'} and{' '}
            <span className="font-semibold text-ink">{water.length}</span>{' '}
            {water.length === 1 ? 'water entry' : 'water entries'}.
          </div>
        )}
        {confirmError && (
          <div className="mt-3 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
            {confirmError}
          </div>
        )}
      </Sheet>
    </div>
  );
}

function errorsKeyFor(key: keyof ProfileForm): ProfileErrorKey | null {
  if (key === 'name') return 'name';
  if (key === 'age') return 'age';
  if (key === 'heightCm' || key === 'heightFt' || key === 'heightIn') return 'height';
  if (key === 'weight') return 'weight';
  return null;
}

function SparkleDot() {
  return <span className="size-1.5 rounded-full bg-pear" aria-hidden />;
}

function ExportButton({
  icon: Icon,
  title,
  description,
  meta,
  onClick,
}: {
  icon: typeof FileJson;
  title: string;
  description: string;
  meta: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-start rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-[#3e7e5b]/40 hover:shadow-card focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary-soft text-leaf transition group-hover:bg-primary group-hover:text-primary-fg">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="mt-3 text-sm font-semibold text-ink">{title}</span>
      <span className="mt-1 flex-1 text-xs leading-relaxed text-muted">{description}</span>
      <span className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-leaf">
        <Download className="size-3.5" aria-hidden />
        {meta}
      </span>
    </button>
  );
}

function DataActionRow({
  icon: Icon,
  title,
  description,
  actionLabel,
  onClick,
}: {
  icon: typeof Camera;
  title: string;
  description: string;
  actionLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-leaf">
          <Icon className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-[13.5px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={onClick} className="shrink-0 self-start sm:self-auto">
        {actionLabel}
      </Button>
    </div>
  );
}
