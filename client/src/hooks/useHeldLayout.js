import { useRef } from 'react';

/**
 * A sheet that is one component on a phone and another on desktop loses everything
 * typed in it when the window crosses the breakpoint. So the layout is picked when it
 * opens and held until it closes.
 */
export default function useHeldLayout(isDesktop, open) {
  const held = useRef(isDesktop);
  if (!open) held.current = isDesktop;
  return held.current;
}
