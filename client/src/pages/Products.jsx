import MobileListingCard from "./catalog/MobileListingCard";
import useIsMobile from "../hooks/useIsMobile";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getMyProducts, updateProduct, deleteProduct } from "../services/api";
import { planLabel } from "../utils/themeUtils";
import { useAuth } from "../context/AuthContext";
import BackButton from "../components/common/BackButton";
import ProTeaser from "../components/dashboard/ProTeaser";
import { Plus, Package, ExternalLink, SquarePen, Copy, Ban, CircleCheck, Trash2 } from "lucide-react";
import useFeatureFlags from "../hooks/useFeatureFlags";
import useProductGate from "./catalog/useProductGate";
import { PRODUCT_TYPES } from "./catalog/ProductEditor";
import {
  KeptPage, KeptHeader, KeptEmpty,
  KeptError, KeptSkeleton, primaryBtn,
} from "./catalog/KeptKit";
import toast from "react-hot-toast";
import { toastError } from "../utils/toastError";
import {
  PageHeader, Card, Button, StatusBadge, EmptyState, ErrorState, ConfirmSheet, Fab,
} from "../components/dashboard/ui";

// Create and edit live on their own routes (catalog/ProductEditor):
//   /dashboard/product/add-new   /dashboard/product/edit/:id
const ADD = "/dashboard/product/add-new";
const editOf = (p) => `/dashboard/product/edit/${p.id}`;

// Blurred teaser shown behind the upgrade overlay for plans without products.
const SAMPLE_PRODUCTS = [
  { title: "Brand Guidelines Kit", type: "PDF · 24 pages", price: "₹499" },
  { title: "Notion Template Pack", type: "Template", price: "₹299" },
  { title: "Lightroom Presets", type: "Preset Pack", price: "₹799" },
  { title: "Resume Starter", type: "PDF", price: "₹199" },
];

const priceOf = (p) => (Number(p.price) ? `₹${Number(p.price).toLocaleString("en-IN")}` : "Free");
// Guest total comes from the server (guest_total, pricingEngine). Never computed here.
const guestOf = (p) => (Number(p.guest_total) > Number(p.price) ? `Guests pay ₹${Number(p.guest_total).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : null);
const typeLabel = (t) => PRODUCT_TYPES.find((x) => x.value === t)?.label || "Download";

const Products = () => {
  const navigate = useNavigate();
  const mobile = useIsMobile("(max-width: 1023px)"); // phones and tablets: cards; the table needs a laptop
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loadError, setLoadError] = useState(false); // first-load fetch failure
  const [confirmDelete, setConfirmDelete] = useState(null); // product pending delete
  const [fetched, setFetched] = useState(false); // first load finished (Kept skeleton)
  // Kept look (dashboard_v2). Same data and handlers; only the shell differs.
  const { flags } = useFeatureFlags();
  const kept = !!flags?.dashboard_v2;
  const { canCreate, digitalProductsOn, upgradePlan } = useProductGate();

  const fetchProducts = async () => {
    setLoadError(false);
    try {
      const { data } = await getMyProducts();
      setProducts(data || []);
    } catch {
      setLoadError(true);
      toast.error("Failed to load products");
    } finally {
      setFetched(true);
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const openCreate = () => navigate(ADD);
  const openEdit = (p) => navigate(editOf(p));

  const doDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteProduct(confirmDelete.id);
      toast.success("Product deleted");
      setConfirmDelete(null);
      fetchProducts();
    } catch (err) {
      // 409 when it has sold: the server says to hide it instead.
      toastError(err, "Could not delete");
      setConfirmDelete(null);
    }
  };

  const handleToggle = async (p) => {
    try {
      await updateProduct(p.id, { is_active: !p.is_active });
      fetchProducts();
    } catch (err) {
      const data = err.response?.data;
      if (!p.is_active && err.response?.status === 422 && data?.errors?.length) {
        const labels = {
          title: "Title", type: "Type", price: "Price", short_description: "Short Summary",
          long_description: "Overview", included_items: "What's Included", faqs: "FAQs", file_url: "File delivery",
        };
        const fields = data.errors.map(e => labels[e.field?.split("[")[0]] || e.message);
        navigate(editOf(p), { state: { enableFields: [...new Set(fields)] } });
        return;
      }
      toast.error(data?.errors?.[0]?.message || data?.message || "Failed to update");
    }
  };

  // Plan-gated: free/limited plans see the page blurred behind an upgrade card.
  // (Kill-switch OFF is a separate, neutral message — an upgrade can't unlock it.)
  // Plan-gated body, shared by both looks.
  const lockedBody = (
      <>
        {!digitalProductsOn ? (
          <Card className="border-2 border-dashed border-primary/30 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blush text-maroon">
              <Package className="h-6 w-6" strokeWidth={2} />
            </div>
            <h3 className="mb-1 font-semibold text-ink">Digital Products are temporarily unavailable</h3>
            <p className="text-sm text-muted">This feature is switched off right now. It’ll be back soon — no plan change needed.</p>
          </Card>
        ) : (
          // Shared ProTeaser: blurred sample grid + attributed upgrade CTA.
          <ProTeaser
            title="Unlock Digital Products"
            sub="Sell PDFs, templates, ebooks and resources right from your profile — unlock it to list and sell your first product."
            ctaLabel={upgradePlan ? `Upgrade to ${planLabel(upgradePlan.slug, upgradePlan.name)}` : "Upgrade to unlock"}
            src="products"
          >
            <ul className="grid gap-4 p-4 sm:grid-cols-2">
              {SAMPLE_PRODUCTS.map((s) => (
                <li key={s.title} className="overflow-hidden rounded-xl border border-black/10 bg-white">
                  <div className="aspect-[16/9] bg-blush" />
                  <div className="p-4">
                    <h3 className="font-semibold text-ink">{s.title}</h3>
                    <p className="mt-1 text-sm text-muted">{s.type}</p>
                    <p className="mt-2 font-bold text-maroon">{s.price}</p>
                  </div>
                </li>
              ))}
            </ul>
          </ProTeaser>
        )}
      </>
  );
  if (!canCreate) {
    if (kept) {
      return (
        <KeptPage pinned={false}>
          <KeptHeader title="Products" sub="Files guests download: PDFs, templates, ebooks." />
          {lockedBody}
        </KeptPage>
      );
    }
    return (
      <div className="mx-auto max-w-4xl">
        <BackButton hasUnsavedChanges={false} />
        <PageHeader title="Digital Products" subtitle="Sell PDFs, templates, ebooks, and more." />
        {lockedBody}
      </div>
    );
  }

  const actionClass = "inline-flex items-center justify-center rounded-lg p-2.5 transition-colors sm:p-1.5";
  const listing = products.length > 0 && (
    <>
      {mobile ? (
        <div className="space-y-3">
          {products.map(item => (
            <MobileListingCard key={item.id} item={item} price={priceOf(item)}
              publicUrl={user?.username && item.slug && `/${user.username}/products/${item.slug}`}
              onEdit={() => openEdit(item)}
              onDuplicate={() => navigate(ADD, { state: { duplicateId: item.id } })}
              onToggle={() => handleToggle(item)} onDelete={() => setConfirmDelete(item)}>
              {guestOf(item) && <span>{guestOf(item)}</span>}
              <span>{typeLabel(item.type)}</span>
              <span>{item.purchase_count || 0} {Number(item.purchase_count) === 1 ? "purchase" : "purchases"}</span>
            </MobileListingCard>
          ))}
          <p className="px-1 pt-1 text-xs text-ink/40">Disabled products are hidden from your public profile.</p>
        </div>
      ) : (
          <Card padded={false} className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table aria-label="Your products" className="block w-full text-left text-sm sm:table">
                      <thead className="hidden sm:table-header-group">
                        <tr className="border-b bg-blush/40 text-xs uppercase tracking-wider text-muted">
                          <th className="w-12 px-4 py-3">Thumb</th>
                          <th className="px-4 py-3">Title</th>
                          <th className="hidden px-4 py-3 xl:table-cell">Type</th>
                          <th className="px-4 py-3">Price</th>
                          <th className="hidden px-4 py-3 xl:table-cell">Purchases</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="hidden px-4 py-3 min-[1400px]:table-cell">Created</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="block divide-y divide-maroon/5 sm:table-row-group">
                        {products.map(p => (
                          <tr key={p.id} className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 p-3 transition-colors hover:bg-blush/40 sm:table-row ${p.is_active ? "" : "opacity-60"}`}>
                            <td className="row-span-2 sm:px-4 sm:py-3">
                              {p.thumbnail_url
                                ? <img src={p.thumbnail_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                                : <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blush text-xs font-bold text-ink/30">{(p.title || "?").charAt(0).toUpperCase()}</div>}
                            </td>
                            <td className="min-w-0 sm:max-w-[200px] sm:px-4 sm:py-3">
                              <button type="button" onClick={() => openEdit(p)} className="block max-w-full truncate font-medium text-ink hover:text-primary" title={p.title}>{p.title}</button>
                              <p className="truncate text-xs text-ink/40">{p.short_description || p.description}</p>
                            </td>
                            <td className="hidden px-4 py-3 text-xs text-muted xl:table-cell">{typeLabel(p.type)}</td>
                            <td className="col-start-3 row-start-1 text-right font-semibold text-primary sm:px-4 sm:py-3 sm:text-left">
                              {priceOf(p)}
                              {guestOf(p) && <p className="text-xs font-normal text-muted">{guestOf(p)}</p>}
                            </td>
                            <td className="col-span-3 text-xs text-muted sm:hidden xl:table-cell xl:px-4 xl:py-3">
                              {p.purchase_count || 0}<span className="sm:hidden"> {Number(p.purchase_count) === 1 ? "purchase" : "purchases"}</span>
                            </td>
                            <td className="col-start-3 row-start-2 text-right sm:px-4 sm:py-3 sm:text-left">
                              <StatusBadge status={p.is_active ? "active" : "disabled"} label={p.is_active ? "Active" : "Disabled"} />
                            </td>
                            <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-ink/40 min-[1400px]:table-cell">
                              {p.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                            </td>
                            <td className="col-span-3 sm:px-4 sm:py-3">
                              <div className="flex min-w-max items-center justify-end gap-1">
                                {p.is_active && user?.username && p.slug && (
                                  <a href={`/${user.username}/products/${p.slug}`} target="_blank" rel="noreferrer" title="View public page" aria-label="View public page" className={`${actionClass} text-ink/40 hover:bg-blush hover:text-maroon`}><ExternalLink size={14} /></a>
                                )}
                                <button title="Edit" aria-label="Edit" onClick={() => openEdit(p)} className={`${actionClass} text-muted hover:bg-blush hover:text-primary`}><SquarePen size={14} /></button>
                                <button title="Duplicate" aria-label="Duplicate" onClick={() => navigate(ADD, { state: { duplicateId: p.id } })} className={`${actionClass} text-ink/40 hover:bg-blush hover:text-ink`}><Copy size={14} /></button>
                                <button title={p.is_active ? "Disable" : "Enable"} aria-label={p.is_active ? "Disable" : "Enable"} onClick={() => handleToggle(p)} className={`${actionClass} ${p.is_active ? "text-rose/70 hover:bg-rose/10" : "text-c-emerald hover:bg-c-emerald/10"}`}>
                                  {p.is_active ? <Ban size={14} /> : <CircleCheck size={14} />}
                                </button>
                                <button title="Delete" aria-label="Delete" onClick={() => setConfirmDelete(p)} className={`${actionClass} text-rose/50 hover:bg-rose/10 hover:text-rose-700`}><Trash2 size={14} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t bg-blush/40 px-4 py-3 text-xs text-ink/40">Disabled products are hidden from your public profile.</div>
                </Card>
      )}
      <ConfirmSheet
        open={!!confirmDelete}
        title="Delete product?"
        message={confirmDelete ? `"${confirmDelete.title}" will be permanently deleted. This cannot be undone.` : ""}
        confirmLabel="Delete"
        danger
        onConfirm={doDelete}
        onClose={() => setConfirmDelete(null)}
      />
    </>
  );

  if (kept) {
    const live = products.filter((p) => p.is_active).length;
    return (
      <KeptPage>
        <KeptHeader title="Products"
          sub={!fetched ? "Loading your products…" : products.length ? `${products.length} ${products.length === 1 ? "product" : "products"} · ${live} on your page` : "Files guests download: PDFs, templates, ebooks."}
          action={<button type="button" onClick={openCreate} className={primaryBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add product</button>} />

        {!fetched ? <KeptSkeleton /> : loadError && products.length === 0 ? (
          <KeptError what="products" onRetry={fetchProducts} />
        ) : products.length === 0 ? (
          <KeptEmpty icon={Package} title="No products yet"
            sub="A product is a file a guest buys and downloads. It sells while you sleep and takes no slot on your calendar."
            action={<button type="button" onClick={openCreate} className={primaryBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add a product</button>} />
        ) : (
          listing
        )}

        {fetched && !(loadError && products.length === 0) && <Fab onClick={openCreate} icon={Plus} label="Add product" iconOnly className="sm:hidden" />}
      </KeptPage>
    );
  }

  return (
    <div className="w-full min-w-0">
      <BackButton hasUnsavedChanges={false} />

      <PageHeader
        title="Digital Products"
        subtitle="Sell PDFs, templates, ebooks, and more."
        actions={
          <Button className="hidden sm:inline-flex" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        }
      />

      {loadError && products.length === 0 ? (
        <ErrorState message="Couldn’t load your products." onRetry={fetchProducts} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products yet"
          description={canCreate ? 'Click "Add Product" to list your first digital product.' : undefined}
        />
      ) : (
        listing
      )}

      {/* Mobile: floating create button. Label kept distinct from the header
          "Add Product" button so there's a single unambiguous named control. */}
      {canCreate && <Fab onClick={openCreate} icon={Plus} label="New product" iconOnly className="sm:hidden" />}
    </div>
  );
};

export default Products;
