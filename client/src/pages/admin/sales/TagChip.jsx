import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { chipClass } from './salesTagColors';

// A coloured tag pill. Pass onRemove to show a remove cross (lead detail).
// Sized to match the admin <Badge> (the "Won" stage pill): 11px / 2px×8px pad /
// line-height 1.4, borderless — so tag pills and stage pills line up in the table.
export default function TagChip({ name, color, onRemove, className = '' }) {
  return (
    <span className={`whitespace-nowrap inline-flex items-center gap-1 text-[12px] leading-[1.4] px-2 py-0.5 rounded-full ${chipClass(color)} ${className}`}>
      {name}
      {onRemove && (
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="!min-h-[28px] px-1 opacity-60 hover:opacity-100 adm-focus"><Ic d={IC.x} size={12} /></button>
      )}
    </span>
  );
}
