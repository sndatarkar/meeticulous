// Bolt Stats — 8 headline KPI cards over the last 30 days + a "which .md doc
// answers the most" bar chart (edges = assistant answers → the docs they cited).
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminBotAnalytics, adminBotGraph } from '../../../services/api';
import { StatCard, Skeleton } from '../../../components/admin/ui';

// server/services/bot/answerRouter.js
const ROUTE_LABEL = {
  limit: 'Stopped: limit', spam: 'Stopped: spam or off-topic', person: 'Sent to a person', personal: 'Account question, pointed on',
  lookup: 'Account question, looked up', greeting: 'Saved greeting', button: 'Saved answer: button', words: 'Saved answer: same words',
  typo: 'Saved answer: typo fixed', ask: 'Asked which one, with buttons', close: 'Saved answer: close match', ai: 'AI',
};

export default function StatsPage() {
  const [stats, setStats] = useState(null);
  const [topDocs, setTopDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [a, g] = await Promise.all([adminBotAnalytics(), adminBotGraph()]);
        setStats(a.data); setTopDocs(g.data.topDocs || []);
      } catch { toast.error('Could not load stats'); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading || !stats) {
    return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>;
  }

  const p = stats.pct;
  const routes = Object.entries(stats.routes || {}).sort((x, y) => y[1].replies - x[1].replies);
  const cards = [
    { label: 'Total Answers', value: stats.answered,          sub: 'last 30 days',           icon: 'chat',   iconColor: 'bg-maroon' },
    { label: 'Solved without AI', value: `${p.deflected}%`,   sub: 'greetings + FAQs + reused', icon: 'zap',  iconColor: 'green' },
    { label: 'Used AI', value: `${p.ai}%`,                    sub: 'the goal: shrink this',  icon: 'star',   iconColor: 'bg-maroon' },
    { label: 'Reused Answers', value: `${p.cache}%`,          sub: `${stats.cacheSize} saved`, icon: 'refresh', iconColor: 'bg-maroon' },
    { label: 'Via FAQs', value: `${p.faq}%`,                  sub: `${stats.liveFaqs} live FAQs`, icon: 'help', iconColor: 'green' },
    { label: 'Sent to Human', value: `${p.escalation}%`,      sub: `${stats.openGaps} open`, icon: 'alert',  iconColor: 'amber' },
    { label: 'Greetings', value: `${p.smalltalk}%`,           sub: 'hi, thanks, etc.',       icon: 'msgSq',  iconColor: 'neutral' },
    { label: 'Open Gaps', value: stats.openGaps,              sub: 'awaiting an answer',     icon: 'clock',  iconColor: 'bg-maroon' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => <StatCard key={c.label} {...c} />)}
      </div>

      {routes.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold adm-t3">How replies were made and what they cost (last 30 days)</p>
          <div className="adm-card overflow-x-auto rounded-2xl p-4">
            <table className="w-full text-left text-xs adm-t2">
              <thead><tr className="adm-t3"><th className="pb-2 font-medium">Route</th><th className="pb-2 text-right font-medium">Replies</th><th className="pb-2 text-right font-medium">AI cost</th></tr></thead>
              <tbody>
                {routes.map(([name, r]) => (
                  <tr key={name}><td className="py-1">{ROUTE_LABEL[name] || name}</td><td className="py-1 text-right">{r.replies}</td><td className="py-1 text-right">${r.cost_usd.toFixed(2)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold adm-t3">Which .md doc answers the most (last 1000 cited answers)</p>
        {topDocs.length === 0 ? <p className="text-sm adm-t3">No cited answers yet.</p> : (
          <div className="adm-card space-y-1.5 rounded-2xl p-4">
            {topDocs.map((d) => {
              const max = topDocs[0].answers || 1;
              const name = d.source_file.replace(/^docs\/help\//, '');
              return (
                <div key={d.source_file} className="flex items-center gap-2">
                  <div className="w-32 shrink-0 sm:w-48 truncate text-xs adm-t2" title={d.source_file}>{name}</div>
                  <div className="h-4 flex-1 rounded-full bg-[var(--adm-hover)]">
                    <div className="h-4 rounded-full bg-[var(--adm-accent)]" style={{ width: `${Math.round((d.answers / max) * 100)}%` }} />
                  </div>
                  <div className="w-10 shrink-0 text-right text-xs font-semibold adm-t2">{d.answers}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
