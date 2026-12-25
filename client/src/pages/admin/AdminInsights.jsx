// Marketing / Performance Insights — admin command center.
//
// Design (see marketing-analytics-stack): a STRIP of owned KPI tiles (Postgres
// truth, from GET /admin/insights/kpis) + a LAUNCHPAD of cards deep-linking into
// the native tool dashboards. We deliberately DON'T re-implement heatmaps /
// attribution / funnels here — those live in their own tools and rot if cloned.
import { useState, useEffect } from 'react';
import { adminGetInsights } from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/adminNav';
import { PageHeader, Card, Btn, GroupCard, HistoryChart, useHistory, openDetail } from '../../components/admin/ui';

// Native dashboards (open in a new tab). Generic entry URLs — each lands the
// admin in their own logged-in account; no per-project secrets in the client.
// favicon() → the tool's own favicon via Google's public S2 service, so each
// launchpad card shows the real brand mark with no bundled assets.
const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

const LAUNCHPAD = [
  {
    label: 'PostHog',
    desc: 'Product funnels, retention, paths, event explorer.',
    href: 'https://us.posthog.com',
    icon: favicon('posthog.com'),
  },
  {
    label: 'GA4',
    desc: 'Acquisition, channels, UTM attribution, Google Ads ROI.',
    href: 'https://analytics.google.com',
    icon: favicon('analytics.google.com'),
  },
  {
    label: 'Microsoft Clarity',
    desc: 'Session replays + heatmaps (where users click & rage-click).',
    href: 'https://clarity.microsoft.com',
    icon: favicon('clarity.microsoft.com'),
  },
  {
    label: 'Meta Events Manager',
    desc: 'Pixel + Conversions API events, ad campaign conversions.',
    href: 'https://business.facebook.com/events_manager2',
    icon: favicon('facebook.com'),
  },
];

const inr = (n) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;

// Growth delta vs the prior 30-day window. Returns null when there's no base.
const delta = (cur, prev) => {
  if (!prev) return null;
  const pct = Math.round(((cur - prev) / prev) * 1000) / 10;
  return pct;
};

const VISIT_SERIES = [
  { key: 'visitors', label: 'Visitors' },
  { key: 'serviceViews', label: 'Service pages seen' },
  { key: 'bookingStarts', label: 'Bookings started' },
];

const int = (n) => (Number(n) || 0).toLocaleString('en-IN');
// "12.5% up on the 30 days before", or nothing when there is no earlier figure.
const versus = (d) => (d == null ? null : `${d >= 0 ? '↑' : '↓'} ${Math.abs(d)}% on the 30 days before`);

const AdminInsights = () => {
  const [kpi, setKpi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const history = useHistory('visits');

  const load = () => {
    setLoading(true);
    adminGetInsights()
      .then((r) => { setKpi(r.data); setError(false); })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const revDelta = kpi && delta(kpi.revenue?.last30, kpi.revenue?.prev30);
  const gmvDelta = kpi && delta(kpi.gmv?.last30, kpi.gmv?.prev30);

  return (
    <div className="space-y-5">
      <PageHeader title="Marketing & Performance" subtitle={<>
        Owned KPIs from our database · deep-dive in the native tools below.
        {kpi?.generatedAt && (
          <span className="ml-1 adm-t3">
            (as of {new Date(kpi.generatedAt).toLocaleString('en-IN')})
          </span>
        )}
      </>} actions={<Btn size="sm" icon="refresh" disabled={loading} onClick={() => { load(); history.reload(); }}>{loading ? 'Refreshing…' : 'Refresh data'}</Btn>} />

      {error && (
        <div role="alert" className="text-sm adm-badge-warn rounded-sm px-4 py-3">
          Couldn't load KPI data. The launchpad below still works.
        </div>
      )}

      {/* ── Owned KPI strip (Postgres truth) ── */}
      {(kpi || loading) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <GroupCard loading={!kpi} highlight label="Platform Revenue" icon="rupee"
            note={`${inr(kpi?.revenue?.last30)} last 30d`} value={inr(kpi?.revenue?.total)} caption={versus(revDelta)}
            parts={[{ label: 'GMV (bookings + products)', value: inr(kpi?.gmv?.total) }, { label: 'Take rate', value: `${kpi?.gmv?.takeRate ?? 0}%` }]}
            onClick={() => openDetail({
              title: 'Platform revenue', subtitle: 'All time', icon: 'rupee', value: inr(kpi.revenue?.total), caption: 'What we keep, without GST',
              share: { title: 'What guests paid for', unit: 'currency', items: [{ label: 'Bookings', value: kpi.gmv?.bookings || 0 }, { label: 'Products', value: kpi.gmv?.products || 0 }] },
              fields: [{ label: 'Last 30 days', value: inr(kpi.revenue?.last30), tone: 'ok' }, { label: '30 days before', value: inr(kpi.revenue?.prev30) },
                { label: 'GMV, all time', value: inr(kpi.gmv?.total) }, { label: 'GMV, last 30 days', value: inr(kpi.gmv?.last30) }, { label: 'GMV, 30 days before', value: inr(kpi.gmv?.prev30) }, { label: 'Take rate', value: `${kpi.gmv?.takeRate ?? 0}%` }],
              notes: ['GMV is the full value guests paid. Take rate is our revenue as a share of it.'],
              actions: [{ label: 'Open revenue', to: '/super-dashboard/revenue' }],
            })} />
          <GroupCard loading={!kpi} label="Booking → Paid" icon="card" note={`${int(kpi?.conversion?.paid)} of ${int(kpi?.conversion?.created)} created`}
            value={`${kpi?.conversion?.rate ?? 0}%`} sub={`${int(kpi?.bookings?.last30)} paid in 30d`}
            bar={kpi && [{ label: 'Paid', value: kpi.conversion?.paid || 0, tone: 'info' }, { label: 'Not paid', value: Math.max(0, (kpi.conversion?.created || 0) - (kpi.conversion?.paid || 0)) }]}
            parts={[{ label: 'Paid Bookings', value: int(kpi?.bookings?.paid) }, { label: 'All bookings', value: int(kpi?.bookings?.total) }]}
            onClick={() => openDetail({
              title: 'Booking to paid', subtitle: 'All time', icon: 'card', value: `${kpi.conversion?.rate ?? 0}%`, caption: 'Of bookings made were paid for',
              share: { title: 'Bookings made', unit: 'count', items: [{ label: 'Paid', value: kpi.conversion?.paid || 0 }, { label: 'Not paid', value: Math.max(0, (kpi.conversion?.created || 0) - (kpi.conversion?.paid || 0)) }] },
              fields: [{ label: 'Paid bookings', value: int(kpi.bookings?.paid), tone: 'ok' }, { label: 'Paid in 30 days', value: int(kpi.bookings?.last30) }, { label: 'All bookings', value: int(kpi.bookings?.total) }],
              actions: [{ label: 'Open bookings', to: '/admin/bookings' }],
            })} />
          <GroupCard loading={!kpi} label="Hosts & Supply" icon="users2" note={`+${int(kpi?.hosts?.new30)} last 30d`} value={int(kpi?.hosts?.total)} sub={`${int(kpi?.guests?.total)} guests`}
            caption={`Activation: ${int(kpi?.activation?.activatedCount)} of ${int(kpi?.activation?.totalHosts)} hosts, +${int(kpi?.activation?.new30)} in 30d`}
            parts={[{ label: 'Host Activation', value: `${kpi?.activation?.activationRate ?? 0}%` }, { label: 'Time to 1st booking', value: kpi?.activation?.medianTimeToFirstBookingDays != null ? `~${kpi.activation.medianTimeToFirstBookingDays}d` : '—' }]}
            onClick={() => openDetail({
              title: 'Hosts and supply', subtitle: 'All time', icon: 'users2', value: int(kpi.hosts?.total), caption: 'Hosts',
              share: { title: 'Activated hosts', unit: 'count', items: [{ label: 'Activated', value: kpi.activation?.activatedCount || 0 }, { label: 'Not yet', value: Math.max(0, (kpi.activation?.totalHosts || 0) - (kpi.activation?.activatedCount || 0)) }] },
              fields: [{ label: 'New hosts in 30 days', value: int(kpi.hosts?.new30), tone: 'ok' }, { label: 'Guests', value: int(kpi.guests?.total) }, { label: 'Activated in 30 days', value: int(kpi.activation?.new30) },
                { label: 'Usual time to first booking', value: kpi.activation?.medianTimeToFirstBookingDays != null ? `${kpi.activation.medianTimeToFirstBookingDays} days` : '—' }],
              actions: [{ label: 'Open host activation', to: '/admin/activation' }],
            })} />
        </div>
      )}

      <HistoryChart history={history} title="Visits and booking starts" subtitle="Visitors, service pages seen and bookings started over any period" series={VISIT_SERIES}
        note="Counted by our own site. Someone who visits two hosts, or comes on two days, counts twice. Where visitors came from is only in PostHog and GA4." />

      {/* ── Launchpad — native tool dashboards ── */}
      <Card>
      <h2 className="!mb-3 text-base leading-6 font-bold adm-t1">Open a tool</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {LAUNCHPAD.map((t) => (
          <a
            key={t.label}
            href={t.href}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm border adm-border bg-[var(--adm-bg)] p-4 adm-hoverable transition-colors flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-sm flex items-center justify-center flex-shrink-0 adm-chip">
              <img src={t.icon} alt="" width={20} height={20} className="rounded"
                onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </span>
            <span>
              <span className="font-semibold adm-t1 flex items-center gap-1">
                {t.label}
                <Ic d={IC.external} size={13} className="adm-t3" />
              </span>
              <span className="block text-xs adm-t3 mt-0.5">{t.desc}</span>
            </span>
          </a>
        ))}
      </div>
      <p className="mt-4 text-xs adm-t3">
        Traffic sources &amp; the full visitor funnel live in PostHog/GA4 — a native
        in-dashboard view is planned (PostHog query API).
      </p>
      </Card>
    </div>
  );
};

export default AdminInsights;
