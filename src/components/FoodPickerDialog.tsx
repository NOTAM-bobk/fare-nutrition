import { Sheet } from './ui/Sheet';
import { FoodBrowser } from './FoodBrowser';
import type { FoodOption } from '@/lib/foodDatabase';

export function FoodPickerDialog({
  open,
  onOpenChange,
  onPick,
  title = 'Add a food',
  description = 'Search the food library or your saved foods.',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (option: FoodOption, grams: number) => void;
  title?: string;
  description?: string;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      side="center"
      className="sm:max-w-[620px]"
      bodyClassName="px-0 py-0"
    >
      <FoodBrowser
        onPick={(option, grams) => {
          onPick(option, grams);
          onOpenChange(false);
        }}
      />
    </Sheet>
  );
}
