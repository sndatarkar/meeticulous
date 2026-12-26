import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getMyProducts } from "../services/api";
import { planLabel } from "../utils/themeUtils";
import BackButton from "../components/common/BackButton";
import ProTeaser from "../components/dashboard/ProTeaser";
import { Plus, Package } from "lucide-react";
import useFeatureFlags from "../hooks/useFeatureFlags";
import useProductGate from "./catalog/useProductGate";
import { byHostOrder, normalise } from "./catalog/catalogModel";
import ItemCard, { ItemGrid } from "./catalog/ItemCard";
import useItemActions from "./catalog/useItemActions";
import {
  KeptPage, KeptHeader, KeptEmpty,
  KeptError, KeptSkeleton, primaryBtn,
} from "./catalog/KeptKit";
import toast from "react-hot-toast";
import {
  PageHeader, Card, Button, EmptyState, ErrorState, Fab,
} from "../components/dashboard/ui";

// Create and edit live on their own routes (catalog/ProductEditor):
//   /dashboard/product/add-new   /dashboard/product/edit/:id
const ADD = "/dashboard/product/add-new";

// Blurred teaser shown behind the upgrade overlay for plans without products.
const SAMPLE_PRODUCTS = [
  { title: "Brand Guidelines Kit", type: "PDF · 24 pages", price: "₹499" },
  { title: "Notion Template Pack", type: "Template", price: "₹299" },
  { title: "Lightroom Presets", type: "Preset Pack", price: "₹799" },
  { title: "Resume Starter", type: "PDF", price: "₹199" },
];

const Products = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loadError, setLoadError] = useState(false); // first-load fetch failure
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
  const items = products.map((row) => normalise(row, "product")).filter(Boolean).sort(byHostOrder);
  const actions = useItemActions({ items, onChanged: fetchProducts });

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

  const listing = items.length > 0 && (
    <ItemGrid label="Your products">
      {items.map((it) => (
        <li key={it.id} className="min-w-0">
          <ItemCard item={it} onOpen={actions.opener(it)} onToggle={() => actions.toggle(it)}
            busy={actions.busyId === it.id} menu={actions.menu(it)} />
        </li>
      ))}
    </ItemGrid>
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
        {actions.dialogs}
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
      {actions.dialogs}
    </div>
  );
};

export default Products;
