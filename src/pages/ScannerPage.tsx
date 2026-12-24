import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Switch from '@radix-ui/react-switch';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Info,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  ScanLine,
  Sparkles,
  Upload,
  UtensilsCrossed,
  Wand2,
  X,
} from 'lucide-react';
import type { AnalysisResult, FoodItem, MealType } from '@/types';
import { useApp } from '@/context/AppContext';
import {
  SAMPLE_PLATES,
  optionToFoodItem,
  samplePlateItems,
  type FoodOption,
} from '@/lib/foodDatabase';
import { analyzeMeal, rescaleItem } from '@/lib/analyzer';
import { sumItemsNutrition } from '@/lib/nutrition';
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  compressImage,
  isAcceptedImage,
} from '@/lib/images';
import {
  cn,
  combineDateAndTime,
  confidenceLabel,
  confidenceTone,
  defaultMealType,
  formatDateLong,
  formatKcal,
  round,
  round1,
  safeError,
  todayKey,
} from '@/lib/utils';
import { AddFoodDialog } from '@/components/AddFoodDialog';
import { FoodPickerDialog } from '@/components/FoodPickerDialog';
import { FoodGlyph } from '@/components/FoodGlyph';
import { Button } from '@/components/ui/Button';
import { Input, Label, Segmented } from '@/components/ui/Field';
import { ProgressBar } from '@/components/ui/Progress';

type Stage = 'capture' | 'analyzing' | 'review';
type InputMode = 'photo' | 'describe';

const MEAL_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
];

const ANALYZE_STEPS = ['Reading your meal', 'Naming each ingredient', 'Estimating portions', 'Tallying the nutrition'];

const DESCRIPTION_EXAMPLES = [
  'Chicken, rice and broccoli',
  'Berry yogurt bowl with granola',
  'Avocado toast with egg',
  'Tofu stir fry with brown rice',
];

function nowTimeValue() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function ScannerPage() {
  const navigate = useNavigate();
  const { addEntry, addSavedMeal, showToast } = useApp();

  const [stage, setStage] = useState<Stage>('capture');
  const [inputMode, setInputMode] = useState<InputMode>('photo');
  const [description, setDescription] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressStep, setProgressStep] = useState(0);

  const [reviewItems, setReviewItems] = useState<FoodItem[]>([]);
  const [mealName, setMealName] = useState('');
  const [mealType, setMealType] = useState<MealType>(defaultMealType());
  const [mealTime, setMealTime] = useState(nowTimeValue());
  const [analysisMeta, setAnalysisMeta] = useState<Pick<AnalysisResult, 'source' | 'confidence' | 'notes'> | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveAsMeal, setSaveAsMeal] = useState(false);
  const [savedMealName, setSavedMealName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const progressTimerRef = useRef<number | null>(null);

  const clearProgressTimer = () => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  };

  useEffect(() => clearProgressTimer, []);

  // Each stage is a new step, so start it from the top of the page.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stage]);

  const sampleCalories = useMemo(
    () =>
      Object.fromEntries(
        SAMPLE_PLATES.map((p) => [p.id, Math.round(sumItemsNutrition(samplePlateItems(p.id)).calories)]),
      ) as Record<string, number>,
    [],
  );

  const resetAll = () => {
    clearProgressTimer();
    setStage('capture');
    setError(null);
    setPreviewUrl(null);
    setSampleId(null);
    setImageDataUrl(null);
    setDescription('');
    setProgressStep(0);
    setReviewItems([]);
    setMealName('');
    setAnalysisMeta(null);
    setSaveAsMeal(false);
    setSavedMealName('');
    setSaveError(null);
    setSaving(false);
    setPickerOpen(false);
  };

  const startAnalysis = async (opts: {
    imageDataUrl?: string;
    imageName?: string;
    sampleId?: string;
    description?: string;
    preview: string | null;
  }) => {
    clearProgressTimer();
    setError(null);
    setSaveError(null);
    setPreviewUrl(opts.preview);
    setSampleId(opts.sampleId ?? null);
    setImageDataUrl(opts.imageDataUrl ?? null);
    setProgressStep(0);
    setStage('analyzing');
    progressTimerRef.current = window.setInterval(() => {
      setProgressStep((s) => Math.min(ANALYZE_STEPS.length - 1, s + 1));
    }, 620);

    try {
      const [result] = await Promise.all([
        analyzeMeal({
          imageDataUrl: opts.imageDataUrl,
          imageName: opts.imageName,
          sampleId: opts.sampleId,
          description: opts.description,
        }),
        wait(2400),
      ]);
      clearProgressTimer();
      if (!result.items.length) {
        throw new Error('We could not find any food in that entry. Try adding a little more detail.');
      }
      setReviewItems(result.items);
      setMealName(result.meal_name || 'My meal');
      setSavedMealName(result.meal_name || 'My meal');
      setAnalysisMeta({ source: result.source, confidence: result.confidence, notes: result.notes });
      setMealType(defaultMealType());
      setMealTime(nowTimeValue());
      setSaveAsMeal(false);
      setStage('review');
    } catch (e) {
      clearProgressTimer();
      setStage('capture');
      setError(safeError(e, 'We could not analyze that meal. Try again or add it manually.'));
    }
  };

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    if (!isAcceptedImage(file)) {
      setError('Use a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That image is larger than 10 MB. Choose a smaller one.');
      return;
    }
    try {
      const dataUrl = await compressImage(file, { maxDim: 960, quality: 0.78 });
      await startAnalysis({ imageDataUrl: dataUrl, imageName: file.name, preview: dataUrl });
    } catch (e) {
      setError(safeError(e, 'We could not read that image. Try another file.'));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleDropzoneKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      uploadRef.current?.click();
    }
  };

  const handleDescribe = () => {
    if (description.trim().length < 2) {
      setError('Describe your meal with a food or two, then try again.');
      return;
    }
    void startAnalysis({ description: description.trim(), preview: null });
  };

  const reviewTotal = useMemo(() => sumItemsNutrition(reviewItems), [reviewItems]);
  const totalGrams = useMemo(() => reviewItems.reduce((sum, i) => sum + i.grams, 0), [reviewItems]);
  const avgConfidence = useMemo(() => {
    if (reviewItems.length === 0) return 0;
    return reviewItems.reduce((sum, i) => sum + (i.confidence ?? 0.7), 0) / reviewItems.length;
  }, [reviewItems]);

  const updateItemGrams = (id: string, grams: number) => {
    const safe = Math.max(1, Math.min(3000, grams));
    setReviewItems((prev) => prev.map((item) => (item.id === id ? rescaleItem(item, safe) : item)));
  };

  const updateItemName = (id: string, name: string) => {
    setReviewItems((prev) => prev.map((item) => (item.id === id ? { ...item, name } : item)));
  };

  const removeItem = (id: string) => {
    setReviewItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addFoodItem = (option: FoodOption, grams: number) => {
    const item = optionToFoodItem(option, grams, 1);
    setReviewItems((prev) => [...prev, item]);
    setPickerOpen(false);
  };

  const handleSave = async () => {
    setSaveError(null);
    if (reviewItems.length === 0) {
      setSaveError('Add at least one food before saving.');
      return;
    }
    if (!mealName.trim()) {
      setSaveError('Give this meal a name before saving.');
      return;
    }
    if (!mealTime) {
      setSaveError('Choose a time for this meal.');
      return;
    }
    const cleanItems = reviewItems
      .map((i) => ({ ...i, name: i.name.trim() }))
      .filter((i) => i.name.length > 0 && i.grams > 0);
    if (cleanItems.length === 0) {
      setSaveError('Every food needs a name and a portion greater than zero.');
      return;
    }
    if (saveAsMeal && !savedMealName.trim()) {
      setSaveError('Name the reusable meal, or switch off “Save as a reusable meal”.');
      return;
    }

    setSaving(true);
    try {
      const targetDay = todayKey();
      const consumedAt = combineDateAndTime(targetDay, mealTime);
      const nutrients = sumItemsNutrition(cleanItems);
      const isSample = Boolean(sampleId && previewUrl);
      const confidence = round1(avgConfidence || analysisMeta?.confidence || 0.7);
      const created = await addEntry({
        food_name: mealName.trim().slice(0, 120),
        meal_type: mealType,
        image_url: isSample ? previewUrl : null,
        image_data_url: !isSample && imageDataUrl ? imageDataUrl : null,
        serving_size: 1,
        serving_unit: 'meal',
        quantity: 1,
        nutrients,
        source: 'scan',
        confidence,
        ai_estimated: true,
        notes:
          analysisMeta?.source === 'ai'
            ? 'Estimated with AI vision. Review values before relying on them.'
            : 'Estimated with Fare’s built-in food library. Values are a starting point.',
        consumed_at: consumedAt,
        ingredients: cleanItems,
      });

      let savedMealFailed = false;
      if (saveAsMeal) {
        try {
          await addSavedMeal(savedMealName.trim(), cleanItems, analysisMeta?.notes ?? null);
        } catch {
          savedMealFailed = true;
        }
      }

      showToast(
        savedMealFailed
          ? 'Meal saved to your diary. The reusable meal could not be saved.'
          : `Added ${created.food_name} to today’s diary`,
        savedMealFailed ? 'info' : 'success',
      );
      navigate('/app', { replace: true });
    } catch (e) {
      setSaveError(safeError(e, 'We could not save that meal. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden inputs live outside the stage branches so they stay mounted. */}
      <input
        ref={uploadRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="sr-only"
        aria-label="Upload a meal photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          void handleFile(file);
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        capture="environment"
        className="sr-only"
        aria-label="Take a photo of your meal"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          void handleFile(file);
        }}
      />

      {stage === 'capture' && (
        <>
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[13px] font-semibold text-leaf">AI food scanner</p>
              <h1 className="title-xl mt-1.5 text-ink">Scan a meal.</h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
                Snap a photo, upload one, or describe your plate in words. Fare breaks it down into foods, portions, and
                nutrition you can adjust before saving.
              </p>
            </div>
            <Button variant="outline" onClick={() => setManualOpen(true)} className="self-start sm:self-auto">
              <Plus className="size-4" aria-hidden />
              Add manually
            </Button>
          </header>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_344px]">
            <section className="card-surface p-4 sm:p-6">
              <Segmented<InputMode>
                ariaLabel="How to add your meal"
                className="flex w-full sm:w-auto"
                value={inputMode}
                onChange={(value) => {
                  setInputMode(value);
                  setError(null);
                }}
                options={[
                  {
                    value: 'photo',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Camera className="size-4" aria-hidden />
                        Photo
                      </span>
                    ),
                  },
                  {
                    value: 'describe',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Wand2 className="size-4" aria-hidden />
                        Describe it
                      </span>
                    ),
                  },
                ]}
              />

              {error && (
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="flex-1">{error}</span>
                  <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="rounded-full p-0.5 opacity-70 hover:opacity-100">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              )}

              {inputMode === 'photo' ? (
                <div className="mt-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => uploadRef.current?.click()}
                    onKeyDown={handleDropzoneKey}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    className={cn(
                      'group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[26px] border-2 border-dashed px-5 py-9 text-center transition-all duration-200 sm:py-12',
                      dragActive
                        ? 'border-primary bg-primary-soft'
                        : 'border-line bg-[color-mix(in_srgb,var(--surface-2)_55%,var(--surface))] hover:border-[#3e7e5b]/50',
                    )}
                    aria-label="Drop a meal photo here, or click to upload"
                  >
                    <div className="pointer-events-none absolute inset-0 dot-grid opacity-40" aria-hidden />
                    <div className="relative">
                      <div className="relative mx-auto flex size-[72px] items-center justify-center rounded-[26px] bg-primary text-primary-fg shadow-[0_18px_36px_-18px_rgba(23,63,42,0.55)]">
                        <ScanLine className="size-8" strokeWidth={1.8} aria-hidden />
                        <span className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-pear text-[#173f2a]">
                          <Sparkles className="size-3.5" aria-hidden />
                        </span>
                      </div>
                      <h2 className="font-display mt-5 text-[1.35rem] font-bold leading-tight tracking-[-0.03em] text-ink">
                        Drop a meal photo here
                      </h2>
                      <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">
                        A top-down photo in good light works best. Keep the whole plate in frame for a closer portion estimate.
                      </p>
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                        <Button
                          variant="primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            cameraRef.current?.click();
                          }}
                        >
                          <Camera className="size-4" aria-hidden />
                          Take a photo
                        </Button>
                        <Button
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            uploadRef.current?.click();
                          }}
                        >
                          <Upload className="size-4" aria-hidden />
                          Upload image
                        </Button>
                      </div>
                      <p className="mt-3.5 text-[11.5px] text-muted">JPEG, PNG or WEBP · up to 10 MB</p>
                    </div>
                  </div>

                  <div className="mt-7">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">No photo handy? Try a sample plate</h3>
                      <span className="text-xs text-muted">Tap one to see the scanner in action</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {SAMPLE_PLATES.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => void startAnalysis({ sampleId: sample.id, imageName: sample.name, preview: sample.image })}
                          className="group relative overflow-hidden rounded-2xl border border-line bg-surface-2 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
                          aria-label={`Analyze sample plate: ${sample.name}`}
                        >
                          <div className="aspect-[4/3] overflow-hidden">
                            <img
                              src={sample.image}
                              alt={sample.name}
                              className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                            />
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1b11]/85 via-[#0a1b11]/10 to-transparent" aria-hidden />
                          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 p-2.5">
                            <span className="text-[12px] font-semibold leading-tight text-white">{sample.name}</span>
                            <span className="shrink-0 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#173f2a]">
                              {sampleCalories[sample.id]} kcal
                            </span>
                          </div>
                          <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-white/90 text-[#173f2a] opacity-0 shadow-sm transition group-hover:opacity-100">
                            <ArrowRight className="size-3.5" aria-hidden />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <div className="rounded-[26px] border border-line bg-surface-2/50 p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-fg">
                        <Wand2 className="size-[18px]" aria-hidden />
                      </span>
                      <div>
                        <h2 className="font-display text-[1.2rem] font-bold leading-tight tracking-[-0.03em] text-ink">
                          Describe your meal
                        </h2>
                        <p className="text-xs text-muted">Write it like you’d tell a friend — portions help.</p>
                      </div>
                    </div>
                    <Label htmlFor="meal-description" className="mt-5" hint={`${description.length}/500`}>
                      What did you eat?
                    </Label>
                    <textarea
                      id="meal-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value.slice(0, 500))}
                      rows={5}
                      placeholder="e.g. Grilled salmon with quinoa, roasted broccoli, and a squeeze of lemon. About 150 g of salmon and 1 cup of quinoa."
                      className="field-base min-h-[132px] resize-none bg-surface text-[15px] leading-relaxed"
                    />
                    <div className="mt-3">
                      <p className="mb-2 text-xs font-medium text-muted">Or start with an example</p>
                      <div className="flex flex-wrap gap-1.5">
                        {DESCRIPTION_EXAMPLES.map((ex) => (
                          <button
                            key={ex}
                            type="button"
                            onClick={() => setDescription(ex)}
                            className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-[#3e7e5b]/40 hover:text-ink"
                          >
                            {ex}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs leading-relaxed text-muted">
                        Add weights like <span className="font-semibold text-ink">“150 g”</span> or counts like{' '}
                        <span className="font-semibold text-ink">“2 eggs”</span> for a closer estimate.
                      </p>
                      <Button onClick={handleDescribe} className="shrink-0">
                        <Sparkles className="size-4" aria-hidden />
                        Estimate this meal
                      </Button>
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl border border-line bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-muted">
                    Describe mode matches your words against Fare’s food library. You can edit every item and portion on
                    the next screen before saving.
                  </div>
                </div>
              )}
            </section>

            <aside className="space-y-4">
              <div className="card-surface p-5 sm:p-6">
                <p className="text-[11.5px] font-semibold text-leaf">From plate to diary</p>
                <h2 className="title-md mt-1 text-ink">Three quick steps</h2>
                <ol className="mt-5 space-y-5">
                  {[
                    { icon: Camera, title: 'Snap or describe', body: 'Add a photo or type what you ate, including any portions you know.' },
                    { icon: ScanLine, title: 'Check the plate', body: 'Review each food, adjust grams, remove misses, and add anything missing.' },
                    { icon: CheckCircle2, title: 'Save to your diary', body: 'Totals flow into today’s dashboard, goals, and insights right away.' },
                  ].map((step, i) => (
                    <li key={step.title} className="relative flex gap-3.5">
                      {i < 2 && <span className="absolute left-[17px] top-9 h-[calc(100%+4px)] w-px bg-line" aria-hidden />}
                      <span className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-fg">
                        <step.icon className="size-4" aria-hidden />
                      </span>
                      <div className="pt-0.5">
                        <p className="text-sm font-semibold text-ink">{step.title}</p>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{step.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-[28px] bg-primary-soft p-5 sm:p-6">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-full bg-pear text-[#173f2a]">
                    <Sparkles className="size-4" aria-hidden />
                  </span>
                  <h3 className="font-display text-[1.05rem] font-bold tracking-[-0.025em] text-ink">A quick tip</h3>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
                  Shoot from above in good light and keep the whole plate in frame. A spoon or fork beside the plate helps
                  Fare judge scale.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-3xl border border-line bg-surface px-5 py-4">
                <Lock className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                <p className="text-[12.5px] leading-relaxed text-muted">
                  Meal photos are kept in your private account storage and protected by row-level security. Fare never
                  sells your food data.
                </p>
              </div>
            </aside>
          </div>
        </>
      )}

      {stage === 'analyzing' && (
        <div className="mx-auto max-w-2xl">
          <div className="card-surface overflow-hidden">
            <div className="relative aspect-[16/10] overflow-hidden bg-[#0f2a1c]">
              {previewUrl ? (
                <img src={previewUrl} alt="Meal being analyzed" className="size-full object-cover" />
              ) : (
                <div className="hero-glow flex size-full flex-col items-center justify-center px-8 text-center text-white">
                  <UtensilsCrossed className="size-10 text-pear" strokeWidth={1.5} aria-hidden />
                  <p className="font-display mt-4 max-w-md text-xl font-semibold leading-snug tracking-[-0.025em]">
                    “{description}”
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-[#07160e]/35" aria-hidden />
              <span className="absolute left-5 top-5 size-8 rounded-tl-xl border-l-2 border-t-2 border-pear" aria-hidden />
              <span className="absolute right-5 top-5 size-8 rounded-tr-xl border-r-2 border-t-2 border-pear" aria-hidden />
              <span className="absolute bottom-5 left-5 size-8 rounded-bl-xl border-b-2 border-l-2 border-pear" aria-hidden />
              <span className="absolute bottom-5 right-5 size-8 rounded-br-xl border-b-2 border-r-2 border-pear" aria-hidden />
              <span className="scan-line" aria-hidden />
              <div className="absolute left-1/2 top-5 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0c2116]/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                <Sparkles className="size-3.5 text-pear" aria-hidden />
                Analyzing your plate
              </div>
            </div>

            <div className="px-5 py-6 sm:px-8 sm:py-7">
              <div className="flex items-start gap-4">
                <span className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-fg">
                  <ScanLine className="size-5" aria-hidden />
                  <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-ping rounded-full bg-pear" aria-hidden />
                </span>
                <div>
                  <h1 className="font-display text-[1.55rem] font-bold leading-tight tracking-[-0.035em] text-ink">
                    Looking closely at your meal…
                  </h1>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Identifying each food and estimating portions. This takes a few seconds.
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <ProgressBar value={progressStep + 1} max={ANALYZE_STEPS.length} color="#1c4a33" label="Analysis progress" />
                <ul className="mt-5 space-y-2.5" aria-live="polite">
                  {ANALYZE_STEPS.map((label, index) => {
                    const done = index < progressStep;
                    const active = index === progressStep;
                    return (
                      <li
                        key={label}
                        className={cn(
                          'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-colors duration-300',
                          active ? 'bg-primary-soft font-semibold text-ink' : done ? 'text-ink' : 'text-faint',
                        )}
                      >
                        <span
                          className={cn(
                            'flex size-6 shrink-0 items-center justify-center rounded-full border transition',
                            done
                              ? 'border-primary bg-primary text-primary-fg'
                              : active
                                ? 'border-primary bg-primary text-primary-fg'
                                : 'border-line',
                          )}
                        >
                          {done ? (
                            <Check className="size-3.5" strokeWidth={3} aria-hidden />
                          ) : active ? (
                            <span className="size-2 animate-pulse rounded-full bg-current" aria-hidden />
                          ) : (
                            <span className="text-[10px] font-semibold">{index + 1}</span>
                          )}
                        </span>
                        {label}
                        {active && <span className="ml-auto text-[11px] font-medium text-muted">working…</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'review' && analysisMeta && (
        <>
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[13px] font-semibold text-leaf">Almost there</p>
              <h1 className="title-xl mt-1.5 text-ink">Check your plate.</h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
                Fare’s estimate is a starting point, not an exact measurement. Adjust portions, rename foods, remove
                anything wrong, and add what’s missing.
              </p>
            </div>
            <Button variant="outline" onClick={resetAll} disabled={saving} className="self-start sm:self-auto">
              <RotateCcw className="size-4" aria-hidden />
              Start over
            </Button>
          </header>

          <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
            {/* Left summary column */}
            <div className="space-y-4 lg:sticky lg:top-6">
              <div className="card-surface overflow-hidden">
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                  {previewUrl ? (
                    <img src={previewUrl} alt={mealName || 'Analyzed meal'} className="size-full object-cover" />
                  ) : (
                    <div className="hero-glow flex size-full flex-col items-center justify-center px-7 text-center text-white">
                      <UtensilsCrossed className="size-8 text-pear" strokeWidth={1.5} aria-hidden />
                      <p className="font-display mt-3 text-lg font-semibold leading-snug tracking-[-0.02em]">“{description}”</p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08190f]/55 via-transparent to-black/10" aria-hidden />
                  <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-[#0c2116]/75 px-3 py-1.5 text-[11.5px] font-semibold text-white backdrop-blur-md">
                    <Sparkles className="size-3.5 text-pear" aria-hidden />
                    {analysisMeta.source === 'ai' ? 'AI vision estimate' : 'Built-in estimate'}
                  </span>
                </div>
              </div>

              <div className="card-surface p-5">
                <h2 className="text-sm font-semibold text-ink">Meal details</h2>
                <div className="mt-3">
                  <Label>Meal</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {MEAL_OPTIONS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setMealType(m.value)}
                        aria-pressed={mealType === m.value}
                        className={cn(
                          'rounded-xl border px-2 py-2 text-[13px] font-semibold transition',
                          mealType === m.value
                            ? 'border-primary bg-primary text-primary-fg'
                            : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink',
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <Label htmlFor="review-time" hint="Logging to Today">
                    Time
                  </Label>
                  <Input
                    id="review-time"
                    type="time"
                    value={mealTime}
                    onChange={(e) => setMealTime(e.target.value)}
                    className="tnum max-w-[190px]"
                  />
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-muted">Recognition confidence</span>
                    <span className="tnum text-xs font-bold text-ink">{Math.round(avgConfidence * 100)}%</span>
                  </div>
                  <ProgressBar
                    value={avgConfidence * 100}
                    max={100}
                    color={confidenceTone(avgConfidence) === 'high' ? '#3e7e5b' : confidenceTone(avgConfidence) === 'medium' ? '#dfae45' : '#d9825b'}
                    className="mt-2"
                    label="Recognition confidence"
                  />
                  <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                    {confidenceTone(avgConfidence) === 'high'
                      ? 'Most items look clear. Still give the portions a quick look.'
                      : confidenceTone(avgConfidence) === 'medium'
                        ? 'Some portions are likely estimates. Check the grams and nutrition.'
                        : 'Fare is less certain about this plate. Check each item and portion before saving.'}
                  </p>
                </div>
              </div>

              {analysisMeta.notes && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3.5">
                  <Info className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
                  <p className="text-[12.5px] leading-relaxed text-muted">{analysisMeta.notes}</p>
                </div>
              )}
            </div>

            {/* Editable items column */}
            <div className="card-surface p-5 sm:p-6">
              <div>
                <Label htmlFor="review-meal-name">Meal name</Label>
                <Input
                  id="review-meal-name"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  maxLength={120}
                  placeholder="Name this meal"
                  className="font-display text-[1.05rem] font-semibold"
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Foods on your plate <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">{reviewItems.length}</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {reviewItems.length > 0
                      ? `${Math.round(totalGrams)} g total · adjust portions to recalculate`
                      : 'Add a food to get started'}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)} disabled={saving}>
                  <Plus className="size-4" aria-hidden />
                  Add missing food
                </Button>
              </div>

              {reviewItems.length === 0 ? (
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface-2/40 px-5 py-9 text-center">
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-surface">
                    <ImagePlus className="size-6 text-leaf" aria-hidden />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-ink">Your plate is empty</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                    Add foods from the library or start over with a new photo or description.
                  </p>
                  <Button size="sm" className="mt-4" onClick={() => setPickerOpen(true)}>
                    <Plus className="size-4" aria-hidden />
                    Add a food
                  </Button>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {reviewItems.map((item) => {
                    const tone = confidenceTone(item.confidence);
                    return (
                      <li key={item.id} className="rounded-2xl border border-line bg-surface p-3.5 transition hover:border-[#3e7e5b]/30 sm:p-4">
                        <div className="flex items-start gap-3">
                          <FoodGlyph name={item.name} className="size-11 rounded-2xl" iconClassName="size-5" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <input
                                value={item.name}
                                onChange={(e) => updateItemName(item.id, e.target.value)}
                                aria-label="Food name"
                                maxLength={90}
                                className="-mx-1.5 w-full rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-[14.5px] font-semibold text-ink transition hover:border-line focus:border-[var(--focus)] focus:outline-none"
                              />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                                  tone === 'high'
                                    ? 'bg-[#3e7e5b]/12 text-[#2f6b4f]'
                                    : tone === 'medium'
                                      ? 'bg-[#dfae45]/18 text-[#7c5b17]'
                                      : 'bg-[var(--danger-soft)] text-[var(--danger-ink)]',
                                )}
                              >
                                {item.confidence != null ? `${Math.round(item.confidence * 100)}% · ` : ''}
                                {confidenceLabel(item.confidence)}
                              </span>
                              {item.is_estimated && (
                                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-muted">Rough estimate</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="-mr-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
                            aria-label={`Remove ${item.name}`}
                          >
                            <X className="size-4" aria-hidden />
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[11.5px] font-medium text-muted">Portion</span>
                            <div className="flex items-center rounded-xl border border-line bg-surface">
                              <button
                                type="button"
                                onClick={() => updateItemGrams(item.id, Math.max(5, item.grams - 10))}
                                className="flex size-8 items-center justify-center rounded-l-xl text-muted transition hover:bg-surface-2 hover:text-ink"
                                aria-label={`Decrease ${item.name} portion by 10 grams`}
                              >
                                <Minus className="size-3.5" aria-hidden />
                              </button>
                              <PortionInput
                                grams={item.grams}
                                label={`${item.name} portion in grams`}
                                onCommit={(grams) => updateItemGrams(item.id, grams)}
                              />
                              <button
                                type="button"
                                onClick={() => updateItemGrams(item.id, Math.min(3000, item.grams + 10))}
                                className="flex size-8 items-center justify-center rounded-r-xl text-muted transition hover:bg-surface-2 hover:text-ink"
                                aria-label={`Increase ${item.name} portion by 10 grams`}
                              >
                                <Plus className="size-3.5" aria-hidden />
                              </button>
                            </div>
                          </div>
                          <div className="ml-auto text-right">
                            <p className="tnum font-display text-[17px] font-bold leading-none text-ink">
                              {Math.round(item.nutrition.calories)}
                              <span className="ml-1 font-sans text-[11px] font-medium text-muted">kcal</span>
                            </p>
                            <p className="tnum mt-1.5 text-[11px] text-muted">
                              P {round(item.nutrition.protein)} · C {round(item.nutrition.carbohydrates)} · F {round(item.nutrition.fat)}
                            </p>
                          </div>
                        </div>

                        {tone === 'low' && (
                          <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-[var(--danger-soft)] px-2.5 py-2 text-[11.5px] font-medium leading-snug text-[var(--danger-ink)]">
                            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            Fare isn’t sure about this one. Check the food and portion before saving.
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {reviewItems.length > 0 && (
                <>
                  <div className="mt-5 rounded-[24px] bg-surface-2 p-4 sm:p-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-muted">Estimated total</p>
                        <p className="tnum font-display mt-1 text-[2.5rem] font-extrabold leading-none tracking-[-0.05em] text-ink">
                          {formatKcal(reviewTotal.calories)}
                          <span className="ml-1.5 font-sans text-[13px] font-medium text-muted">kcal</span>
                        </p>
                      </div>
                      <div className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-medium text-muted">
                        {Math.round(totalGrams)} g · {reviewItems.length} {reviewItems.length === 1 ? 'food' : 'foods'}
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2.5 min-[1380px]:grid-cols-4">
                      <TotalTile label="Protein" value={`${round(reviewTotal.protein)} g`} color="#3e7e5b" />
                      <TotalTile label="Carbs" value={`${round(reviewTotal.carbohydrates)} g`} color="#dfae45" />
                      <TotalTile label="Fat" value={`${round(reviewTotal.fat)} g`} color="#d9825b" />
                      <TotalTile label="Fiber" value={`${round(reviewTotal.fiber)} g`} color="#6f9c67" />
                    </div>
                    <p className="mt-3 text-[11.5px] text-muted">
                      Sugar {round(reviewTotal.sugar)} g · Sodium {Math.round(reviewTotal.sodium)} mg · Saturated fat{' '}
                      {round(reviewTotal.saturated_fat)} g
                    </p>
                  </div>

                  <div className="mt-5 flex items-start justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5">
                    <div>
                      <Label htmlFor="save-as-meal" className="mb-0 cursor-pointer">
                        Save as a reusable meal
                      </Label>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">Add this plate to Saved meals for one-tap logging later.</p>
                    </div>
                    <Switch.Root
                      id="save-as-meal"
                      checked={saveAsMeal}
                      onCheckedChange={(checked) => {
                        setSaveAsMeal(checked);
                        if (checked && !savedMealName.trim()) setSavedMealName(mealName || 'My meal');
                      }}
                      className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line transition-colors data-[state=checked]:bg-primary"
                      aria-label="Save as a reusable meal"
                    >
                      <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 data-[state=checked]:translate-x-[22px]" />
                    </Switch.Root>
                  </div>
                  {saveAsMeal && (
                    <div className="mt-3">
                      <Label htmlFor="saved-meal-name">Saved meal name</Label>
                      <Input
                        id="saved-meal-name"
                        value={savedMealName}
                        onChange={(e) => setSavedMealName(e.target.value)}
                        maxLength={100}
                        placeholder="e.g. My weekday salmon bowl"
                      />
                    </div>
                  )}
                </>
              )}

              {saveError && (
                <div className="mt-4 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  {saveError}
                </div>
              )}

              <div className="mt-5">
                <Button size="lg" className="w-full" onClick={handleSave} loading={saving} disabled={reviewItems.length === 0}>
                  {!saving && <Check className="size-4.5" aria-hidden />}
                  Save to today’s diary
                </Button>
                <p className="mt-2.5 text-center text-[11.5px] leading-relaxed text-muted">
                  Nutrition values are estimates and may vary by recipe, brand, and portion. Logging to{' '}
                  {formatDateLong(todayKey())}. You can edit or remove this meal later.
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      <FoodPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onPick={addFoodItem}
        title="Add missing food"
        description="Pick a food and adjust its portion on the review screen."
      />
      <AddFoodDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        onAdded={() => {
          navigate('/app');
        }}
      />
    </div>
  );
}

function PortionInput({
  grams,
  onCommit,
  label,
}: {
  grams: number;
  onCommit: (grams: number) => void;
  label: string;
}) {
  const [text, setText] = useState(String(Math.round(grams)));

  useEffect(() => {
    setText(String(Math.round(grams)));
  }, [grams]);

  return (
    <div className="relative w-[78px]">
      <input
        type="text"
        inputMode="numeric"
        value={text}
        aria-label={label}
        onChange={(e) => {
          const value = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
          setText(value);
          const num = Number(value);
          if (Number.isFinite(num) && num > 0) onCommit(num);
        }}
        onBlur={() => {
          const num = Number(text);
          if (!Number.isFinite(num) || num <= 0) setText(String(Math.round(grams)));
        }}
        className="h-8 w-full border-x border-line bg-transparent pl-2 pr-6 text-center text-[13px] font-semibold text-ink focus:outline-none focus-visible:bg-surface-2"
      />
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-muted">g</span>
    </div>
  );
}

function TotalTile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl bg-surface px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        {label}
      </p>
      <p className="tnum font-display mt-1 whitespace-nowrap text-[1.15rem] font-bold leading-none text-ink">{value}</p>
    </div>
  );
}
