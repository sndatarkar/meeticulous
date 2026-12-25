// client/src/components/admin/seo/SeoDashboard.jsx
// Decision-first overview: SEO/GEO health, index/attention/trend counts, top
// opportunities (what to work on next), and a by-type breakdown. GSC = outcome layer.
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Ic from '../Ic';
import { IC } from '../adminNav';
import { StatRow, Card, Badge, AnalyticsChart, openDetail } from '../ui';
import { todayIst } from '../ui/chartMath';
import { adminSeoDashboard, adminSeoScoreHistory } from '../../../services/api';
import { openSeoPage } from './SeoInspector';
import { DashboardLoading, LoadFailed } from './SeoLoading';
import { ScoreChip, TYPE_LABEL, fmtNum, fmtPct, fmtPos, scoreTone } from './seoShared';

const TYPE_VIEW = { service: 'services', host: 'profiles', product: 'products', product_list: 'products', course: 'courses', course_list: 'courses', membership: 'memberships', blog: 'blogs', static: 'pages', unknown: 'pages' };

const SCORE_SERIES = [
  { key: 'overall', label: 'Overall health', mode: 'latest' },
  { key: 'technical', label: 'Technical', mode: 'latest' },
  { key: 'onpage', label: 'On page', mode: 'latest' },
  { key: 'content', label: 'Content', mode: 'latest' },
];
const TILE = { ok: 'green', warn: 'amber', danger: 'red', neutral: 'gray' };
const n = (v) => (v == null ? '—' : Number(v).toLocaleString('en-IN'));

/** Crawl snapshots (newest first, several a day) as chart rows: the last crawl of each IST day, oldest first. */
export const scoreRows = (history = []) => {
  const days = new Map();
  [...history].sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at))
    .forEach((h) => days.set(todayIst(Date.parse(h.taken_at)), h));
  return [...days].map(([date, h]) => ({ ...h, date }));
};

// Opens from a number card. Each `share` splits the crawled pages, so its parts are one total.
const cardsFor = ({ totals: t, by_type: types = [] }) => {
  const crawled = `${n(t.pages)} pages in the latest crawl`;
  const label = (row) => TYPE_LABEL[row.type] || row.type;
  const pagesByType = { title: 'Pages by type', items: types.map((row) => ({ label: label(row), value: row.count })) };
  const search = {
    subtitle: 'Google Search Console, last 28 days', icon: 'search',
    fields: [
      { label: 'Clicks', value: n(t.clicks) }, { label: 'Impressions', value: n(t.impressions) },
      { label: 'Clicks per impression', value: fmtPct(t.impressions ? t.clicks / t.impressions : null) }, { label: 'Average position', value: fmtPos(t.avg_position) },
    ],
    actions: [{ label: 'Open Search Console', to: '/admin/seo/search-console' }],
  };
  const score = (title, value, key, description) => ({
    title, subtitle: crawled, icon: key === 'avg_seo' ? 'checkCircle' : 'spark', value: `${value}/100`, description, share: pagesByType,
    fields: types.map((row) => ({ label: label(row), value: `${row[key]}/100`, tone: { ok: 'ok', warn: 'warn', danger: 'danger' }[scoreTone(row[key])] })),
    actions: [{ label: 'Open fixes', to: '/admin/seo/fixes' }],
  });
  const steady = Math.max(0, t.pages - t.improving - t.declining);
  return [
    { label: 'Avg SEO', value: t.avg_seo, icon: 'checkCircle', iconColor: TILE[scoreTone(t.avg_seo)], sub: 'Out of 100', info: 'How ready our pages are for normal search. The average of every page in the latest crawl.', onClick: () => openDetail(score('Average SEO score', t.avg_seo, 'avg_seo', 'How ready our pages are for normal search, by page type.')) },
    { label: 'Avg GEO', value: t.avg_geo, icon: 'spark', iconColor: TILE[scoreTone(t.avg_geo)], sub: 'Out of 100', info: 'How easily AI answer engines can read and quote our pages. The average of every page in the latest crawl.', onClick: () => openDetail(score('Average GEO score', t.avg_geo, 'avg_geo', 'How easily AI answer engines can read and quote our pages, by page type.')) },
    { label: 'Indexed', value: `${t.indexed}/${t.pages}`, icon: 'globe', sub: 'Pages Google may show', info: 'Pages that load and allow Google to list them, out of all pages crawled.',
      onClick: () => openDetail({ title: 'Pages Google may show', subtitle: crawled, icon: 'globe', value: `${t.indexed}/${t.pages}`, share: { title: 'Crawled pages', items: [{ label: 'Can be listed', value: t.indexed }, { label: 'Hidden or broken', value: t.pages - t.indexed }] }, fields: [{ label: 'Can be listed', value: n(t.indexed) }, { label: 'Hidden or broken', value: n(t.pages - t.indexed) }], actions: [{ label: 'Open Search Console', to: '/admin/seo/search-console' }] }) },
    { label: 'Needs attention', value: t.needs_attention, icon: 'alert', iconColor: t.needs_attention ? 'amber' : 'green', sub: 'Pages scoring under 60, or failing', info: 'Pages with an SEO score under 60, or that failed a hard check.',
      onClick: () => openDetail({ title: 'Needs attention', subtitle: crawled, icon: 'alert', value: n(t.needs_attention), description: 'Pages with an SEO score under 60, or that failed a hard check.', share: { title: 'Crawled pages', items: [{ label: 'Need attention', value: t.needs_attention }, { label: 'Fine', value: t.pages - t.needs_attention }] }, actions: [{ label: 'Open issues', to: '/admin/seo/issues' }] }) },
    { label: 'Clicks (28d)', value: fmtNum(t.clicks), icon: 'trendUp', iconColor: 'green', sub: 'From Google Search', info: 'Clicks from Google Search to our pages in the last 28 days.', onClick: () => openDetail({ ...search, title: 'Clicks', value: n(t.clicks) }) },
    { label: 'Impressions', value: fmtNum(t.impressions), icon: 'eye', sub: 'Times shown on Google', info: 'How often our pages were shown in Google Search in the last 28 days.', onClick: () => openDetail({ ...search, title: 'Impressions', value: n(t.impressions) }) },
    { label: 'Avg position', value: fmtPos(t.avg_position), icon: 'bars', iconColor: 'gray', sub: 'Lower is better', info: 'Where our pages usually show in Google results. Pages seen more often count for more.', onClick: () => openDetail({ ...search, title: 'Average position', value: fmtPos(t.avg_position) }) },
    { label: 'Improving / declining', value: `${t.improving} / ${t.declining}`, icon: 'activity', sub: 'Pages moving on Google', info: 'Pages that moved up, and pages that moved down, against the 28 days before.',
      onClick: () => openDetail({ title: 'Improving and declining', subtitle: crawled, icon: 'activity', value: `${t.improving} / ${t.declining}`, share: { title: 'Crawled pages', items: [{ label: 'Moved up', value: t.improving }, { label: 'Moved down', value: t.declining }, { label: 'No change, or not enough data', value: steady }] }, fields: [{ label: 'Moved up', value: n(t.improving), tone: 'ok' }, { label: 'Moved down', value: n(t.declining), tone: t.declining ? 'danger' : undefined }], actions: [{ label: 'Open pages', to: '/admin/seo/pages' }] }) },
  ];
};

export default function SeoDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [history, setHistory] = useState({ rows: null, loading: true, error: false });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true); setFailed(false);
    adminSeoDashboard()
      .then((res) => { if (alive) setData(res.data); })
      .catch((e) => { if (alive) { toast.error(e.response?.data?.message || 'Failed to load dashboard'); setData(null); setFailed(true); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [attempt]);

  // Own request: a failed score history must not hide the overview.
  useEffect(() => {
    let alive = true;
    setHistory({ rows: null, loading: true, error: false });
    Promise.resolve().then(() => adminSeoScoreHistory())
      .then((res) => { if (alive) setHistory({ rows: scoreRows(res.data?.history || []), loading: false, error: false }); })
      .catch(() => { if (alive) setHistory({ rows: null, loading: false, error: true }); });
    return () => { alive = false; };
  }, [tries]);

  if (loading) return <DashboardLoading />;
  if (failed) return <LoadFailed what="The SEO overview" onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data || data.empty) return <Card>No crawl data yet — run a crawl to populate the control center.</Card>;

  return (
    <div className="space-y-5">
      <StatRow cards={cardsFor(data)} className="!mb-0" />

      {/* No crawl has been scored yet: nothing to draw. */}
      {(history.loading || history.error || history.rows.length > 0) && (
        <AnalyticsChart title="Site health score" subtitle="Our own score out of 100, after the last crawl of each day" series={SCORE_SERIES}
          rows={history.rows} loading={history.loading} error={history.error} onRetry={() => setTries((x) => x + 1)}
          emptyText="No crawl in this period." note="Only days with a crawl are shown." />
      )}

      <Card>
        <h2 className="!mb-3 flex items-center gap-2 text-base leading-6 font-bold adm-t1"><Ic d={IC.zap} size={16} />Top opportunities</h2>
        {data.opportunities?.length ? (
          <div className="divide-y divide-[var(--adm-border)]">
            {data.opportunities.map((o) => (
              <div key={o.key} className="py-3 first:pt-0 last:pb-0">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold adm-t1">{o.label}</span>
                  <Badge tone={o.count > 5 ? 'warn' : 'neutral'}>{o.count}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.pages.map((p) => (
                    <button key={p.id} type="button" onClick={() => openSeoPage(p.id, p)}
                      className="inline-flex max-w-full items-center gap-2 rounded-sm border adm-border bg-[var(--adm-bg)] px-2.5 py-1.5 sm:!min-h-0 text-[12px] adm-hoverable adm-focus">
                      <span className="max-w-[260px] truncate adm-t1">{p.url.replace(/^https?:\/\/[^/]+/, '') || '/'}</span>
                      <ScoreChip value={p.seo_score} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-[13px] adm-t2">Nothing stands out. Every page can be found and is reasonably healthy.</p>}
      </Card>

      <section>
        <h2 className="!mb-3 text-base leading-6 font-bold adm-t1">By page type</h2>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {data.by_type.map((row) => (
            <Link key={row.type} to={`/admin/seo/${TYPE_VIEW[row.type] || 'pages'}`} className="adm-card block rounded-md p-4 adm-hoverable adm-focus">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-semibold adm-t1">{TYPE_LABEL[row.type] || row.type}</span>
                <span className="text-[12px] font-semibold adm-t3 tabular-nums">{row.count}</span>
              </div>
              <div className="flex items-center gap-4 text-[12px] adm-t2">
                <span className="flex items-center gap-1.5">SEO <ScoreChip value={row.avg_seo} /></span>
                <span className="flex items-center gap-1.5">GEO <ScoreChip value={row.avg_geo} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
