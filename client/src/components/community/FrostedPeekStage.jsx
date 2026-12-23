import { Lock } from 'lucide-react';

// Stock art and stock words, the same on every locked post. The real photo and text never reach
// the browser, so anyone who strips the blur only finds the joke: "Bahut tez ho rahe ho".
function CosyDesk() {
  return (
    <svg className="mt-gated__art" viewBox="0 0 600 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="490" cy="42" r="52" fill="var(--marigold-100)" opacity=".8" />
      <rect y="128" width="600" height="52" fill="var(--maroon-600)" opacity=".14" />
      <rect x="110" y="68" width="220" height="92" rx="10" fill="var(--mt-white)" opacity=".94" />
      <path d="M220 68v92" stroke="var(--pink-400)" strokeWidth="2" />
      <path d="M131 91h66M241 91h68" stroke="var(--maroon-600)" strokeWidth="7" strokeLinecap="round" opacity=".55" />
      <path d="M131 106h54M131 119h62M241 106h52M241 119h60" stroke="var(--pink-400)" strokeWidth="6" strokeLinecap="round" />
      <rect x="372" y="96" width="46" height="44" rx="8" fill="var(--maroon-600)" opacity=".85" />
      <path d="M418 106c14 0 14 22 0 22" fill="none" stroke="var(--maroon-600)" strokeWidth="5" opacity=".85" />
      <path d="M386 86q4-10 0-18M398 84q4-10 0-18" fill="none" stroke="var(--mt-white)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function FrostedPeekStage({ tierLabel, mediaCount, readMinutes }) {
  const photos = mediaCount > 0;
  return (
    <div className={`mt-gated__stage ${photos ? 'mt-gated__stage--photo' : ''}`}>
      {photos ? (
        <>
          <CosyDesk />
          <img className="mt-gated__joke" src="/images/gated-peek.webp" alt="" width="736" height="413" loading="lazy" decoding="async" />
        </>
      ) : (
        <p className="mt-gated__prose" aria-hidden="true">
          Bahut tez ho rahe ho! The rest of this post is for members, and it was never sent to your
          browser, so there is nothing hiding under this blur. Join to read the real thing.
        </p>
      )}
      <div className="mt-gated__veil">
        <span className="mt-gated__glass">
          <Lock size={14} aria-hidden="true" />
          {/* A long tier name shortens and a phone drops it (the header pill has it), never the counts. */}
          <span className="mt-gated__glass-text">
            {photos && <span className="mt-gated__glass-tier">{tierLabel}</span>}
            {photos && <span className="mt-gated__glass-info mt-gated__glass-sep"> · </span>}
            <span className="mt-gated__glass-info">
              {photos
                ? `${readMinutes} min read · ${mediaCount} ${mediaCount === 1 ? 'photo' : 'photos'}`
                : `Continue reading · ${readMinutes} min`}
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}
