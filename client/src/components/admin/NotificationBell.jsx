// client/src/components/admin/NotificationBell.jsx
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Ic from './Ic';
import { IC } from './adminNav';
import { adminOpsSummary } from '../../services/api';
import { SkeletonRows } from './ui/Skeleton';

const SEV = { danger: 'adm-badge-danger', warning: 'adm-badge-warn', ok: 'adm-badge-neutral' };

const NotificationBell = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState('idle'); // idle | loading | error
  const ref = useRef(null);

  const load = async () => {
    setState('loading');
    try {
      const { data } = await adminOpsSummary();
      setItems(data?.attention || []);
      setTotal(data?.totalAttention || 0);
      setState('idle');
    } catch { setState('error'); }
  };

  // Load on mount, then poll while the tab is visible so the "needs attention"
  // bell actually refreshes (it has no realtime channel of its own).
  useEffect(() => {
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const poll = setInterval(tick, 60000);
    return () => clearInterval(poll);
  }, []);
  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const shown = items.filter(i => i.count > 0);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} aria-label="Notifications"
        className="relative grid h-10 w-10 place-items-center rounded-lg adm-t3 adm-hoverable transition-colors">
        <Ic d={IC.bell} size={16} />
        {total > 0 && <span data-testid="bell-dot" className="absolute top-[10px] right-[10px] w-[7px] h-[7px] rounded-full bg-[var(--adm-accent)] ring-2 ring-[var(--adm-card)]" />}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 adm-card rounded-md shadow-xl w-72 z-50 overflow-hidden">
          <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5 border-b adm-border">
            <p className="text-[12px] font-bold adm-t3">Needs attention</p>
            {total > 0 && <span className="text-[12px] font-semibold text-[var(--adm-accent)]">{total}</span>}
          </div>
          {state === 'loading' && <SkeletonRows />}
          {state === 'error' && <p className="px-3 py-5 text-center text-[12px] text-[var(--adm-danger)]">Couldn't load</p>}
          {state === 'idle' && shown.length === 0 && <p className="px-3 py-6 text-center text-[12px] adm-t3">Nothing needs attention</p>}
          {state === 'idle' && shown.map(i => (
            <Link key={i.key} to={i.to} onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 adm-hoverable transition-colors">
              <span className={`min-w-6 h-6 px-1 rounded-sm flex items-center justify-center text-[12px] font-bold flex-shrink-0 ${SEV[i.severity] || SEV.ok}`}>{i.count}</span>
              <span className="flex-1 text-[13px] adm-t2 truncate">{i.label}</span>
              <Ic d={IC.chevR} size={12} className="adm-t3" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
