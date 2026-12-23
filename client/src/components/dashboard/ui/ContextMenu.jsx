import { useState, cloneElement } from 'react';
import KeptSheet from './KeptSheet';
import { useLongPress } from './useLongPress';
import { cn } from './cn';

// Long-press (or click, with openOnClick) a trigger to open an action list:
// a bottom sheet on a phone, a small centred dialog on desktop. Replaces per-card button grids for secondary row actions.
export function ContextMenu({ items = [], trigger, title, openOnClick = false }) {
  const [open, setOpen] = useState(false);
  const longPress = useLongPress(() => setOpen(true));
  const handlers = {
    ...longPress,
    ...(openOnClick ? { onClick: () => setOpen(true) } : {}),
  };
  return (
    <>
      {cloneElement(trigger, handlers)}
      <KeptSheet open={open} onClose={() => setOpen(false)} title={title} width="sm:max-w-[360px]">
        <div className="flex flex-col pb-2">
          {items.map((it, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setOpen(false); it.onSelect?.(); }}
              className={cn(
                'flex items-center gap-3 rounded-[12px] px-3 py-3 text-left text-sm font-medium transition-colors hover:bg-pink-50',
                it.danger ? 'text-maroon' : 'text-neutral-800',
              )}
            >
              {it.icon && <it.icon className="h-5 w-5" />}
              {it.label}
            </button>
          ))}
        </div>
      </KeptSheet>
    </>
  );
}

export default ContextMenu;
