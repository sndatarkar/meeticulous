// Website widget — the booking flow inside a host's own site (public/embed.js
// drops an iframe on /embed/:profileSlug[/:serviceSlug]). App.jsx strips the
// global chrome on /embed/*, and vercel.json lets only /embed/* be framed.
//
// The shell does three things the normal pages don't:
//   1. posts its height to the parent so the iframe grows with the step,
//   2. keeps in-flow navigation inside the frame and opens every other link
//      (profile, Read more, Manage, footer) in a new tab,
//   3. shows "Powered by Meeticulous" unless the host is on Pro (server decides:
//      host.show_branding, expiry-aware). Hidden until known, so Pro never flashes it,
//   4. talks to embed.js: says "ready", takes a guest prefill back, and reports
//      "booking confirmed" (see PREFILL_KEY / postToParent below).
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ServiceBooking from "../ServiceBooking";
import { EeStroke } from "../../components/loaders/MeeticulousLoader";
import HostPageClosed from "../../components/common/HostPageClosed";
import PoweredByMeeticulous from "../../components/common/PoweredByMeeticulous";
import { getHostProfile } from "../../services/api";
import { closedReason } from "../../utils/fetchError";
import { DEFAULT_THEME_COLOR, isValidHex } from "../../utils/themeUtils";
import { formatInrPrice } from "../../components/profile/ProfileIcons";

// Same label the profile service cards use (HostProfile cardPriceLabel).
const priceLabel = (s) => (s.price_on_request ? "On request" : Number(s.price) === 0 ? "Free" : formatInrPrice(s.price));

const inFrame = () => window.parent !== window;
// Messages to the host page carry no guest PII (see ServiceBooking onConfirmed),
// so '*' is fine: the receiver is whichever page framed us.
const postToParent = (msg) => inFrame() && window.parent.postMessage(msg, "*");

// The prefill arrives once per frame, but the frame navigates (list → service),
// so keep it for the frame's session. sessionStorage in a frame is per embedding site.
const PREFILL_KEY = "mt-embed-prefill";
const readPrefill = () => {
  try { return JSON.parse(sessionStorage.getItem(PREFILL_KEY) || "null"); } catch { return null; }
};
// Accept only short strings: this comes from an arbitrary site.
const cleanPrefill = (p) => {
  if (!p || typeof p !== "object") return null;
  const out = {};
  for (const k of ["name", "email", "phone"]) {
    if (typeof p[k] === "string" && p[k].trim() && p[k].length <= 200) out[k] = p[k].trim();
  }
  return Object.keys(out).length ? out : null;
};

function EmbedShell({ children }) {
  const { profileSlug } = useParams();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [prefill, setPrefill] = useState(readPrefill);
  // null = host not loaded yet. Only an explicit false (Pro) hides it for good.
  const [showBranding, setShowBranding] = useState(null);
  const onHostLoaded = useCallback((host) => setShowBranding(host?.show_branding !== false), []);

  useEffect(() => {
    if (!inFrame()) return undefined;
    const onMessage = (e) => {
      if (e.source !== window.parent || e.data?.type !== "meeticulous:prefill") return;
      const p = cleanPrefill(e.data.prefill);
      if (!p) return;
      try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify(p)); } catch { /* storage blocked: still works for this page */ }
      setPrefill(p);
    };
    window.addEventListener("message", onMessage);
    postToParent({ type: "meeticulous:ready" });
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const onConfirmed = useCallback((booking) => postToParent({ type: "meeticulous:booking_confirmed", booking }), []);

  useEffect(() => {
    const el = rootRef.current;
    // Popup / floating modes (embed.js names that frame) give it a fixed size:
    // it scrolls like a normal page, so no height posting and no overflow lock.
    // window.name survives in-frame navigation, unlike a query param.
    if (!el || window.parent === window || window.name === "meeticulous-popup") return undefined;
    // Measure #root, not <html>/<body>: those are at least as tall as the iframe
    // itself, so the frame could grow but never shrink back between steps. #root
    // (not the shell) because it sits ~1px taller, and that sliver shows a scrollbar.
    const root = document.getElementById("root") || el;
    const post = () =>
      // Height only — nothing private — so '*' is fine; embed.js checks the origin.
      window.parent.postMessage({ type: "meeticulous:height", height: Math.ceil(root.getBoundingClientRect().height) }, "*");
    const ro = new ResizeObserver(post);
    ro.observe(el);
    post();
    // The frame sizes itself, so it never needs its own scrollbar — and Chrome
    // leaves a stale one behind after a step grows then settles.
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { ro.disconnect(); html.style.overflow = prevOverflow; };
  }, []);

  const onClickCapture = (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const url = new URL(a.href, window.location.href);
    if (!url.protocol.startsWith("http")) return; // mailto:, tel:
    if (url.origin === window.location.origin && url.pathname.startsWith("/embed/")) return;
    e.preventDefault(); // capture runs first, so react-router's Link skips its navigate
    if (url.origin === window.location.origin && url.pathname.replace(/\/+$/, "") === `/${profileSlug}`) {
      navigate(`/embed/${profileSlug}`); // "Back" from a service → the widget's list
      return;
    }
    window.open(url.href, "_blank", "noopener");
  };

  return (
    // min-h-screen inside ServiceBooking would pin the frame to its own height.
    <div ref={rootRef} onClickCapture={onClickCapture} className="[&_.min-h-screen]:min-h-0">
      {typeof children === "function" ? children({ prefill, onConfirmed, onHostLoaded }) : children}
      {showBranding && (
        <div className="pb-4">
          <PoweredByMeeticulous />
        </div>
      )}
    </div>
  );
}

function EmbedServiceList({ onHostLoaded }) {
  const { profileSlug } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, host: null, services: [] });

  useEffect(() => {
    let alive = true;
    getHostProfile(profileSlug)
      .then(({ data }) => {
        if (!alive) return;
        if (data.redirect && data.username) return navigate(`/embed/${data.username}`, { replace: true });
        setState({ loading: false, host: data.host, services: data.services || [] });
        onHostLoaded(data.host);
      })
      .catch((err) => alive && setState({ loading: false, host: null, services: [], closed: closedReason(err) }));
    return () => { alive = false; };
  }, [profileSlug, navigate, onHostLoaded]);

  if (state.loading) return <div className="grid place-items-center py-20"><EeStroke label="Loading booking page" /></div>;
  if (state.closed) return <HostPageClosed code={state.closed} />;
  if (!state.host) return <p className="py-16 text-center text-sm text-muted">This booking page isn't available.</p>;

  const { host, services } = state;
  const tc = isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 flex-shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: `${tc}18`, color: tc }}>
          {host.profile_image
            ? <img src={host.profile_image} alt={host.name} className="h-full w-full object-cover" />
            : <span className="font-bold">{host.name?.charAt(0)?.toUpperCase()}</span>}
        </div>
        <div className="min-w-0">
          <div className="truncate font-display text-lg font-extrabold text-ink">{host.name}</div>
          <div className="text-sm text-muted">Pick a session to book</div>
        </div>
      </div>

      {services.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">No sessions are open for booking right now.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {services.map((s) => (
            <li key={s.id}>
              <Link
                to={`/embed/${profileSlug}/${s.slug}`}
                className="flex items-center justify-between gap-4 rounded-xl border-2 border-[color:var(--color-line)] bg-white p-4 hover:no-underline focus-visible:outline focus-visible:outline-2"
                style={{ outlineColor: tc }}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-ink">{s.title}</div>
                  <div className="mt-0.5 text-sm text-muted">
                    {s.duration} min · {s.meeting_mode === "offline" ? "In-person" : "Online"}
                  </div>
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <span className="font-display font-extrabold" style={{ color: tc }}>{priceLabel(s)}</span>
                  <span className="rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ background: tc }}>Book</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EmbedList() {
  return <EmbedShell>{({ onHostLoaded }) => <EmbedServiceList onHostLoaded={onHostLoaded} />}</EmbedShell>;
}

export function EmbedService() {
  return <EmbedShell>{(props) => <ServiceBooking {...props} embedded />}</EmbedShell>;
}
