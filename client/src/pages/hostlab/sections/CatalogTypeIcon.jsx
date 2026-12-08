import { cn } from '../../../components/dashboard/ui';
import { CATALOG_TYPES } from '../catalogTypes';

// One tint per catalog kind, from the --mt-cat-* tokens (design-system brand
// extension — pending founder sign-off). coupon rows use the "offer" tint.
const KIND_TINT = {
  service: 'bg-cat-service-bg text-cat-service-fg',
  product: 'bg-cat-product-bg text-cat-product-fg',
  course: 'bg-cat-course-bg text-cat-course-fg',
  membership: 'bg-cat-membership-bg text-cat-membership-fg',
  coupon: 'bg-cat-offer-bg text-cat-offer-fg',
};

const TYPE_ART_POSITIONS = {
  service: '0% 0%',
  product: '50% 0%',
  course: '100% 0%',
  membership: '0% 100%',
  coupon: '50% 100%',
};

export default function CatalogTypeIcon({ kind, className, size = 'h-7 w-7', glyph = 'h-3.5 w-3.5' }) {
  const { icon: Icon, label } = CATALOG_TYPES[kind];
  return (
    <span className={cn('relative grid shrink-0 place-items-center rounded-xs', KIND_TINT[kind], size, className)} title={label}>
      <Icon className={cn('hidden lg:block', glyph)} strokeWidth={2.4} aria-hidden="true" />
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-xs bg-[url('/brand/host-lab/catalog-icons.webp')] bg-[length:300%_200%] lg:hidden"
        style={{ backgroundPosition: TYPE_ART_POSITIONS[kind] }}
      />
    </span>
  );
}
