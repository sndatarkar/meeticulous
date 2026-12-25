import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  adminGetServices,
  adminUpdateService,
  adminDeleteService,
  adminListServiceCategories,
} from "../../services/api";
import toast from "react-hot-toast";
import SeoDrawer from "../../components/admin/SeoDrawer";
import { PageHeader, Badge, Btn, StatRow, FilterBar, SearchBox, Tabs, Table, Pager, usePaged, openDetail, TableSkeleton } from "../../components/admin/ui";
import AdminEmptyState from "../../components/admin/AdminEmptyState";
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { formatInrPrice } from "../../components/profile/ProfileIcons";
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';


const FETCH_CAP = 500; // the server sends the newest 500 at most
const priceText = (n) => (Number(n) === 0 ? "Free" : formatInrPrice(n));

// Mode = video (Online) / map marker (Offline), beside the words.
const isOffline = (s) => s.meeting_mode === "offline";
const Mode = ({ s }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <Ic d={isOffline(s) ? IC.mapPin : IC.video} size={14} className="adm-t3" />{s.duration} min · {isOffline(s) ? "In person" : "Online"}
  </span>
);

const IconBtn = ({ icon, label, onClick, tone = "gray" }) => {
  const tones = {
    gray:    "adm-t3 hover:text-maroon adm-hoverable",
    danger:  "text-maroon adm-hoverable",
  };
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className={`inline-flex items-center justify-center w-8 h-8 sm:!min-h-0 rounded-sm transition-colors ${tones[tone]}`}>
      <Ic d={icon} size={16} />
    </button>
  );
};

const AdminServices = () => {
  const [services, setServices] = useState([]);
  const [cats, setCats] = useState([]);          // all taxonomy rows (every profession)
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const [seoEntity, setSeoEntity] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);

  // Merge the admin SEO update back into the row so the No-index badge reflects.
  const handleSeoSaved = (row) =>
    setServices((list) => list.map((s) => (s.id === row.id ? { ...s, ...row } : s)));

  const load = async () => {
    try {
      const [svc, cat] = await Promise.all([
        adminGetServices(),
        adminListServiceCategories(),
      ]);
      setServices(svc.data || []);
      setCats(cat.data?.categories || []);
      setFailed(false);
    } catch {
      setFailed(true);
      toast.error("Failed to load services");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // slug label lookup, scoped by profession (slug is unique per primary_category).
  const labelFor = useMemo(() => {
    const m = new Map();
    cats.forEach((c) => m.set(`${c.primary_category}|${c.slug}`, c.name));
    return (primary, slug) => (slug ? m.get(`${primary}|${slug}`) || slug : null);
  }, [cats]);

  // Active categories available to a given profession (edit dropdown).
  const optionsFor = useMemo(() => {
    const byPrimary = {};
    cats.forEach((c) => {
      if (c.is_active === false) return;
      (byPrimary[c.primary_category] ||= []).push(c);
    });
    return (primary) => byPrimary[primary] || [];
  }, [cats]);

  const startEdit = (s) => {
    if (!s.profiles?.primary_category) {
      toast.error("Host has no profession set — cannot assign a category");
      return;
    }
    setEditingId(s.id);
  };

  const saveCategory = async (s, value) => {
    setSavingId(s.id);
    try {
      const { data } = await adminUpdateService(s.id, { category: value });
      setServices((list) => list.map((x) => (x.id === s.id ? { ...x, ...data } : x)));
      setEditingId(null);
      toast.success(value ? "Category updated" : "Category cleared");
    } catch (e) {
      toast.error(e.response?.data?.message || "Update failed");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!await confirmDialog("Delete this service?")) return;
    try {
      await adminDeleteService(id);
      setServices((list) => list.filter((s) => s.id !== id));
      toast.success("Deleted");
    } catch {
      toast.error("Failed");
    }
  };

  const catOf = (s) => labelFor(s.profiles?.primary_category, s.category);
  const found = services.filter((s) => {
    const q = query.trim().toLowerCase();
    return (state === "all" || !!s.is_active === (state === "active"))
      && (!q || [s.title, catOf(s), s.profiles?.name, s.profiles?.username].some((t) => t?.toLowerCase().includes(q)));
  });
  const { rows, pager } = usePaged(found);
  const { onPage } = pager;
  useEffect(() => { onPage(1); }, [query, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = services.filter((s) => s.is_active);
  const paid = services.filter((s) => Number(s.price) > 0).map((s) => Number(s.price));
  const noIndex = services.filter((s) => s.is_indexable === false).length;
  const num = (v) => (failed ? "—" : v);
  const sub = (v) => (failed ? undefined : v);
  const capped = services.length >= FETCH_CAP;
  const cards = [
    { label: "Total services", value: num(capped ? `${FETCH_CAP}+` : services.length), sub: sub(capped ? `The newest ${FETCH_CAP} are listed here` : `${services.filter((s) => s.category).length} have a category`), icon: "layers", info: "Every service hosts have made, active or not.",
      onClick: failed ? undefined : () => openDetail({ title: "Total services", subtitle: "Every service hosts have made", icon: "layers", value: services.length, caption: capped ? `Newest ${FETCH_CAP} only` : "Services",
        share: { title: "Online or in person", items: [{ label: "Online", value: services.filter((s) => !isOffline(s)).length }, { label: "In person", value: services.filter(isOffline).length }] },
        fields: [{ label: "With a category", value: services.filter((s) => s.category).length }, { label: "Free", value: services.length - paid.length }] }) },
    { label: "Active", value: num(active.length), sub: sub(`${services.length - active.length} inactive`), icon: "checkCircle", iconColor: "green", info: "Services guests can book now.",
      onClick: failed ? undefined : () => openDetail({ title: "Active services", subtitle: "Services guests can book now", icon: "checkCircle", value: active.length, caption: `of ${services.length} services`,
        share: { title: "Active and inactive", items: [{ label: "Active", value: active.length }, { label: "Inactive", value: services.length - active.length }] } }) },
    { label: "Average price", value: num(paid.length ? formatInrPrice(Math.round(paid.reduce((a, b) => a + b, 0) / paid.length)) : "—"), sub: sub(paid.length ? `${formatInrPrice(Math.min(...paid))} to ${formatInrPrice(Math.max(...paid))}` : "No priced services yet"), icon: "rupee", iconColor: "amber", info: "The average of all priced services. Free services are left out." },
    { label: "Hidden from Google", value: num(noIndex), sub: sub(noIndex ? "Set to No-index" : "All can be found"), icon: "eye", iconColor: noIndex ? "red" : "gray", info: "Services whose page asks search engines not to list it. Change it in SEO settings." },
  ];

  const open = (url) => window.open(url, "_blank", "noopener,noreferrer");
  const panel = (s) => {
    const username = s.profiles?.username;
    return {
      title: s.title, subtitle: `By ${s.profiles?.name || "—"}`, icon: "layers", badge: s.is_active ? "Active" : "Inactive", badgeTone: s.is_active ? "ok" : "neutral",
      value: priceText(s.price), caption: `${s.duration} min`, description: s.short_description || s.description || undefined,
      fields: [
        { label: "Category", value: catOf(s) || "Not set" }, { label: "Where", value: isOffline(s) ? "In person" : "Online" },
        { label: "Host", value: username ? `@${username}` : "—" },
        { label: "Search engines", value: s.is_indexable === false ? "Asked not to list it" : "May list it", tone: s.is_indexable === false ? "warn" : undefined },
        ...(s.created_at ? [{ label: "Created", value: new Date(s.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) }] : []),
      ],
      actions: [
        { label: "Edit category", variant: "outline", onClick: () => startEdit(s) }, { label: "SEO settings", variant: "outline", onClick: () => setSeoEntity(s) },
        ...(s.host_id ? [{ label: "Open Host 360", variant: "outline", to: `/admin/host360/${s.host_id}` }] : []),
        ...(username && s.slug ? [{ label: "Open the page", onClick: () => open(`/${username}/${s.slug}`) }] : []),
      ],
    };
  };

  const stop = (e) => e.stopPropagation();
  const columns = [
    // Service — links to the public service page
    { key: "title", label: "Service", render: (s) => (s.profiles?.username && s.slug
      ? <a href={`/${s.profiles.username}/${s.slug}`} target="_blank" rel="noreferrer" onClick={stop} className="font-semibold adm-t1 hover:underline">{s.title}</a>
      : <span className="font-semibold adm-t1">{s.title}</span>) },
    // Service Category — inline editable
    { key: "category", label: "Service category", render: (s) => (editingId === s.id ? (
      <div className="flex items-center gap-1.5" onClick={stop}>
        <MeetDropdown
          size="sm"
          className="min-w-[180px] max-w-[200px]"
          ariaLabel="Category"
          placeholder="— No category —"
          value={s.category || ""}
          disabled={savingId === s.id}
          onChange={(v) => saveCategory(s, v)}
          options={[{ value: '', label: '— No category —' }, ...optionsFor(s.profiles?.primary_category).map((c) => ({ value: c.slug, label: c.name }))]}
        />
        <IconBtn icon={IC.x} label="Cancel" onClick={() => setEditingId(null)} />
      </div>
    ) : catOf(s) || <span className="adm-t3">Not set</span>) },
    { key: "mode", label: "Duration · Mode", render: (s) => <Mode s={s} /> },
    // Host — links to the public profile
    { key: "host", label: "Host", render: (s) => (s.profiles?.username ? (
      <a href={`/${s.profiles.username}`} target="_blank" rel="noreferrer" onClick={stop} className="block hover:underline">
        <span className="block font-medium adm-t1">{s.profiles.name}</span>
        <span className="block text-[12px] adm-t3">@{s.profiles.username}</span>
      </a>
    ) : s.profiles?.name || "—") },
    { key: "price", label: "Price", className: "text-right whitespace-nowrap", render: (s) => <span className="font-semibold adm-t1 tabular-nums">{priceText(s.price)}</span> },
    { key: "status", label: "Status", render: (s) => (
      <span className="flex flex-wrap items-center gap-1">
        <Badge tone={s.is_active ? "ok" : "neutral"}>{s.is_active ? "Active" : "Inactive"}</Badge>
        {s.is_indexable === false && <Badge tone="danger">No-index</Badge>}
      </span>) },
    // Actions — Edit · SEO · Delete
    { key: "actions", label: <span className="sr-only">Actions</span>, render: (s) => (
      <div className="flex items-center justify-end gap-0.5" onClick={stop}>
        <IconBtn icon={IC.pencil} label="Edit category" onClick={() => startEdit(s)} />
        <IconBtn icon={IC.globe} label="SEO settings" onClick={() => setSeoEntity(s)} />
        <IconBtn icon={IC.trash} label="Delete service" tone="danger" onClick={() => handleDelete(s.id)} />
      </div>) },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="All Services"
          subtitle={loading || failed ? "Every service hosts offer." : `${services.length}${capped ? "+" : ""} services on the platform.`}
          actions={
            <Link to="/admin/services/categories"
              className="inline-flex items-center gap-2 rounded-[12px] bg-maroon px-3 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-maroon-700 sm:!min-h-[34px] adm-focus">
              <Ic d={IC.tag} size={13} />Service Categories
            </Link>
          }
        />
        {failed && (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            The services did not load. <Btn size="sm" variant="outline" onClick={() => { setLoading(true); load(); }}>Try again</Btn>
          </p>
        )}
        <StatRow className="!mb-0" loading={loading} cards={cards} />
        <div>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="Search service, category or host" className="w-full sm:w-72" />
            <Tabs label="Status" className="sm:ml-auto" value={state} onChange={setState}
              options={[["all", "All", loading || failed ? null : services.length], ["active", "Active", loading || failed ? null : active.length], ["inactive", "Inactive", loading || failed ? null : services.length - active.length]]} />
          </FilterBar>
          {loading ? <TableSkeleton rows={10} cols={7} /> : failed ? null : (
            <Table columns={columns} rows={rows} rowKey={(s) => s.id} onRowClick={(s) => openDetail(panel(s))} footer={<Pager {...pager} noun="services" />}
              empty={<AdminEmptyState icon={IC.layers} title={services.length ? "No services match" : "No services yet"} description={services.length ? "Try another word or tab." : "Services appear here once a host makes one."} />} />
          )}
        </div>
      </div>

      {seoEntity && (
        <SeoDrawer
          kind="service"
          entity={seoEntity}
          onClose={() => setSeoEntity(null)}
          onSaved={handleSeoSaved}
        />
      )}
    </>
  );
};

export default AdminServices;
