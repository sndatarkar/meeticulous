import { useId } from 'react';
import { Clock, Copy, ExternalLink, MapPin, MessageCircle, Trash2, User, Users, Video } from 'lucide-react';
import { Card, cn } from '../../components/dashboard/ui';
import { Toggle } from '../../components/dashboard/ui/v2';
import MoreMenu from '../../components/community/MoreMenu';
import { formatInrPrice } from '../../components/profile/ProfileIcons';

export const TYPE_LABEL = { online: 'Online', offline: 'Offline', one_on_one: '1:1', group: 'Group', paid_dm: 'Paid DM' };
const TYPE_ICON = { online: Video, offline: MapPin, one_on_one: User, group: Users, paid_dm: MessageCircle };

export const fmtDuration = (min) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};

const Dot = () => <span aria-hidden="true" className="text-faint">·</span>;
const Meta = ({ icon: Icon, children }) => (
  <span className="inline-flex items-center gap-1">
    <Icon className="h-4 w-4 shrink-0 text-faint" strokeWidth={2} aria-hidden="true" />
    {children}
  </span>
);

// Host Services list, phone layout. Presentation only: every action is a handler
// passed in by ServicesList (edit route, svcToggle, svcDuplicate, delete confirm).
//   - the thumbnail + text block taps through to the edit page
//   - the Active/Disabled switch calls the same toggle the old Disable button did
//   - View public page / Duplicate / Delete sit in the ⋯ menu; Delete opens the
//     existing confirmation dialog, it never deletes directly
export function ServiceCard({ service: s, publicHref, onEdit, onToggle, onDuplicate, onDelete }) {
  const detailsId = useId();
  const mode = s.meeting_mode || s.service_type;
  const typeLabel = TYPE_LABEL[s.meeting_mode] || TYPE_LABEL[s.service_type] || s.meeting_mode || '—';
  const TypeIcon = TYPE_ICON[mode] || Video;
  const bookings = s.total_bookings || 0;
  const menuItems = [
    ...(publicHref ? [{ label: 'View public page', href: publicHref, icon: ExternalLink }] : []),
    { label: 'Duplicate', onSelect: onDuplicate, icon: Copy },
    { label: 'Delete', onSelect: onDelete, icon: Trash2, danger: true },
  ];

  return (
    <Card padded={false} className="relative p-3">
      {/* The whole top block is one button to the edit page; ⋯ floats over its corner
          so the meta row below can use the card's full width without wrapping. */}
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${s.title}`}
        aria-describedby={detailsId}
        className={cn(
          'block w-full rounded-md p-1 text-left transition-colors hover:bg-blush/40 active:bg-blush',
          'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose',
          !s.is_active && 'opacity-70',
        )}
      >
        <span className="flex items-start gap-3 pr-11">
          {s.thumbnail_url
            ? <img src={s.thumbnail_url} alt="" className="h-14 w-14 flex-shrink-0 rounded-lg object-cover" />
            : <span aria-hidden="true" className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-lg bg-blush text-base font-bold text-maroon/40">{(s.title || '?').charAt(0).toUpperCase()}</span>}
          <span className="block min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-ink">
              {s.title}
            </span>
            {(s.short_description || s.description) && (
              <span className="mt-0.5 block truncate text-[13px] text-muted">{s.short_description || s.description}</span>
            )}
          </span>
        </span>
        <span id={detailsId} className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted">
          <span className="font-semibold text-maroon">{s.price === 0 ? 'Free' : formatInrPrice(s.price)}</span>
          <Dot />
          <Meta icon={TypeIcon}>{typeLabel}</Meta>
          <Dot />
          <Meta icon={Clock}>{fmtDuration(s.duration)}</Meta>
          <Dot />
          <Meta icon={Users}>{bookings} booked</Meta>
        </span>
      </button>
      <span className="absolute right-2 top-2">
        <MoreMenu label={`More actions for ${s.title}`} items={menuItems} size="m" />
      </span>

      {/* Status row: the label is tied to the switch, so the whole row is the tap target. */}
      <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-maroon/5 px-1 pt-2">
        <span className="min-w-0 text-[13px]">
          <span className={cn('font-semibold', s.is_active ? 'text-ink' : 'text-muted')}>{s.is_active ? 'Active' : 'Disabled'}</span>
          <span className="text-faint"> · {s.is_active ? 'Guests can book it' : 'Hidden from guests'}</span>
        </span>
        <Toggle checked={!!s.is_active} onChange={() => onToggle()} label={`Active: ${s.title}`} />
      </label>
    </Card>
  );
}

export default ServiceCard;
