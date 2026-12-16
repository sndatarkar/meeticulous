import { useEffect, useState } from 'react';

// True once the page's search bar has scrolled up to the top bar, which is when
// the compact version takes over. Phones stack the filters into a tall block, so
// there it waits until the whole block has gone.
export default function useDocked(anchorRef, mobile) {
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const update = () => {
      const row = document.querySelector('[data-navbar-main-row]');
      const anchor = anchorRef.current;
      if (!row || !anchor) return;
      const rect = anchor.getBoundingClientRect();
      setDocked((mobile ? rect.bottom : rect.top) <= row.getBoundingClientRect().bottom);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [anchorRef, mobile]);
  return docked;
}
