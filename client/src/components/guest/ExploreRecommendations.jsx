import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getExploreServices, getGuestBookings } from '../../services/api';
import ServiceCard from './FindServiceCard';

const ROW_SIZE = 8;
const CARDS_PER_VIEW = 4;
const SLIDE_DURATION = 440;
const MOBILE_QUERY = '(max-width: 639px)';
const TRENDING_SERVICES = 'Trending services';
const LAST_SEARCH = 'Based on your last search';
const LAST_BOOKED_SERVICE = 'Based on your last booked service';
const TOP_RATED = 'Top-rated services';
const FREE_SERVICES = 'Free services';
const DISCOVER_MORE = 'More to explore';
const isFree = item => item.price != null && Number(item.price) === 0;
const isTopRated = item => item.avgRating >= 4.8 && item.reviewCount > 0;

export function useExploreMobileLayout() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined'
    && (window.matchMedia?.(MOBILE_QUERY)?.matches ?? false));
  useEffect(() => {
    const media = window.matchMedia?.(MOBILE_QUERY);
    if (!media) return undefined;
    const updateLayout = ({ matches }) => setMobile(matches);
    media.addEventListener('change', updateLayout);
    return () => media.removeEventListener('change', updateLayout);
  }, []);
  return mobile;
}

export function ExploreCardCarousel({ title, items, preview, offset, mobile, featured = false }) {
  const railRef = useRef(null);
  const slideFrame = useRef(null);
  const [batch, setBatch] = useState(0);
  useEffect(() => () => cancelAnimationFrame(slideFrame.current), []);
  const cardsPerView = mobile ? 1 : CARDS_PER_VIEW;
  const cardsPerStep = mobile ? 1 : 3;
  const lastStart = Math.max(0, items.length - cardsPerView);
  const batchCount = items.length ? Math.ceil(lastStart / cardsPerStep) + 1 : 0;
  const activeBatch = Math.min(batch, batchCount - 1);
  const firstVisible = Math.min(activeBatch * cardsPerStep, lastStart);
  const changeBatch = direction => {
    const next = activeBatch + direction;
    setBatch(next);
    const rail = railRef.current;
    if (!rail?.clientWidth) return;
    const target = rail.children[Math.min(next * cardsPerStep, lastStart)];
    const left = target.offsetLeft - rail.firstElementChild.offsetLeft;
    cancelAnimationFrame(slideFrame.current);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      rail.scrollLeft = left;
      return;
    }
    if (featured) {
      rail.scrollTo({ left, behavior: 'smooth' });
      return;
    }
    const start = rail.scrollLeft;
    const startTime = performance.now();
    const slide = now => {
      const progress = Math.min(1, (now - startTime) / SLIDE_DURATION);
      const eased = 1 - (1 - progress) ** 3;
      rail.scrollLeft = start + (left - start) * eased;
      if (progress < 1) slideFrame.current = requestAnimationFrame(slide);
    };
    slideFrame.current = requestAnimationFrame(slide);
  };
  const renderArrow = (Icon, direction, label) => (
    <button type="button" aria-label={`${label} cards in ${title}`}
      onClick={() => changeBatch(direction)}
      disabled={direction < 0 ? activeBatch === 0 : activeBatch === batchCount - 1}
      className={`grid size-[var(--control-m)] shrink-0 place-items-center rounded-full border border-[var(--border-2)] bg-[var(--bg-surface)] text-[var(--fg-brand)] [box-shadow:var(--shadow-sm)] enabled:hover:bg-[var(--bg-blush)] disabled:text-[var(--fg-disabled)] ${featured
        ? `absolute top-1/2 z-10 -translate-y-1/2 ${direction < 0 ? '-left-[var(--space-3)]' : '-right-[var(--space-3)]'}`
        : ''}`}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );

  return (
    <section aria-label={title} className={`space-y-[var(--space-4)] ${featured && mobile ? '' : 'border-t border-[var(--border-1)] pt-[var(--space-5)]'}`}>
      {!featured && (
        <div className="flex items-center justify-between gap-[var(--space-4)]">
          <h2 className="m-0 min-w-0 font-heading text-[length:var(--text-h4)] text-[var(--fg-brand)]">{title}</h2>
          <div className="flex shrink-0 items-center gap-[var(--space-2)]">
            {renderArrow(ChevronLeft, -1, 'Previous')}
            {renderArrow(ChevronRight, 1, 'Next')}
          </div>
        </div>
      )}
      {batchCount > 1 && <p className="sr-only" aria-live="polite">Set {activeBatch + 1} of {batchCount}</p>}
      <div className="relative flex items-center">
        {featured && renderArrow(ChevronLeft, -1, 'Previous')}
        <div ref={railRef}
          onScroll={featured ? ({ currentTarget }) => {
            const [first, second] = currentTarget.children;
            if (second) {
              setBatch(Math.round(currentTarget.scrollLeft / (second.offsetLeft - first.offsetLeft)));
            }
          } : undefined}
          className={`relative flex min-w-0 flex-1 gap-[var(--space-5)] ${featured ? 'snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'overflow-hidden'}`}>
          {items.map((item, index) => {
            const hidden = index < firstVisible || index >= firstVisible + cardsPerView;
            return (
              <div key={preview ? index : item.id || item.url} aria-hidden={hidden || undefined}
                inert={hidden ? '' : undefined}
                className="grid w-full min-w-0 shrink-0 snap-start sm:w-[calc((100%-3*var(--space-5))/4)]">
                <ServiceCard service={item} preview={preview} rank={offset + index + 1} />
              </div>
            );
          })}
        </div>
        {featured && renderArrow(ChevronRight, 1, 'Next')}
      </div>
    </section>
  );
}

function previewRows(items, lastSearch) {
  const remaining = [...items];
  const take = (matches, includeOtherServices = true) => {
    const ordered = remaining.filter(matches);
    if (includeOtherServices) ordered.push(...remaining.filter(item => !matches(item)));
    const row = [];
    const seen = new Set();
    for (const item of ordered) {
      if (seen.has(item.id)) continue;
      row.push(item);
      seen.add(item.id);
      remaining.splice(remaining.indexOf(item), 1);
      if (row.length === ROW_SIZE) break;
    }
    return row;
  };
  const free = take(isFree, false);
  const topRated = take(isTopRated, false);
  const query = lastSearch?.q?.toLowerCase();
  return [
    { title: TRENDING_SERVICES, items: take(item => item.avgRating >= 4.9) },
    {
      title: LAST_SEARCH,
      items: take(item => lastSearch
        ? (lastSearch.category && item.category === lastSearch.category)
          || (query && `${item.title} ${item.description}`.toLowerCase().includes(query))
        : item.category === 'design'),
    },
    { title: LAST_BOOKED_SERVICE, items: take(item => item.category === 'career') },
    { title: TOP_RATED, items: topRated },
    { title: FREE_SERVICES, items: free },
    { title: DISCOVER_MORE, items: remaining.slice(0, ROW_SIZE) },
  ];
}

export default function ExploreRecommendations({ preview, userId, lastSearch, firstCards, remainingCards, mobile }) {
  const [booking, setBooking] = useState(null);
  const [suggestions, setSuggestions] = useState(null);

  useEffect(() => {
    if (!userId || preview) return undefined;
    let active = true;
    getGuestBookings().then(({ data }) => {
      if (!active || !Array.isArray(data)) return;
      const latest = data.filter(item => ['confirmed', 'completed', 'rescheduled'].includes(item.status)
        && item.services?.title)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
      if (latest) setBooking({ userId, id: latest.service_id, title: latest.services.title });
    }).catch(() => {});
    return () => { active = false; };
  }, [userId, preview]);

  const lastBooking = userId && booking?.userId === userId ? booking : null;

  useEffect(() => {
    if (preview) return undefined;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const fetchItems = (params, personalized = false) =>
      getExploreServices({ limit: ROW_SIZE, ...params }, options).then(({ data }) => {
        if (personalized && ['none', 'relaxed_topic', 'relaxed_location'].includes(data.meta?.match)) return [];
        return data.services || [];
      }).catch(() => []);

    Promise.all([
      lastSearch ? fetchItems(lastSearch, true) : [],
      lastBooking ? fetchItems({ q: lastBooking.title }, true) : [],
      fetchItems({ page: 1, limit: 12 }),
      fetchItems({ page: 2, limit: 12 }),
    ]).then(([searched, booked, firstPage, secondPage]) => {
      if (!controller.signal.aborted) {
        setSuggestions({ userId, lastSearch, lastBooking, searched, booked, discover: [...firstPage, ...secondPage] });
      }
    });
    return () => controller.abort();
  }, [preview, userId, lastSearch, lastBooking]);

  const current = suggestions?.userId === userId && suggestions?.lastSearch === lastSearch
    && suggestions?.lastBooking === lastBooking ? suggestions : null;
  const seen = new Set(firstCards.map(item => item.id || item.url));
  const distinct = items => items.filter(item => {
    const key = item.id || item.url;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const searched = distinct(current?.searched || []);
  const booked = distinct((current?.booked || []).filter(item => item.id !== lastBooking?.id));
  const discover = distinct([...remainingCards, ...(current?.discover || [])]);
  const free = discover.filter(isFree).slice(0, ROW_SIZE);
  const topRated = discover.filter(item => !free.includes(item) && isTopRated(item))
    .sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount)
    .slice(0, ROW_SIZE);
  const other = discover.filter(item => !free.includes(item) && !topRated.includes(item));
  const trending = other.slice(0, ROW_SIZE);

  const rows = preview ? previewRows(remainingCards, lastSearch) : [
    { title: TRENDING_SERVICES, items: trending },
    { title: LAST_SEARCH, items: searched },
    { title: LAST_BOOKED_SERVICE, items: booked },
    { title: TOP_RATED, items: topRated },
    { title: FREE_SERVICES, items: free },
    { title: DISCOVER_MORE, items: other.slice(trending.length) },
  ];

  let offset = firstCards.length;
  return rows.filter(row => row.items.length > 0).map(row => {
    const start = offset;
    offset += row.items.length;
    return <ExploreCardCarousel key={`${row.title}-${mobile}`} {...row} preview={preview} offset={start} mobile={mobile} />;
  });
}
