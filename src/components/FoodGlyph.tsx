import {
  Apple,
  Carrot,
  Coffee,
  Cookie,
  Drumstick,
  Egg,
  Fish,
  Milk,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'leaf' | 'gold' | 'clay' | 'sky' | 'berry' | 'sand';

const toneClass: Record<Tone, string> = {
  leaf: 'glyph-leaf',
  gold: 'glyph-gold',
  clay: 'glyph-clay',
  sky: 'glyph-sky',
  berry: 'glyph-berry',
  sand: 'glyph-sand',
};

export function glyphForFood(name: string, mealType?: string): { Icon: LucideIcon; tone: Tone } {
  const n = name.toLowerCase();
  if (/pizza/.test(n)) return { Icon: Pizza, tone: 'clay' };
  if (/burger|steak|beef|meat/.test(n)) return { Icon: UtensilsCrossed, tone: 'clay' };
  if (/salmon|fish|tuna|sushi|roll|shrimp/.test(n)) return { Icon: Fish, tone: 'sky' };
  if (/egg|toast|yogurt|parfait|bowl/.test(n)) return { Icon: Egg, tone: 'gold' };
  if (/chicken|turkey|drumstick/.test(n)) return { Icon: Drumstick, tone: 'clay' };
  if (/salad|greens|spinach|broccoli|vegetable|tofu|stir/.test(n)) return { Icon: Salad, tone: 'leaf' };
  if (/soup|lentil|dal|curry|chili/.test(n)) return { Icon: Soup, tone: 'gold' };
  if (/sandwich|wrap/.test(n)) return { Icon: Sandwich, tone: 'gold' };
  if (/oat|granola|rice|quinoa|pasta|bread|grain|carb|wheat/.test(n)) return { Icon: Wheat, tone: 'sand' };
  if (/apple|berry|banana|orange|fruit|avocado/.test(n)) return { Icon: Apple, tone: 'berry' };
  if (/carrot|sweet potato/.test(n)) return { Icon: Carrot, tone: 'clay' };
  if (/latte|coffee|smoothie|milk|drink|water/.test(n)) return { Icon: Coffee, tone: 'sky' };
  if (/chocolate|cookie|cake|dessert|treat/.test(n)) return { Icon: Cookie, tone: 'berry' };
  if (/cheese|dairy/.test(n)) return { Icon: Milk, tone: 'gold' };
  if (mealType === 'breakfast') return { Icon: Coffee, tone: 'gold' };
  if (mealType === 'snack') return { Icon: Cookie, tone: 'berry' };
  return { Icon: UtensilsCrossed, tone: 'leaf' };
}

export function FoodGlyph({
  name,
  mealType,
  className,
  iconClassName,
}: {
  name: string;
  mealType?: string;
  className?: string;
  iconClassName?: string;
}) {
  const { Icon, tone } = glyphForFood(name, mealType);
  return (
    <div
      className={cn('glyph flex shrink-0 items-center justify-center rounded-2xl', className ?? 'size-14', toneClass[tone])}
      aria-hidden
    >
      <Icon className={cn('size-6', iconClassName)} strokeWidth={1.8} />
    </div>
  );
}
