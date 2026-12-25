// /admin/search/try — type a search and see the order guests get, with the reason.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toastError } from '../../../utils/toastError';
import { PageHeader, Btn, Badge, FilterBar, Tabs, Table, Pager, usePaged, openDetail, TableSkeleton } from '../../../components/admin/ui';
import { adminTrySearch } from '../../../services/api';
import { Empty, SearchTabs } from './shared';

const FIELD = { title: 'title', labels: 'category', host: 'host name', desc: 'description' };
const MATCH = {
  exact: 'Every word matched.',
  partial: 'No listing matched every word, so guests see the closest ones.',
  relaxed_topic: 'Nothing matched the words, so guests see other listings there.',
  relaxed_location: 'Nothing in that city, so guests see online listings.',
  none: 'Guests see “no results”.',
};

// Where the listing stands in the other ranking, and which way it moved.
function Move({ from, to }) {
  if (!from) return <span className="adm-t3">Not shown</span>;
  const by = from - to;
  return <span>{from}{by !== 0 && <span className="adm-t3"> ({by > 0 ? `${by} up here` : `${-by} down here`})</span>}</span>;
}

const RANKERS = [['old', 'Old ranking'], ['new', 'New ranking']];

const columnsFor = (ranker) => [
  { key: 'place', label: 'Place', className: 'w-16 tabular-nums' },
  { key: 'otherPlace', label: 'Other order', className: 'whitespace-nowrap tabular-nums', render: (r) => <Move from={r.otherPlace} to={r.place} /> },
  { key: 'title', label: 'Listing', render: (r) => (
    <div className="min-w-[180px]">
      <Link to={`/admin/search/listings/service/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold adm-t1 hover:underline">{r.title}</Link>
      <p className="text-[12px] adm-t3">{r.hostName}</p>
    </div>
  ) },
  { key: 'why', label: 'Why it is here', render: (r) => (r.pinned ? <Badge tone="info">Pinned</Badge> : why(r)) },
  { key: 'total', label: ranker === 'new' ? 'Match × (75 + trust)' : 'Match × score', className: 'whitespace-nowrap tabular-nums', render: (r) => (r.pinned ? '–'
    : `${r.matchStrength.toFixed(2)} × ${ranker === 'new' ? `(75 + ${r.score.toFixed(1)})` : r.score.toFixed(1)} = ${r.total.toFixed(1)}`) },
];

const why = (r) => (r.pinned ? 'Pinned' : r.hits.length ? r.hits.map((h) => `“${h.word}” in ${FIELD[h.field]}`).join(', ') : 'Score only');
const resultPanel = (r, ranker) => ({
  title: r.title, subtitle: `By ${r.hostName}`, icon: 'layers', badge: r.pinned ? 'Pinned' : undefined, badgeTone: 'info', value: r.place, caption: `Place in the ${ranker} ranking`,
  fields: [
    { label: 'Place in the other ranking', value: r.otherPlace || 'Not shown' }, { label: 'Why it is here', value: why(r) },
    ...(r.pinned ? [] : [{ label: 'Match', value: r.matchStrength.toFixed(2) }, { label: ranker === 'new' ? 'Trust' : 'Score', value: r.score.toFixed(1) }, { label: 'Total', value: r.total.toFixed(1) }]),
  ],
  actions: [{ label: 'See the full score', to: `/admin/search/listings/service/${r.id}` }],
});

export default function SearchTry() {
  const [form, setForm] = useState({ q: '', city: '', mode: '', price: '' });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const { rows, pager } = usePaged(result?.results || [], 10, result);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const run = async (ranker) => {
    setBusy(true);
    try { setResult((await adminTrySearch(ranker ? { ...form, ranker } : form)).data); } catch (err) { toastError(err, 'The search did not run. Please try again.'); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Try a search" subtitle="See what guests get and why. Searches here are not counted as guest searches." />
      <SearchTabs page="/try" />
      <form onSubmit={(e) => { e.preventDefault(); run(result?.ranker); }}>
        <FilterBar className="!mb-0">
        <input type="search" className="fb-input flex-1 min-w-[200px]" aria-label="Search words" placeholder="resume review in Nagpur" value={form.q} onChange={set('q')} maxLength={80} />
        <input className="fb-input w-36" aria-label="City" placeholder="Any city" value={form.city} onChange={set('city')} maxLength={60} />
        <select className="fb-input w-36" aria-label="Where" value={form.mode} onChange={set('mode')}>
          <option value="">Anywhere</option><option value="online">Online</option><option value="offline">In person</option>
        </select>
        <select className="fb-input w-36" aria-label="Price" value={form.price} onChange={set('price')}>
          <option value="">Any price</option><option value="free">Free</option><option value="under-1000">Under ₹1,000</option><option value="1000-plus">₹1,000 and up</option>
        </select>
        <Btn type="submit" icon="search" disabled={busy}>Search</Btn>
        </FilterBar>
      </form>
      {busy && !result && <TableSkeleton rows={5} cols={5} />}
      {result && (
        <div aria-live="polite">
          <Tabs label="Ranking" className="mb-3" value={result.ranker} onChange={(key) => { if (!busy) run(key); }}
            options={RANKERS.map(([key, label]) => [key, `${label}${result.live === key ? ' (live now)' : ''}`])} />
          {result.corrected && <p className="text-[13px] adm-t2 mb-1">Typing error corrected. Searched for “{result.corrected}”.</p>}
          <p className="text-[13px] adm-t2 mb-3">{result.total} {result.total === 1 ? 'result' : 'results'}. {MATCH[result.match]}{result.applied?.price || result.applied?.category ? ` Read as filters: ${[result.applied.price, result.applied.category].filter(Boolean).join(', ')}.` : ''}</p>
          <Table columns={columnsFor(result.ranker)} rows={rows} rowKey={(r) => r.id} onRowClick={(r) => openDetail(resultPanel(r, result.ranker))} footer={<Pager {...pager} noun="results" />}
            empty={<Empty title="No results">A guest searching for this finds nothing.</Empty>} />
        </div>
      )}
    </div>
  );
}
