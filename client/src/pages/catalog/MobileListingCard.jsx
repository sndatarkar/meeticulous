import { Ban, Check, Copy, ExternalLink, Trash2 } from 'lucide-react';
import { Card, StatusBadge, cn } from '../../components/dashboard/ui';

export default function MobileListingCard({ item, price, publicUrl, onEdit, onDuplicate, onToggle, onDelete, children }) {
  return (
    <Card className={cn(!item.is_active && 'opacity-70')}>
      <button
        type="button"
        onClick={onEdit}
        className="flex w-full items-start gap-3 text-left"
      >
        {item.thumbnail_url
          ? <img src={item.thumbnail_url} alt="" className="h-12 w-12 flex-shrink-0 rounded-lg object-cover" />
          : <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-blush text-sm font-bold text-ink/30">{(item.title || '?').charAt(0).toUpperCase()}</div>}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-semibold text-ink">{item.title}</p>
            <StatusBadge status={item.is_active ? "active" : "disabled"} label={item.is_active ? "Active" : "Disabled"} />
          </div>
          {(item.short_description || item.description) && (
            <p className="mt-0.5 truncate text-xs text-ink/40">{item.short_description || item.description}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
            <span className="font-semibold text-primary">{price}</span>
                {children}
          </div>
        </div>
      </button>

      {/* Secondary actions (tap the card to edit). Delete sits apart. */}
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-maroon/5 pt-3">
        {publicUrl && item.is_active && (
          <a href={publicUrl} target="_blank" rel="noreferrer"
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-maroon/10 px-3 text-sm font-medium text-muted hover:bg-blush/40 active:bg-blush">
            <ExternalLink size={16} /> View public page
          </a>
        )}
        <button onClick={onDuplicate}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-maroon/10 px-3 text-sm font-medium text-ink hover:bg-blush/40 active:bg-blush">
          <Copy size={16} /> Duplicate
        </button>
        <button onClick={onToggle}
          className={cn('inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium', item.is_active ? 'border-rose/30 text-rose-700 hover:bg-rose/10 active:bg-rose/20' : 'border-c-emerald/30 text-c-emerald hover:bg-c-emerald/10 active:bg-c-emerald/20')}>
          {item.is_active ? <Ban size={16} /> : <Check size={16} />} {item.is_active ? 'Disable' : 'Enable'}
        </button>
        <button onClick={onDelete}
          className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-rose/30 px-3 text-sm font-medium text-rose-700 hover:bg-rose/10 active:bg-rose/20">
          <Trash2 size={16} /> Delete
        </button>
      </div>
    </Card>
  );
}
