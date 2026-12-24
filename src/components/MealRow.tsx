import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { FoodEntry } from '@/types';
import { FoodGlyph } from './FoodGlyph';
import { cn, formatTime, round } from '@/lib/utils';

export function entryPortionLabel(entry: FoodEntry): string {
  if (entry.ingredients && entry.ingredients.length > 1) {
    const grams = entry.ingredients.reduce((sum, item) => sum + Number(item.grams || 0), 0);
    return `${Math.round(grams)} g · ${entry.ingredients.length} items`;
  }
  if (entry.ingredients && entry.ingredients.length === 1) {
    return `${round(entry.ingredients[0].grams)} g`;
  }
  if (entry.serving_unit === 'g') {
    return `${round(entry.quantity)} g`;
  }
  const qty = round(entry.quantity, 2);
  return `${qty} ${entry.serving_unit || 'serving'}${qty === 1 ? '' : 's'}`;
}

export function entryImage(entry: FoodEntry): string | null {
  return entry.image_display_url || entry.image_url || null;
}

export function MealRow({
  entry,
  onClick,
  className,
}: {
  entry: FoodEntry;
  onClick: () => void;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = entryImage(entry);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showPhoto = Boolean(src) && !imgFailed;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex w-full items-center gap-3.5 rounded-2xl p-2 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 sm:gap-4 sm:p-2.5',
        className,
      )}
      aria-label={`Open ${entry.food_name}, ${Math.round(entry.calories)} calories`}
    >
      {showPhoto ? (
        <img
          src={src as string}
          alt=""
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="size-14 shrink-0 rounded-2xl object-cover sm:size-16"
        />
      ) : (
        <FoodGlyph name={entry.food_name} mealType={entry.meal_type} className="size-14 rounded-2xl sm:size-16" iconClassName="size-6" />
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-semibold leading-snug text-ink">{entry.food_name}</p>
        <p className="mt-0.5 truncate text-xs text-muted">
          {formatTime(entry.consumed_at)} · {entryPortionLabel(entry)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-medium text-muted">
          <span>
            <span className="mr-1 inline-block size-1.5 rounded-full bg-[#3e7e5b] align-middle" aria-hidden />
            P {round(entry.protein)}g
          </span>
          <span>
            <span className="mr-1 inline-block size-1.5 rounded-full bg-[#dfae45] align-middle" aria-hidden />
            C {round(entry.carbohydrates)}g
          </span>
          <span>
            <span className="mr-1 inline-block size-1.5 rounded-full bg-[#d9825b] align-middle" aria-hidden />
            F {round(entry.fat)}g
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <div className="text-right">
          <p className="tnum font-display text-[17px] font-bold leading-none text-ink sm:text-lg">{Math.round(entry.calories)}</p>
          <p className="mt-1 text-[10.5px] font-medium text-muted">kcal</p>
        </div>
        <ChevronRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
      </div>
    </button>
  );
}
