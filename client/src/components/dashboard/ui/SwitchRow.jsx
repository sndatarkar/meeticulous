import { cn } from './cn';

/* A whole-row switch: the row is the tap target (≥56px), the track is drawn
 * inside it. 44×26 track, 20px knob travelling 18px, so it never leaves its track. */
const SwitchRow = ({ checked, onChange, label, detail }) => (
  <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
    className="-mx-2 flex min-h-[56px] w-[calc(100%+1rem)] items-center gap-4 rounded-[12px] px-2 py-2 text-left transition-colors hover:bg-pink-50 active:bg-blush focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
    <span className="min-w-0 flex-1">
      <span className="block text-[13.5px] font-semibold text-ink lg:text-[14px]">{label}</span>
      {detail && <span className="mt-0.5 block text-[12.5px] text-muted lg:text-[13px]">{detail}</span>}
    </span>
    <span aria-hidden="true" className={cn('relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200',
      checked ? 'bg-maroon' : 'bg-neutral-300')}>
      <span className={cn('absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[var(--shadow-sm)] transition-transform duration-200 ease-out motion-reduce:transition-none',
        checked && 'translate-x-[18px]')} />
    </span>
  </button>
);

export default SwitchRow;
