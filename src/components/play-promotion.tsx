import { Button } from "@/components/ui/button";
import { playContent } from "@/content/play";
import { promotionRoles, type PromotionRole } from "@/game/moves";

const copy = playContent.game;

type PromotionPickerProps = {
  readonly onPick: (role: PromotionRole) => void;
  readonly onCancel: () => void;
};

export function PromotionPicker({ onPick, onCancel }: PromotionPickerProps) {
  return (
    <div role="group" aria-label={copy.promotionLabel} className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">{copy.promotionLabel}</span>
      {promotionRoles.map((role) => (
        <Button key={role} variant="outline" onClick={() => onPick(role)}>
          {copy.promotionRoles[role]}
        </Button>
      ))}
      <Button variant="ghost" onClick={onCancel}>
        {copy.promotionCancel}
      </Button>
    </div>
  );
}
