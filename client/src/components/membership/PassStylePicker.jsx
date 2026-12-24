// The host's pass pickers: one family for the program, one colourway per tier.
// Tiles show the real pass art; colours come only from data-pass tokens. Once
// someone joins, the server locks the style and only the chosen tile is shown.
import { Check } from 'lucide-react';
import PassArt from './PassArt';
import { STAMP_ICONS } from '../../utils/braille';
import { PASS_FAMILIES, DEFAULT_FAMILY, colourwayName, passKey } from '../../utils/passStyles';
import '../../styles/pass-tokens.css';

const LOCKED = 'Locked, because someone has joined. Members keep the card they joined with.';
const UNREAD = "We couldn't check if anyone has joined, so this can't be changed right now. Reload to try again.";

// Stamp Club's stamps are not part of PassArt; without them its tile looks blank.
function Stamps({ colourway }) {
  const [Fill, Alt] = STAMP_ICONS[colourway];
  return (
    <span aria-hidden="true" className="absolute inset-y-0 right-0 grid grid-cols-2 content-center gap-1 bg-[var(--pass-strip-bg)] px-2">
      {[Fill, Alt, Alt, Fill].map((Icon, i) => (
        <span key={i} className={`grid h-5 w-5 place-items-center rounded-full ${Icon === Fill ? 'bg-[var(--pass-slot-filled)] text-[var(--pass-slot-filled-fg)]' : 'bg-[var(--pass-slot-open)] text-[var(--pass-slot-open-fg)]'}`}>
          <Icon size={11} fill="currentColor" strokeWidth={0} />
        </span>
      ))}
    </span>
  );
}

function Tile({ family, colourway, name, note, selected, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag {...(onClick && { type: 'button', onClick, 'aria-pressed': selected })}
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-lg border-[3px] bg-white text-left ${selected ? 'border-maroon' : 'border-transparent'} ${onClick ? 'transition-transform duration-150 ease-out hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose active:scale-[0.97]' : ''}`}>
      <span data-pass={passKey(family, colourway)} className="relative isolate block h-16 w-full overflow-hidden bg-[var(--pass-bg)] [&>svg]:absolute [&>svg]:inset-0 [&>svg]:z-0 [&>svg]:h-full [&>svg]:w-full">
        <PassArt family={family} colourway={colourway} />
        {family === 'mascot' && <img alt="" src={`/about/mascot-${colourway}.png`} className="absolute bottom-0 right-2 h-14" />}
        {family === 'stamp' && <Stamps colourway={colourway} />}
      </span>
      {selected && (
        <span aria-hidden="true" className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-maroon text-white">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
      <span className="block px-3 py-2 text-sm font-semibold text-ink">{name}</span>
      {note && <span className="-mt-2 block px-3 pb-2 text-xs text-muted break-words">{note}</span>}
    </Tag>
  );
}

function Picker({ label, hint, locked, unread, value, tiles, onChange }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 text-sm font-semibold text-ink">{label}</legend>
      {/* By available width: a narrow card gets two a row, so no name is cut off. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2">
        {tiles.filter((t) => !locked || t.id === value).map(({ id, ...tile }) => (
          <Tile key={id} {...tile} selected={id === value} onClick={locked ? undefined : () => onChange(id)} />
        ))}
      </div>
      {(locked || hint) && <p className="mb-0 mt-2 text-sm text-muted">{locked ? (unread ? UNREAD : LOCKED) : hint}</p>}
    </fieldset>
  );
}

export function FamilyPicker({ value, onChange, locked, unread }) {
  return (
    <Picker label="Pass style" hint="Every tier's pass uses this style. You can change it until someone joins."
      value={value} onChange={onChange} locked={locked} unread={unread}
      tiles={PASS_FAMILIES.map((f) => ({ id: f.id, name: f.name, family: f.id, colourway: f.colourways[0] }))} />
  );
}

export function ColourPicker({ family, value, onChange, locked, unread, usedBy = {} }) {
  const fam = PASS_FAMILIES.find((f) => f.id === family) || PASS_FAMILIES.find((f) => f.id === DEFAULT_FAMILY);
  return (
    <Picker label="Pass colour" value={value} onChange={onChange} locked={locked} unread={unread}
      tiles={fam.colourways.map((c) => ({
        id: c, name: colourwayName(c), family: fam.id, colourway: c,
        note: usedBy[c] && !locked ? `Also on ${usedBy[c]}` : null,
      }))} />
  );
}
