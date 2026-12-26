import { Pause, Play } from 'lucide-react';

/* Pause / play for content that moves by itself (WCAG 2.2.2). `what` names it. */
export default function MotionToggle({ paused, onToggle, what }) {
  const Icon = paused ? Play : Pause;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`${paused ? 'Play' : 'Pause'} ${what}`}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/15 bg-white text-[color:var(--ca-ink)] transition-colors hover:bg-[color:var(--ca-grey)]"
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  );
}
