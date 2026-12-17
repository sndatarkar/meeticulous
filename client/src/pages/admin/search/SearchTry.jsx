// /admin/search/try — type a search and see the order guests get, with the reason.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toastError } from '../../../utils/toastError';
import { PageHeader, Btn, Badge, Table, SkeletonRows } from '../../../components/admin/ui';
import { adminTrySearch } from '../../../services/api';
import { Empty } from './shared';

const FIELD = { title: 'title', labels: 'category', host: 'host name', desc: 'description' };
const MATCH = {
  exact: 'Every word matched.',
  partial: 'No listing matched every word, so guests see the closest ones.',
  relaxed_topic: 'Nothing matched the words, so guests see other listings there.',
  relaxed_location: 'Nothing in that city, so guests see online listings.',
  none: 'Guests see “no results”.',
};

const COLUMNS = [
  { key: 'place', label: 'Place', className: 'w-16 tabular-nums' },
  { key: 'title', label: 'Listing', render: (r) => (
    <div className="min-w-[180px]">
      <Link to={`/admin/search/listings/service/${r.id}`} className="font-semibold adm-t1 hover:underline">{r.title}</Link>
      <p className="text-[12px] adm-t3">{r.hostName}</p>
    </div>
  ) },
  { key: 'why', label: 'Why it is here', render: (r) => (r.pinned ? <Badge tone="info">Pinned</Badge>
    : r.hits.length ? r.hits.map((h) => `“${h.word}” in ${FIELD[h.field]}`).join(', ') : 'Score only') },
  { key: 'total', label: 'Match × score', className: 'whitespace-nowrap tabular-nums', render: (r) => (r.pinned ? '–'
    : `${r.matchStrength.toFixed(2)} × ${r.score.toFixed(1)} = ${r.total.toFixed(1)}`) },
];

export default function SearchTry() {
  const [form, setForm] = useState({ q: '', city: '', mode: '', price: '' });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const run = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { setResult((await adminTrySearch(form)).data); } catch (err) { toastError(err, 'The search did not run. Please try again.'); }
    setBusy(false);
  };

  return (
    <div>
      <PageHeader title="Try a search" subtitle="See what guests get and why. Searches here are not counted as guest searches." />
      <form onSubmit={run} className="flex flex-wrap gap-2 mb-6">
        <input type="search" className="fb-input flex-1 min-w-[200px]" aria-label="Search words" placeholder="resume review in Nagpur" value={form.q} onChange={set('q')} maxLength={80} />
        <input className="fb-input w-36" aria-label="City" placeholder="Any city" value={form.city} onChange={set('city')} maxLength={60} />
        <select className="fb-input w-36" aria-label="Where" value={form.mode} onChange={set('mode')}>
          <option value="">Anywhere</option><option value="online">Online</option><option value="offline">In person</option>
        </select>
        <select className="fb-input w-36" aria-label="Price" value={form.price} onChange={set('price')}>
          <option value="">Any price</option><option value="free">Free</option><option value="under-1000">Under ₹1,000</option><option value="1000-plus">₹1,000 and up</option>
        </select>
        <Btn type="submit" icon="search" disabled={busy}>Search</Btn>
      </form>
      {busy && !result && <SkeletonRows rows={5} />}
      {result && (
        <div aria-live="polite">
          <p className="text-[13px] adm-t2 mb-3">{result.total} {result.total === 1 ? 'result' : 'results'}. {MATCH[result.match]}{result.applied?.price || result.applied?.category ? ` Read as filters: ${[result.applied.price, result.applied.category].filter(Boolean).join(', ')}.` : ''}</p>
          <Table columns={COLUMNS} rows={result.results} rowKey={(r) => r.id}
            empty={<Empty title="No results">A guest searching for this finds nothing.</Empty>} />
        </div>
      )}
    </div>
  );
}
