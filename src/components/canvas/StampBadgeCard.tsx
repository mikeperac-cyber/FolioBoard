import React from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  Flame,
  Heart,
  HelpCircle,
  Lightbulb,
  Rocket,
  Star,
  Zap,
} from 'lucide-react';
import type { StampElement, StampKind } from '../../types/whiteboard';
import { getStampDefinition } from '../../services/embedAndCodeEngine';

interface StampBadgeCardProps {
  element: StampElement;
}

function renderStampIcon(kind: StampKind) {
  const cls = 'w-4 h-4 shrink-0';
  switch (kind) {
    case 'approved':
      return <CheckCircle2 className={cls} />;
    case 'priority-p0':
      return <Zap className={cls} />;
    case 'question':
      return <HelpCircle className={cls} />;
    case 'idea':
      return <Lightbulb className={cls} />;
    case 'ship-it':
      return <Rocket className={cls} />;
    case 'blocked':
      return <AlertOctagon className={cls} />;
    case 'perfect-100':
      return <Award className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'fire':
      return <Flame className={cls} />;
    case 'heart':
      return <Heart className={cls} />;
  }
}

export const StampBadgeCard: React.FC<StampBadgeCardProps> = ({ element }) => {
  const def = getStampDefinition(element.stampKind);
  const isCustomColor =
    Boolean(element.color) &&
    element.color.toLowerCase() !== def.border.toLowerCase();
  const bg = isCustomColor ? `${element.color}18` : def.bg;
  const fg = isCustomColor ? element.color : def.fg;
  const borderColor = isCustomColor ? element.color : def.border;

  return (
    <div
      className="w-full h-full flex items-center justify-center gap-1.5 px-3 shadow-md select-none"
      style={{
        backgroundColor: bg,
        color: fg,
        border: `2.5px ${element.borderStyle || 'solid'} ${borderColor}`,
        borderRadius: element.cornerRadius ?? 999,
      }}
    >
      {renderStampIcon(element.stampKind)}
      <span className="text-xs font-extrabold tracking-wide uppercase truncate">
        {element.label || def.label}
      </span>
    </div>
  );
};
