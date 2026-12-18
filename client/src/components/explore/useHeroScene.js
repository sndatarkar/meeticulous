// Which scene the Explore start page shows: the next one every few seconds, or the one that
// fits the words in the search box. It waits while the guest points at the headline, is
// searching, or has scrolled past, and stays on the first with reduced motion.
import { useEffect, useState } from 'react';
import { SCENES, sceneFor } from './threadScenes';

export const EVERY_MS = 5000;

const waiting = () => document.hidden || window.scrollY > window.innerHeight
  || document.querySelector('h1:hover') || document.activeElement?.closest?.('[role=search], [role=dialog]');

export default function useHeroScene(draft) {
  const [at, setAt] = useState(0);
  const typed = sceneFor(draft);
  const free = !typed;
  useEffect(() => {
    if (!free || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => { if (!waiting()) setAt(current => (current + 1) % SCENES.length); }, EVERY_MS);
    return () => clearInterval(timer);
  }, [free]);
  // `art` is what is drawn; `words` what the headline says.
  return { art: typed || SCENES[at], words: typed?.line ? typed : SCENES[at] };
}
