import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { svcGetAll } from '../../services/api';
import toast from 'react-hot-toast';
import {
  PageHeader, Card, buttonClasses, SearchInput, SegmentedControl, Fab, SkeletonCard, ErrorState, cn,
} from '../../components/dashboard/ui';
import { byHostOrder, normalise } from '../catalog/catalogModel';
import ItemCard, { ItemGrid } from '../catalog/ItemCard';
import useItemActions from '../catalog/useItemActions';

const EmptyServices = ({ filter, search }) => (
  <div className="py-14 text-center">
    <div className="mb-3 text-ink/30">
      <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    </div>
    <p className="text-sm text-ink/40">No services here yet.</p>
    {filter === 'all' && !search && (
      <Link to="/dashboard/service/add-new" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
        Create your first service →
      </Link>
    )}
  </div>
);

export default function ServicesList() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  // `quiet`: refresh behind the list after a change, without blanking it.
  const load = async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError(false);
    try {
      const { data } = await svcGetAll();
      setServices(data || []);
    } catch {
      setError(true);
      toast.error('Failed to load services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    let list = services;
    if (filter === 'active')   list = list.filter(s => s.is_active);
    if (filter === 'disabled') list = list.filter(s => !s.is_active);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(s => (s.title || '').toLowerCase().includes(q) || (s.short_description || s.description || '').toLowerCase().includes(q));
    }
    return list;
  }, [services, filter, search]);

  const toItem = (s) => normalise(s, 'service');
  const actions = useItemActions({
    items: services.map(toItem).filter(Boolean),
    onChanged: () => load(true),
    canReorder: filter === 'all' && !search,
  });

  const counts = {
    all: services.length,
    active: services.filter(s => s.is_active).length,
    disabled: services.filter(s => !s.is_active).length,
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Services" subtitle="Manage everything you offer." />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  if (error && services.length === 0) {
    return (
      <div>
        <PageHeader title="Services" subtitle="Manage everything you offer." />
        <ErrorState message="Couldn’t load your services." onRetry={() => load()} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Services"
        subtitle={`${counts.active} active · ${counts.all} total`}
        actions={
          <Link to="/dashboard/service/add-new" className={cn(buttonClasses({ variant: 'primary' }), 'hidden sm:inline-flex')}>
            <Plus className="h-4 w-4" />
            Add Service
          </Link>
        }
      />

      {/* Filters — segmented control + search */}
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SegmentedControl
          className="sm:w-auto sm:flex-1"
          value={filter}
          onChange={setFilter}
          options={['all', 'active', 'disabled'].map(f => ({
            value: f, label: f.charAt(0).toUpperCase() + f.slice(1), count: counts[f],
          }))}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search services…" className="sm:w-56" />
      </div>

      {filtered.length === 0 ? (
        <Card padded={false}><EmptyServices filter={filter} search={search} /></Card>
      ) : (
        <ItemGrid label="Your services">
          {filtered.map(toItem).filter(Boolean).sort(byHostOrder).map((it) => (
            <li key={it.id} className="min-w-0">
              <ItemCard item={it} onOpen={actions.opener(it)} onToggle={() => actions.toggle(it)}
                busy={actions.busyId === it.id} menu={actions.menu(it)} />
            </li>
          ))}
        </ItemGrid>
      )}
      <p className="px-1 pt-3 text-xs text-muted">Hidden services stay in your booking records.</p>

      {actions.dialogs}

      {/* Mobile: floating "Add service" (phones only; header button shows sm+) */}
      <Fab as={Link} to="/dashboard/service/add-new" icon={Plus} label="Add service" iconOnly className="sm:hidden" />
    </div>
  );
}
