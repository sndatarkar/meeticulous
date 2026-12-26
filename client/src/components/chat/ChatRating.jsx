import CommunityIcon from '../community/CommunityIcons';

// "How did we do?" after a chat: the stickers readers already tap under a blog article
// (BlogEngagement.jsx), worst to best. The place in the list is the score we save, 1 to 5.
const STICKERS = [
  { icon: 'sad', label: 'Missed the mark' },
  { icon: 'question', label: 'Still have a question' },
  { icon: 'okay', label: 'It was okay' },
  { icon: 'like', label: 'Loved it' },
  { icon: 'fire', label: 'On fire' },
];

export default function ChatRating({ onRate, disabled = false }) {
  return (
    <div className="mx-auto w-full max-w-[280px]">
      <div className="flex justify-between">
        {STICKERS.map(({ icon, label }, i) => (
          <button key={icon} type="button" className="mt-bare-action w-11 justify-center" disabled={disabled} title={label}
            aria-label={`${label}, ${i + 1} of 5`} onClick={() => onRate(i + 1)}>
            <CommunityIcon name={icon} active size={32} />
          </button>
        ))}
      </div>
      {/* A phone has no hover to name them: say which end is which. */}
      <div className="flex justify-between text-xs text-muted" aria-hidden="true">
        <span>{STICKERS[0].label}</span>
        <span>{STICKERS[4].label}</span>
      </div>
    </div>
  );
}
