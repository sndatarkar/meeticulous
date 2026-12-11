// Illustration behind a member pass, per family + colourway. Every fill is a
// pass token (--pass-art-*), so colours live in pass-tokens.css only.
// Shapes follow designs/member-pass-cards (viewBox 428×270, the card's ratio).
const f = (n) => ({ fill: `var(--pass-art-${n})` });

function Groovy() {
  return (
    <g>
      <path d="M140 -14 C200 44 275 8 345 48 C395 76 420 20 448 36 L448 280 L180 280 C130 210 190 156 135 126 C85 98 115 26 140 -14 Z" style={f(1)} />
      <path d="M220 -10 C252 24 298 30 318 -10 Z" style={f(4)} />
      <g style={{ stroke: 'var(--pass-art-5)' }} strokeWidth="2.4" strokeLinecap="round">
        <path d="M246 4 l10 10 M270 2 l-6 12 M290 4 l10 8" />
      </g>
      <path d="M276 58 C316 38 364 74 344 116 C326 156 266 142 256 106 C248 78 256 68 276 58 Z" style={f(2)} />
      <path d="M298 176 C352 154 416 184 406 236 C398 276 298 272 276 232 C264 208 276 186 298 176 Z" style={f(3)} />
      <path d="M196 86 C248 58 282 118 352 134 C398 144 404 192 342 198 C278 204 256 162 204 162 C164 162 164 106 196 86 Z" style={f(6)} />
      <path d="M368 22 C402 30 426 88 442 122 L442 10 Z" style={f(7)} />
    </g>
  );
}

const STAR = 'l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 z';
const MASCOT_ART = {
  ankur: (
    <>
      <circle cx="348" cy="184" r="122" style={f(1)} />
      <path d={`M276 48 ${STAR}`} style={f(2)} />
    </>
  ),
  pal: (
    <>
      <path d="M254 270 A94 94 0 0 1 442 270 Z" style={f(1)} />
      <circle cx="288" cy="66" r="20" fill="none" style={{ stroke: 'var(--pass-art-2)' }} strokeWidth="6" />
    </>
  ),
  rupy: (
    <>
      <path d="M248 270 L248 176 A96 96 0 0 1 440 176 L440 270 Z" style={f(1)} />
      <path d="M264 138 L406 154 A74 74 0 0 1 264 138 Z" style={f(2)} />
    </>
  ),
  tara: (
    <>
      <path d="M236 18 L346 -10 L428 110 L298 152 Z" style={f(1)} />
      <path d="M266 140 L428 96 L428 270 L238 270 Z" style={f(2)} />
      <path d={`M276 52 ${STAR}`} style={f(3)} />
    </>
  ),
};

// Tier-page hero: one big shape anchored to the right edge, running down to the
// price card and a little behind the mascot (Tara's layout, which already does this).
const MASCOT_HERO_ART = {
  ankur: (
    <>
      <path d="M222 -10 C262 40 196 104 238 156 C276 198 226 236 216 280 L440 280 L440 -10 Z" style={{ fill: 'var(--pass-mascot-bg)' }} />
      <path d={`M322 34 ${STAR}`} style={f(2)} />
    </>
  ),
  pal: <path d="M206 280 C206 204 254 192 248 132 C242 84 300 30 440 36 L440 280 Z" style={f(1)} />,
  rupy: (
    <>
      <path d="M240 34 L440 -10 L440 280 L262 280 Z" style={f(1)} />
      <path d="M262 122 L440 96 L440 124 L266 146 Z" style={f(2)} />
    </>
  ),
};

const STAMP_ART = {
  emerald: <circle cx="220" cy="240" r="92" style={f(1)} />,
  mustard: <circle cx="242" cy="246" r="84" style={f(1)} />,
  cobalt: <path d="M180 270 A92 92 0 0 1 320 270 Z" style={f(1)} />,
  vip: <circle cx="240" cy="240" r="94" style={f(1)} />,
};

export default function PassArt({ family, colourway, hero = false }) {
  const art = family === 'groovy' ? <Groovy />
    : family === 'mascot' ? ((hero && MASCOT_HERO_ART[colourway]) || MASCOT_ART[colourway])
      : STAMP_ART[colourway];
  return (
    <svg className="mpass-art" viewBox="0 0 428 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
