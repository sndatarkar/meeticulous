// Bolt Stats — 8 headline KPI cards over the last 30 days + a "which .md doc
// answers the most" bar chart (edges = assistant answers → the docs they cited).
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminBotAnalytics, adminBotGraph } from '../../../services/api';
import { Card, StatRow, Table, SkeletonRows, openDetail } from '../../../components/admin/ui';
import { LoadError, H2 } from '../pageBits';

// server/services/bot/answerRouter.js
const ROUTE_LABEL = {
  limit: 'Stopped: limit', spam: 'Stopped: spam or off-topic', person: 'Sent to a person', personal: 'Account question, pointed on',
  lookup: 'Account question, looked up', greeting: 'Saved greeting', button: 'Saved answer: button', words: 'Saved answer: same words',
  typo: 'Saved answer: typo fixed', ask: 'Asked which one, with buttons', close: 'Saved answer: close match', ai: 'AI',
};
const ROUTE_COLUMNS = [
  { key: 'route', label: 'Route', render: ([name]) => <span className="font-semibold adm-t1">{ROUTE_LABEL[name] || name}</span> },
  { key: 'replies', label: 'Replies', className: 'text-right tabular-nums', render: ([, r]) => r.replies },
  { key: 'cost', label: 'AI cost', className: 'text-right tabular-nums', render: ([, r]) => `$${r.cost_usd.toFixed(2)}` },
];

const LOADING = Array.from({ length: 8 }, (_, i) => ({ label: `card-${i}` }));
const REVIEW = [{ label: 'Review Needs Answer', to: '/admin/support/bolt/needs-answer' }];

const cardsFor = (s) => {
  const p = s.pct;
  // Every answer came from exactly one of these five places, so the parts add up to all answers.
  const share = { title: 'Where answers came from', unit: 'percent', items: [
    { label: 'AI', value: p.ai }, { label: 'Saved answers', value: p.cache }, { label: 'FAQs', value: p.faq },
    { label: 'Greetings', value: p.smalltalk }, { label: 'Sent to a person', value: p.escalation },
  ] };
  return [
    { label: 'Total Answers', value: s.answered, sub: 'last 30 days', icon: 'chat',
      info: 'Every reply Tithi gave in the last 30 days, including the ones sent to a person.', share },
    { label: 'Solved without AI', value: `${p.deflected}%`, sub: 'greetings + FAQs + reused', icon: 'zap', iconColor: 'green',
      info: 'Replies that needed no AI at all: greetings, FAQs and saved answers.', share },
    { label: 'Used AI', value: `${p.ai}%`, sub: 'the goal: shrink this', icon: 'spark',
      info: 'Replies written by the AI. Each one costs money, so a lower number is better.', share },
    { label: 'Reused Answers', value: `${p.cache}%`, sub: `${s.cacheSize} saved`, icon: 'refresh',
      info: 'Replies that reused an answer Tithi had already saved.', share,
      fields: [{ label: 'Saved answers', value: s.cacheSize }], actions: [{ label: 'Open Auto-saved', to: '/admin/support/bolt/auto-saved' }] },
    { label: 'Via FAQs', value: `${p.faq}%`, sub: `${s.liveFaqs} live FAQs`, icon: 'help', iconColor: 'green',
      info: 'Replies that came straight from our FAQ list.', share,
      fields: [{ label: 'Live FAQs', value: s.liveFaqs }], actions: [{ label: 'Open FAQs', to: '/admin/support/bolt/faqs' }] },
    { label: 'Sent to Human', value: `${p.escalation}%`, sub: 'passed to the team', icon: 'user', iconColor: 'amber',
      info: 'Replies where Tithi passed the visitor to our team.', share,
      actions: [{ label: 'Open Escalations', to: '/admin/support/bolt/escalations' }] },
    { label: 'Greetings', value: `${p.smalltalk}%`, sub: 'hi, thanks, etc.', icon: 'msgSq', iconColor: 'neutral',
      info: 'Small talk such as hi and thank you.', share },
    { label: 'Open Gaps', value: s.openGaps, sub: 'awaiting an answer', icon: 'clock', iconColor: s.openGaps ? 'amber' : undefined,
      info: 'Questions Tithi could not answer, or answered badly, that nobody has fixed yet.',
      fields: [{ label: 'Open gaps', value: s.openGaps }] },
  ].map(({ share: parts, fields, actions = REVIEW, ...c }) => ({
    ...c,
    onClick: () => openDetail({ title: c.label, subtitle: 'Tithi, last 30 days', icon: c.icon, value: c.value, caption: c.sub, description: c.info, share: parts, fields, actions }),
  }));
};

export default function StatsPage() {
  const [stats, setStats] = useState(null);
  const [topDocs, setTopDocs] = useState([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [a, g] = await Promise.all([adminBotAnalytics(), adminBotGraph()]);
      setStats(a.data); setTopDocs(g.data.topDocs || []);
    } catch { toast.error('Could not load stats'); setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (failed) return <LoadError onRetry={load}>Could not load Tithi's numbers.</LoadError>;

  const routes = Object.entries(stats?.routes || {}).sort((x, y) => y[1].replies - x[1].replies);
  const max = topDocs[0]?.answers || 1;
  return (
    <>
      <StatRow loading={!stats} cards={stats ? cardsFor(stats) : LOADING} />
      {routes.length > 0 && (
        <section className="mb-5">
          <h2 className={H2}>How replies were made and what they cost</h2>
          <p className="mb-3 text-[12px] adm-t3">Last 30 days.</p>
          <Table columns={ROUTE_COLUMNS} rows={routes} rowKey={([name]) => name} />
        </section>
      )}
      <Card>
        <h2 className={H2}>Which help page answers the most</h2>
        <p className="mb-4 text-[12px] adm-t3">Counted from the last 1,000 answers that used a help page.</p>
        {!stats ? <SkeletonRows rows={5} /> : topDocs.length === 0 ? <p className="py-6 text-center text-[13px] adm-t3">No cited answers yet.</p> : (
          <ul className="space-y-2.5">
            {topDocs.map((d) => (
              <li key={d.source_file} className="flex items-center gap-3 text-[13px]">
                <span className="w-32 shrink-0 truncate adm-t2 sm:w-64" title={d.source_file}>{d.source_file.replace(/^docs\/help\//, '')}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--adm-hover)]">
                  <span className="block h-full rounded-full bg-[var(--adm-accent)]" style={{ width: `${Math.round((d.answers / max) * 100)}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right font-semibold tabular-nums adm-t1">{d.answers}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
