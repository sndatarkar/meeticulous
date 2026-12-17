import { ArrowRight } from 'lucide-react';

// The button of an Explore card: an arrow that opens into what happens next when the card
// is hovered or focused. Touch screens have no hover, so there it is always open. It is
// part of the card's link, not a control of its own. The card needs the class `group`.
export default function CardAction({ children, disabled }) {
  return (
    <span aria-disabled={disabled || undefined}
      className="inline-flex h-[var(--space-9)] shrink-0 items-center rounded-full bg-[var(--action-primary)] px-[var(--space-4)] text-[length:var(--text-body-s)] font-semibold text-[var(--fg-on-brand)] transition-colors group-hover:bg-[var(--action-primary-hover)]">
      <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-[var(--dur-base)] ease-[var(--ease-out)] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr] [@media(hover:none)]:grid-cols-[1fr]">
        <span className="min-w-0 overflow-hidden whitespace-nowrap">
          <span className="pr-[var(--space-3)]">{children}</span>
        </span>
      </span>
      <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
    </span>
  );
}
