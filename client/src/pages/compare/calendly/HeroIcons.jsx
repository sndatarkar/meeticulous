// Our own icons for the three hero tabs (founder, 2026-12-24: not Lucide). Dashboard-glyph
// grammar: rounded bodies, 2px round stroke on 24px, one small detail. The outline takes the
// text colour; `detail` is a token that suits the ground it sits on. The open tab's detail is
// the bright one, the others stay quiet. Rules: design-system/readme.md, Iconography.

function Glyph({ size = 24, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/* A phone with the payment already ticked. */
export function PaidPhone({ size, detail = 'var(--mt-rose)' }) {
  return (
    <Glyph size={size}>
      <path d="M13 2.5H9.5a4 4 0 0 0-4 4v11a4 4 0 0 0 4 4h5a4 4 0 0 0 4-4V9" />
      <path d="m9 13 2.2 2.2 4-4.4" />
      <path d="M10.75 18.4h2.5" stroke={detail} />
      <circle cx="18" cy="4.6" r="2.4" fill={detail} stroke="none" />
    </Glyph>
  );
}

/* A price tag in rupees. */
export function RupeeTag({ size, detail = 'var(--mt-rose)' }) {
  return (
    <Glyph size={size}>
      <path d="M10.2 2.1a3 3 0 0 1 3.6 0l4.9 3.6A3.2 3.2 0 0 1 20 8.3V19a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8.3a3.2 3.2 0 0 1 1.3-2.6Z" />
      <circle cx="12" cy="6.2" r="1.6" fill={detail} stroke="none" />
      <path strokeWidth="1.8" d="M8.7 10.7h6.6M8.7 13.2h6.6M13.5 18.9l-4.8-3.3h1.3c3.7 0 3.7-4.9 0-4.9" />
    </Glyph>
  );
}

/* The dashboard's gift box, with its detail on the front. */
export function GiftBox({ size, detail = 'var(--mt-rose)' }) {
  return (
    <Glyph size={size}>
      <rect x="3.5" y="7.5" width="17" height="4.5" rx="1.9" />
      <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
      <path d="M12 7.5H8.75a2.25 2.25 0 1 1 0-4.5C11 3 12 7.5 12 7.5Zm0 0h3.25a2.25 2.25 0 1 0 0-4.5C13 3 12 7.5 12 7.5Z" />
      <circle cx="12" cy="16.4" r="2" fill={detail} stroke="none" />
    </Glyph>
  );
}
