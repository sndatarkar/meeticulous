import { useOtpCooldown } from "../components/ui/OtpVerification";
import OtpSlots from "../components/common/OtpSlots";
import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Lock, MapPin, ReceiptText, Video } from "lucide-react";
import {
  getServiceBySlug,
  sendOtp,
  verifyOtp,
  createBooking,
  getBookedSlots,
  getAvailableSlots,
  createPaymentOrder,
  verifyPayment,
  getHostReviews,
  invoiceUrl,
  validateCoupon,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { analytics, EVENTS, gaClientId } from "../services/analytics";
import useUtm from "../hooks/useUtm";
import toast from "react-hot-toast";
import { DEFAULT_THEME_COLOR, isValidHex, applyProfileTheme } from "../utils/themeUtils";
import { downloadReceipt } from "../utils/receipt";
import { fireCelebration } from "../utils/celebration";
import loadRazorpay from "../utils/loadRazorpay";
import { SlotPulse } from "../components/loaders/MeeticulousLoader";
import ServerRoomMascot, { MASCOT_META } from "../components/loaders/ServerRoomMascot";
import SwipeToPay from "../components/checkout/SwipeToPay";
import CheckoutFrame, { CheckoutButton, useCheckoutWide } from "../components/checkout/CheckoutFrame";
import CheckoutSheet from "../components/checkout/CheckoutSheet";
import { cancellationSegments } from "../lib/cancellationPolicy";
import CancellationPolicyNote from "../components/booking/CancellationPolicyNote";
import BillingStateInput from "../components/ui/BillingStateInput";
import { toastError } from '../utils/toastError';
import { slotPartsInTz } from '../utils/slotDeepLink';
import firstNameOf from "../utils/firstName";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 864e5;
const WEEKS = 5; // the calendar shows five weeks from this one, so past days never fill it
const AUTO_PICK_DAYS = 35; // how far ahead we look for the first open day
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Build a Google Calendar "add event" URL from a UTC start ISO + duration (min).
const googleCalUrl = ({ title, details, location, startISO, durationMin }) => {
  const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(startISO);
  const end = new Date(start.getTime() + durationMin * 60000);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: title || "Booking",
    dates: `${fmt(start)}/${fmt(end)}`,
    details: details || "",
    location: location || "",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
};

// Generate a downloadable .ics blob URL for a single event.
const buildICS = ({ title, details, location, startISO, durationMin, uid }) => {
  const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(startISO);
  const end = new Date(start.getTime() + durationMin * 60000);
  const esc = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Meeticulous//Booking//EN",
    "BEGIN:VEVENT", `UID:${uid || fmt(start)}@meeticulous.com`, `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details)}`, `LOCATION:${esc(location)}`, "END:VEVENT", "END:VCALENDAR",
  ];
  return URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
};

// BUG-13 fix: convert a wall-clock time in the host's timezone to UTC
// Uses only the built-in Intl API — no external library needed.
const wallClockToUTC = (year, month, day, hour, minute, tz) => {
  // Step 1: treat the target time as if it were UTC to get a reference Date
  const fakeUTC = new Date(Date.UTC(year, month, day, hour, minute, 0));
  // Step 2: find what wall-clock time that UTC instant shows in `tz`
  const tzStr = fakeUTC.toLocaleString("sv", { timeZone: tz }); // "YYYY-MM-DD HH:MM:SS"
  const inTz = new Date(tzStr.replace(" ", "T") + "Z");
  // Step 3: the offset = fakeUTC − inTz
  const offsetMs = fakeUTC.getTime() - inTz.getTime();
  // Step 4: apply offset to get the true UTC instant
  return new Date(fakeUTC.getTime() + offsetMs).toISOString();
};

// Labour-illusion: a short screen between paying and the booked view. Each job is a slot
// owned by one of the four mascots (BRAND_RULES: Rupy = money, Pal = bookings, Ankur =
// growth/sending, Tara = calendar and insights). A slot is empty while it waits, open
// (blush) while its mascot works, and booked (host colour + pink dot) when done. It
// doubles as cover for the payment check running underneath.
const FINALIZE_JOBS = [
  { agent: "rupy", doing: "Rupy is checking your payment", done: "Payment received", paidOnly: true },
  { agent: "pal", doing: "Pal is holding your slot", done: "Your slot is held" },
  { agent: "ankur", doing: "Ankur is sending your confirmation", done: "Confirmation sent" },
  { agent: "tara", doing: "Tara is adding it to your calendar", done: "Calendar invite ready" },
];

const FinalizingScreen = ({ isPaid, task, onDone }) => {
  const jobs = FINALIZE_JOBS.filter((j) => isPaid || !j.paidOnly);
  const [active, setActive] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const STEP_MS = 700;
    const timers = jobs.map((_, i) =>
      setTimeout(() => { if (!cancelled) setActive(i + 1); }, (i + 1) * STEP_MS),
    );
    // The animation doubles as cover for the background work (e.g. payment
    // verify). Reveal only once BOTH the min animation time and the task settle.
    const minDelay = new Promise((res) => {
      timers.push(setTimeout(res, jobs.length * STEP_MS + 300));
    });
    const work = task || Promise.resolve({ ok: true });
    Promise.all([work, minDelay]).then(([result]) => {
      if (!cancelled) onDone(result || { ok: true });
    });
    return () => { cancelled = true; timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const now = jobs[Math.min(active, jobs.length - 1)];
  return (
    <div className="ck-crew" role="status" aria-live="polite">
      <h2>Locking in your booking</h2>
      <p className="ck-sub">{active < jobs.length ? `${now.doing}…` : "All done. Opening your booking…"}</p>
      <ol className="ck-crew__slots">
        {jobs.map((j, i) => {
          const state = i < active ? "done" : i === active ? "work" : "wait";
          return (
            <li key={j.agent} className={`ck-crew__slot is-${state}`}>
              <ServerRoomMascot agent={j.agent} size={56} expression={state === "done" ? "excited" : "happy"} withShadow={false} />
              <span className="ck-crew__text">
                <b>{MASCOT_META[j.agent].name}</b>
                <span>{state === "done" ? j.done : state === "work" ? "Working on it" : "Up next"}</span>
              </span>
              {state === "work" && <i className="ck-crew__bar" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      <p className="ck-crew__count">{Math.min(active, jobs.length)} of {jobs.length} done</p>
    </div>
  );
};

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Country dial codes offered on the phone field (India default).
const DIAL_CODES = ["+91", "+1", "+44", "+971"];

// "+91 98765 43210" → its dial code and the number without it (no code: as written).
const splitPhone = (value) => {
  const raw = String(value || "").replace(/[^\d+]/g, "");
  const code = DIAL_CODES.find((c) => raw.startsWith(c));
  return { code, number: code ? raw.slice(code.length) : raw.replace(/^\+/, "") };
};

// One form field: label, an underline that takes the host's colour on focus (never a
// box), then the hint or the error.
const Field = ({ id, label, error, hint, ok = false, wideRow = false, children }) => (
  <div className={`ck-field${wideRow ? " ck-wide" : ""}${error ? " ck-field--bad" : ok ? " ck-field--ok" : ""}`}>
    <label htmlFor={id}>{label}</label>
    <div className="ck-line">{children}</div>
    {(error || hint) && <p id={`${id}-hint`} className="ck-hint" role={error ? "alert" : undefined}>{error || hint}</p>}
  </div>
);

// Props are only used by the website widget (pages/embed/EmbedBooking.jsx):
//   prefill      { name, email, phone } from the host's page — fills EMPTY fields only
//   onConfirmed  called once with a PII-free summary when the booking is confirmed
//   onHostLoaded called with the public host (the widget reads host.show_branding)
//   embedded     lays the checkout out for an iframe that grows with its content
const ServiceBooking = ({ prefill = null, onConfirmed = null, onHostLoaded = null, embedded = false } = {}) => {
  const { profileSlug, serviceSlug } = useParams();
  const { user } = useAuth();
  // Raw flag map (fail-closed): don't show promo UI speculatively before flags load.
  const { flags: featureFlagMap } = useFeatureFlags();
  const couponsEnabled = featureFlagMap.coupons === true;

  const [host, setHost] = useState(null);
  const [service, setService] = useState(null);
  // Admin-editable booking charge (platform fee + GST), from the server so the
  // summary always matches what Razorpay charges. Defaults until fetched.
  const [fees, setFees] = useState({ bookingFee: 0, platformFee: 0, gstRate: 0.18, feeOnly: true });
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState("time"); // 'time'|'details'|'otp'(guest only)|'payment'|'confirmed'

  const wide = useCheckoutWide();
  const [weekOffset, setWeekOffset] = useState(0); // weeks the calendar is moved ahead
  const [monthOpen, setMonthOpen] = useState(false);   // phone: the full calendar sheet
  const [policyOpen, setPolicyOpen] = useState(false); // the refund policy sheet
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [bookedSlots, setBookedSlots] = useState([]);
  // Server-computed availability (working hours − bookings − Google busy −
  // blocked dates). null → fall back to the legacy client-side computation.
  const [serverSlots, setServerSlots] = useState(null);
  // True when the host's Google Calendar could not be checked for this date
  // (Google outage, no cache) — shown as a soft warning, booking still allowed.
  const [calendarUnverified, setCalendarUnverified] = useState(false);

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(() => splitPhone(user?.phone).number);
  const [dialCode, setDialCode] = useState(() => splitPhone(user?.phone).code || "+91"); // India default; USA/UK/UAE also offered
  // Full E.164-ish number actually sent (India: backend still normalizes to last-10).
  const fullPhone = `${dialCode}${phone.replace(/\D/g, "")}`;
  const [notes, setNotes] = useState("");
  // Coupon (v3.204, `coupons` flag). appliedCoupon = { code, discount } once validated.
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [billing, setBilling] = useState({
    name: user?.billing_details?.name || "",
    address: user?.billing_details?.address || "",
    state: user?.billing_details?.state || "",
    state_code: user?.billing_details?.state_code || "",
    gstin: user?.billing_details?.gstin || "",
    pan: user?.billing_details?.pan || "",
  });
  const [showBilling, setShowBilling] = useState(false); // reveal optional billing address / GSTIN / notes
  const [errors, setErrors] = useState({}); // details form: { name, email, phone, state }
  const clearError = (key) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  const [resendIn, setResendIn] = useOtpCooldown();
  const [invoiceRef, setInvoiceRef] = useState(null); // {id, token}

  const [otp, setOtp] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  // Where send-otp actually delivered the code. WhatsApp only when the server says
  // a live provider took it; otherwise email (also the default for older servers).
  const [otpViaWhatsApp, setOtpViaWhatsApp] = useState(false);
  const verifyingRef = useRef(false); // in-flight guard (auto-submit + button)
  const autoTriedRef = useRef("");     // last code auto-submitted — stops re-fire loop
  const [verifying, setVerifying] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  // What the payment step says: 'opening' | 'closed' (window closed or failed) |
  // 'review' (the server's total differs from the one shown) | 'gone' (slot taken).
  const [payState, setPayState] = useState("opening");
  const utm = useUtm(); // first-touch ad attribution → carried into the paid conversion event
  const [slotsDate, setSlotsDate] = useState(null); // the selectedDate the loaded slots belong to
  const [slotsLoading, setSlotsLoading] = useState(false); // skeleton while slots fetch
  const [finalizing, setFinalizing] = useState(false);     // labour-illusion screen
  const [payError, setPayError] = useState(null);          // {type:'server'|'network'} after verify fail
  const finalizeTaskRef = useRef(null); // optional promise the finalize screen awaits

  // Labour-illusion: show the "wrapping up" screen, then reveal the confirmed view.
  // `task` (optional) is a promise the screen awaits before revealing — it must
  // resolve to { ok: true } on success or { ok: false, error } on failure, and
  // must never reject. The animation doubles as cover for that work so the
  // transition feels instant instead of waiting on a network round-trip.
  const triggerFinalize = (_msg, task = null) => {
    finalizeTaskRef.current = task;
    setPayError(null);
    setFinalizing(true);
  };
  const completeFinalize = (result) => {
    setFinalizing(false);
    finalizeTaskRef.current = null;
    if (result && result.ok === false) {
      // Payment verify failed. Distinguish a genuine server rejection from a
      // network/timeout (where the payment may actually have been captured).
      const isNetwork = !result.error?.response;
      setPayError({ type: isNetwork ? "network" : "server" });
      return;
    }
    setStep("confirmed"); // the booked screen says it; no toast on top of it
  };

  // Funnel: the payment step rendered. Razorpay opens by itself right after, so
  // checkout_started normally follows at once; a gap between the two means the
  // gateway could not open (or the total had changed and the guest left).
  useEffect(() => {
    if (step !== "payment") return;
    analytics.track(EVENTS.BOOKING_PAYMENT_SHOWN, {
      booking_id: confirmation?.id, service_id: service?.id, host_id: host?.id,
      value: Number(confirmation?.customer_total) || 0, currency: "INR",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Brand confetti once the booking lands (reduced-motion safe inside).
  useEffect(() => {
    if (step === "confirmed") fireCelebration();
  }, [step]);

  // Website widget: tell the host's page the booking is done (conversion tracking,
  // thank-you redirect). No guest name/email/phone and no manage token in it.
  const confirmedSent = useRef(false);
  useEffect(() => {
    if (step !== "confirmed" || !onConfirmed || confirmedSent.current || !service) return;
    confirmedSent.current = true;
    onConfirmed({
      booking_id: confirmation?.id || null,
      service: service.slug,
      service_title: service.title,
      scheduled_at: confirmation?.scheduled_at || null,
      duration: service.duration,
      amount: Number(confirmation?.customer_total) || 0,
      currency: "INR",
    });
  }, [step, onConfirmed, confirmation, service]);

  // Website widget: details the host's page already knows. Never overwrites what
  // the guest (or their signed-in account) already filled.
  useEffect(() => {
    if (!prefill) return;
    if (prefill.name) {
      setName((v) => v || prefill.name.trim());
    }
    if (prefill.email) setEmail((v) => v || prefill.email);
    if (prefill.phone) {
      const { code, number } = splitPhone(prefill.phone);
      setPhone((v) => {
        if (v) return v;
        if (code) setDialCode(code);
        return number;
      });
    }
  }, [prefill]);

  useEffect(() => {
    const fetchService = async () => {
      try {
        const { data } = await getServiceBySlug(profileSlug, serviceSlug);
        setHost(data.host);
        onHostLoaded?.(data.host);
        setService(data.service);
        setAvailability(data.availability);
        setFees({
          bookingFee:  Number(data.bookingFee ?? 0),
          platformFee: Number(data.platformFee ?? 0),
          gstRate:     Number(data.gstRate ?? 0.18),
          // Interim fee-only mode: a ₹0 service still pays the booking fee.
          feeOnly:     data.feeOnly ?? true,
        });
        // Section 1: host-level rating for the profile card (hidden when 0)
        try {
          const username = data.host?.username || profileSlug;
          const { data: rv } = await getHostReviews(username);
          setHost((h) => h ? { ...h, review_avg: rv?.avg ?? 0, review_count: rv?.count ?? 0 } : h);
        } catch { /* no reviews → row stays hidden */ }
        // SEO — update page title
        if (data.service?.title) {
          document.title = `Book ${data.service.title}${data.host?.name ? ` with ${data.host.name}` : ''} | Meeticulous`;
        }
        analytics.track(EVENTS.SERVICE_VIEWED, {
          service_id: data.service?.id,
          host_id: data.host?.id,
          price: Number(data.service?.price) || 0,
        });
      } catch {
        toast.error("Service not found");
      } finally {
        setLoading(false);
      }
    };
    fetchService();
  }, [profileSlug, serviceSlug]);

  // Fetch availability when the date changes. Prefer the server-computed
  // slot list (knows about Google Calendar busy times + blocked dates);
  // fall back to booked-slots + local computation if the endpoint is missing
  // (deploy skew) or errors.
  useEffect(() => {
    if (!selectedDate || !host) return;
    const d = selectedDate;
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setServerSlots(null);
    setCalendarUnverified(false);
    setSlotsLoading(true);
    setSlotsDate(null);
    let cancelled = false;
    const tasks = [];
    if (service?.id) {
      tasks.push(
        getAvailableSlots(host.id, service.id, dateStr)
          .then(({ data }) => {
            if (cancelled) return;
            setServerSlots(Array.isArray(data?.slots) ? data.slots : null);
            setCalendarUnverified(!!data?.calendarUnverified);
          })
          .catch(() => { if (!cancelled) setServerSlots(null); }),
      );
    }
    tasks.push(
      getBookedSlots(host.id, dateStr)
        .then(({ data }) => { if (!cancelled) setBookedSlots(data || []); })
        .catch(() => { if (!cancelled) setBookedSlots([]); }),
    );
    Promise.allSettled(tasks).then(() => {
      if (cancelled) return;
      setSlotsLoading(false);
      setSlotsDate(d);
    });
    return () => { cancelled = true; };
    // By id: the host object is replaced when its reviews arrive, and that must not
    // reload the times under the guest's finger (the slot they tapped would vanish).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, host?.id, service?.id]);

  // Per-host theme → CSS vars (--profile-accent etc.) for the whole flow
  useEffect(() => {
    if (host) {
      const color = isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;
      applyProfileTheme(document.documentElement, color);
    }
  }, [host]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isDateSelectable = (d) => {
    if (d < today) return false;
    // Whole days off. The server sends plain "YYYY-MM-DD" strings here (it strips
    // part-day blocks and reasons); an object entry is read defensively, and only a
    // whole-day one greys the date. Part-day time off is enforced in the slot list.
    const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (Array.isArray(availability?.blocked_dates) &&
        availability.blocked_dates.some((b) => (typeof b === "string" ? b.slice(0, 10) === dStr : b?.date === dStr && !(b.from && b.to)))) return false;
    if (!availability?.weekly_schedule) return true;
    const name = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ][d.getDay()];
    const s = availability.weekly_schedule[name];
    return s && s.length > 0;
  };
  // autoModeRef: while true we're still auto-navigating to the first day with
  // open times. Any manual pick (a day or a slot) turns it off for good.
  const autoModeRef = useRef(true);
  const stripRef = useRef(null);
  // Keep the picked day in view: in the phone's strip, and in the calendar's five weeks.
  useEffect(() => {
    if (!selectedDate) return;
    const week = Math.floor(Math.round((selectedDate - addDays(today, -today.getDay())) / DAY_MS) / 7);
    setWeekOffset((w) => (week >= w && week < w + WEEKS ? w : Math.floor(week / 4) * 4));
    const el = stripRef.current?.querySelector('[aria-pressed="true"]');
    if (el) stripRef.current.scrollLeft = Math.max(0, el.offsetLeft - 86);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, step, wide, loading]);
  const selectDate = (day) => {
    if (!isDateSelectable(day)) return;
    autoModeRef.current = false;
    setSelectedDate(day);
    setSelectedTime("");
    setMonthOpen(false);
  };

  // Community slot drop (?slot=<UTC ISO>): pre-pick that day, and once its real open
  // times load, pick the time and go straight to details. If the slot is gone (booked,
  // past, outside hours) the guest stays on that day's times with a note. The server
  // still re-checks availability and price when the booking is made.
  const [searchParams] = useSearchParams();
  const slotParam = searchParams.get("slot");
  const deepSlotRef = useRef(null); // { time, done } while a deep link is pending
  useEffect(() => {
    if (!slotParam || !host || !availability || deepSlotRef.current) return;
    const p = slotPartsInTz(slotParam, availability.timezone || "Asia/Kolkata");
    if (!p) return;
    const target = new Date(p.year, p.month, p.day);
    if (target < today) return; // a past slot: ignore, normal flow
    deepSlotRef.current = { time: p.time };
    autoPickedRef.current = true;  // don't let the first-open-day auto-pick override it
    autoModeRef.current = false;   // nor the skip-empty-days walk
    setSelectedDate(target);
  }, [slotParam, host, availability]);
  useEffect(() => {
    const pending = deepSlotRef.current;
    if (!pending || pending.done || !selectedDate) return;
    // Wait until THIS day's slots have loaded. Don't wait to see slotsLoading turn true
    // first: React can batch its start and finish into one render, and we'd wait forever.
    if (slotsLoading || slotsDate !== selectedDate) return;
    pending.done = true;
    const slots = serverSlots ?? getTimeSlots();
    if (slots.includes(pending.time)) {
      setSelectedTime(pending.time);
      analytics.track(EVENTS.BOOKING_SLOT_PICKED, { service_id: service?.id, host_id: host?.id, source: "community_slot" });
      analytics.track(EVENTS.BOOKING_STARTED, {
        service_id: service?.id, host_id: host?.id, price: Number(service?.price) || 0, source: "community_slot",
      });
      setStep("details");
    } else {
      toast("That slot isn't open any more — here are the other times that day.");
    }
  }, [slotsLoading, slotsDate, serverSlots, selectedDate]);

  // The first schedule-selectable day from `from` on, within the next five weeks.
  const nextOpenDay = (from) => {
    for (let d = from; d - today < AUTO_PICK_DAYS * DAY_MS; d = addDays(d, 1)) {
      if (isDateSelectable(d)) return d;
    }
    return null;
  };

  // Auto-pick the first schedule-selectable day (today onward) once the service
  // loads, so the guest lands on open times without clicking. None in the next five
  // weeks: leave unselected (guest browses forward).
  const autoPickedRef = useRef(false);
  useEffect(() => {
    if (autoPickedRef.current || !host || selectedDate) return;
    autoPickedRef.current = true;
    setSelectedDate(nextOpenDay(today));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, availability, selectedDate]);

  // A schedule-selectable day can still have zero open times (today's slots all
  // passed, or a fully-booked day). While auto-navigating, skip forward to the
  // next day that actually has slots; if none is left, clear the selection.
  useEffect(() => {
    if (!autoModeRef.current || slotsLoading || !selectedDate || slotsDate !== selectedDate) return;
    const slots = serverSlots ?? getTimeSlots();
    if (slots.length > 0) return; // landed on a day with open times
    const next = nextOpenDay(addDays(selectedDate, 1));
    if (!next) autoModeRef.current = false; // show the empty state
    setSelectedDate(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsLoading, slotsDate, serverSlots, selectedDate]);

  // Task 4: host timezone label
  const hostTz = availability?.timezone || "Asia/Kolkata";
  const tzAbbr = (() => {
    try {
      return (
        new Intl.DateTimeFormat("en", {
          timeZone: hostTz,
          timeZoneName: "short",
        })
          .formatToParts(new Date())
          .find((p) => p.type === "timeZoneName")?.value || hostTz
      );
    } catch {
      return hostTz;
    }
  })();

  // Generate time slots: exclude past times (today), booked slots, and grace-period windows
  const getTimeSlots = () => {
    if (!selectedDate || !availability?.weekly_schedule) return [];
    const name = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ][selectedDate.getDay()];
    const daySlots = availability.weekly_schedule[name] || [];
    const bufferMin = availability.buffer_minutes || 0;
    const svcDuration = service?.duration || 30;
    const svcGrace = service?.grace_period_minutes ?? 10;
    const stepMin = svcDuration + bufferMin;
    const slots = [];

    // For today, track current time so we don't show past slots
    const now = new Date();
    const isToday =
      selectedDate.getFullYear() === now.getFullYear() &&
      selectedDate.getMonth() === now.getMonth() &&
      selectedDate.getDate() === now.getDate();
    // Add a small buffer (1 min) so a slot exactly at "now" is already excluded
    const nowMin = isToday ? now.getHours() * 60 + now.getMinutes() + 1 : 0;

    for (const { start, end } of daySlots) {
      const [sh, sm] = start.split(":").map(Number);
      const [eh, em] = end.split(":").map(Number);
      let cur = sh * 60 + sm;
      const endMin = eh * 60 + em;

      while (cur + svcDuration <= endMin) {
        const h = Math.floor(cur / 60),
          m = cur % 60;

        // Skip slots in the past for today
        if (isToday && cur < nowMin) {
          cur += stepMin;
          continue;
        }

        const tStr = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
        const sStart = new Date(
          selectedDate.getFullYear(),
          selectedDate.getMonth(),
          selectedDate.getDate(),
          h,
          m,
        );
        const sEnd = new Date(sStart.getTime() + svcDuration * 60000);

        // Block if slot overlaps with any existing booking's grace window
        const isBlocked = bookedSlots.some((b) => {
          const bS = new Date(b.scheduled_at);
          const bGrace = b.services?.grace_period_minutes ?? 10;
          const bE = new Date(
            bS.getTime() + (b.services?.duration || 30) * 60000,
          );
          // Slot is blocked if it falls within [bS - bGrace, bE + bGrace]
          return (
            sStart < new Date(bE.getTime() + bGrace * 60000) &&
            sEnd > new Date(bS.getTime() - bGrace * 60000)
          );
        });

        // Also block if any existing booking falls within this slot's grace window
        const graceClearsExisting = bookedSlots.some((b) => {
          const bS = new Date(b.scheduled_at);
          const bE = new Date(
            bS.getTime() + (b.services?.duration || 30) * 60000,
          );
          return (
            bS < new Date(sEnd.getTime() + svcGrace * 60000) &&
            bE > new Date(sStart.getTime() - svcGrace * 60000)
          );
        });

        if (!isBlocked && !graceClearsExisting) slots.push(tStr);
        cur += stepMin;
      }
    }
    return slots;
  };

  const formatTime = (t) => {
    const [h, m] = t.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM",
      hr = h % 12 || 12;
    return `${hr}:${m.toString().padStart(2, "0")} ${ampm}`;
  };

  const getEndTime = (t) => {
    const [h, m] = t.split(":").map(Number);
    const tot = h * 60 + m + (service?.duration || 30);
    return `${Math.floor(tot / 60)
      .toString()
      .padStart(2, "0")}:${(tot % 60).toString().padStart(2, "0")}`;
  };

  // Buyer billing snapshot for the GST invoice. A paid booking always carries the
  // billing STATE (required — it is the invoice's place of supply); the GSTIN /
  // business-name / address / PAN fields ride along only when the guest opts in.
  // A free booking owes no BAS tax invoice, so no billing is sent.
  const billingDetails = () => (isPaid ? billing : null);

  // Coupon preview (v3.204). Server is authoritative at booking time; this only
  // shows the guest the discount before they commit. finalPrice = service price − discount.
  const applyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponMsg("");
    try {
      const { data } = await validateCoupon({ code, service_id: service.id });
      if (data.ok) {
        setAppliedCoupon({ code, discount: Number(data.discount) || 0 });
        setCouponMsg("");
      } else {
        setAppliedCoupon(null);
        setCouponMsg(data.reason || "Invalid coupon code.");
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(err.response?.data?.message || "Could not check that code.");
    } finally {
      setCouponBusy(false);
    }
  };
  const clearCoupon = () => { setAppliedCoupon(null); setCouponCode(""); setCouponMsg(""); };
  const couponDiscount = appliedCoupon?.discount || 0;

  // What the guest pays: the server's figure once the booking exists, else the same sum
  // it makes (service − coupon + platform fee). 0 = nothing to pay.
  const payableTotal = () => {
    if (confirmation?.customer_total != null) return Number(confirmation.customer_total);
    return isPaid ? Math.round((service.price - couponDiscount + fees.bookingFee) * 100) / 100 : 0;
  };

  // The booking exists. Follow the server's decision: any amount payable (paid service
  // OR the interim ₹0-service booking fee) comes back as customer_total > 0. Razorpay
  // opens by itself only when that is the total the guest was just shown; if it
  // changed, they see the new one and press Pay themselves.
  const afterBooking = (booked) => {
    const due = Number(booked?.customer_total) || 0;
    const asShown = Math.abs(due - payableTotal()) < 0.01;
    setConfirmation(booked);
    if (due <= 0) {
      triggerFinalize("Booking confirmed!");
      return;
    }
    setPayState(asShown ? "opening" : "review");
    setStep("payment");
    if (asShown) handlePayment(booked);
  };

  // The slot went between booking and paying. Start over from the times, reloaded.
  const pickAnotherTime = () => {
    setConfirmation(null);
    setOtp("");
    setSelectedTime("");
    setSelectedDate((d) => (d ? new Date(d) : d));
    setStep("time");
  };

  // BUG-16 fix: logged-in users skip OTP — book directly with their session
  const bookDirectly = async () => {
    setVerifying(true);
    try {
      const scheduledAt = wallClockToUTC( // BUG-13 fix: timezone-aware conversion
        selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(),
        ...selectedTime.split(":").map(Number), hostTz
      );
      const { data: bookingResult } = await createBooking({
        service_id: service.id,
        host_id: host.id,
        guest_id: user._id || user.id || null,
        guest_name: name.trim(),
        guest_email: email,
        guest_phone: fullPhone,
        scheduled_at: scheduledAt,
        notes,
        billing_details: billingDetails(),
        coupon_code: appliedCoupon?.code || undefined,
      });
      afterBooking(bookingResult);
    } catch (err) {
      analytics.track(EVENTS.BOOKING_CREATE_FAILED, {
        service_id: service.id, host_id: host.id, status: err.response?.status || "network", logged_in: true,
      });
      toastError(err, "Booking failed");
    } finally {
      setVerifying(false);
    }
  };

  const isPhoneValid = /^\+?[\d\s\-()]{8,17}$/.test(phone.trim());

  const handleSendOtp = async () => {
    const bad = {};
    if (!name.trim()) bad.name = "Enter your name.";
    if (!EMAIL_OK.test(email.trim())) bad.email = "Enter a full email, like riya@example.com.";
    if (!isPhoneValid) bad.phone = "Enter a valid mobile number.";
    if (isPaid && !billing.state_code) bad.state = "Type 3 letters and pick your state.";
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) {
      document.getElementById(`bk-${first}`)?.focus();
      return;
    }
    // BUG-16: logged-in users skip OTP entirely
    if (user) {
      await bookDirectly();
      return;
    }
    setOtpSending(true);
    try {
      const { data } = await sendOtp({ email, phone: fullPhone, name: name.trim() });
      const viaWhatsApp = !!data?.channels?.whatsapp;
      setOtpViaWhatsApp(viaWhatsApp);
      analytics.track(EVENTS.BOOKING_OTP_SENT, {
        service_id: service.id, host_id: host.id, channel: viaWhatsApp ? "whatsapp" : "email",
      });
      if (step === "otp") toast.success("New code sent"); // the first one is on the screen itself
      setOtp("");
      autoTriedRef.current = "";
      setResendIn(30);
      setStep("otp");
    } catch (err) {
      toastError(err, "Failed to send code");
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyAndBook = async () => {
    if (verifyingRef.current) return; // guard: auto-submit + button can't double-fire
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    verifyingRef.current = true;
    setVerifying(true);
    const ids = { service_id: service.id, host_id: host.id };
    let otpOk = false; // which funnel step a throw belongs to
    try {
      const { data: otpResult } = await verifyOtp({ email, phone: fullPhone, otp });
      if (!otpResult.verified) {
        analytics.track(EVENTS.BOOKING_OTP_FAILED, { ...ids, status: 200 });
        toast.error("Verification failed");
        return;
      }
      otpOk = true;
      analytics.track(EVENTS.BOOKING_OTP_VERIFIED, ids);

      // BUG-13 fix: convert the host-timezone wall-clock time to UTC
      const scheduledAt = wallClockToUTC(
        selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(),
        ...selectedTime.split(":").map(Number), hostTz
      );

      const { data: bookingResult } = await createBooking({
        service_id: service.id,
        host_id: host.id,
        guest_id: otpResult.user?._id || null,
        guest_name: name.trim(),
        guest_email: email,
        guest_phone: fullPhone,
        scheduled_at: scheduledAt,
        notes,
        billing_details: billingDetails(),
        coupon_code: appliedCoupon?.code || undefined,
        // H-1: short-lived grant proving this contact just passed OTP. The server
        // requires it for anonymous bookings (logged-in users use bookDirectly).
        booking_grant: otpResult.bookingGrant,
      });

      afterBooking(bookingResult);
    } catch (err) {
      const status = err.response?.status || "network";
      analytics.track(
        otpOk ? EVENTS.BOOKING_CREATE_FAILED : EVENTS.BOOKING_OTP_FAILED,
        otpOk ? { ...ids, status, logged_in: false } : { ...ids, status },
      );
      toastError(err, "Booking failed");
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  };

  // Principle #2: verify + book the moment all six digits land (typed or
  // pasted) — no separate "Verify" click. autoTriedRef stops the same failed
  // code re-firing; editing a digit re-arms it. Code kept on error so the user
  // can correct it.
  useEffect(() => {
    if (step === "otp" && otp.length === 6 && autoTriedRef.current !== otp) {
      autoTriedRef.current = otp;
      handleVerifyAndBook();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  // Task 7: Razorpay handler
  const handlePayment = async (booked = confirmation) => {
    if (paymentLoading) return;      // ignore double-clicks — one Razorpay modal at a time
    setPaymentLoading(true);         // disable the button BEFORE the async gateway load
    setPayState("opening");
    const loaded = await loadRazorpay();
    if (!loaded) {
      toast.error("Payment gateway failed to load");
      setPayState("closed");
      setPaymentLoading(false);
      return;
    }
    analytics.track(EVENTS.CHECKOUT_STARTED, {
      booking_id: booked.id, service_id: service.id, host_id: host.id,
      value: Number(booked?.customer_total) || 0, currency: "INR",
      // event_id = booking id → Meta de-dupes this browser InitiateCheckout against
      // the server booking_created InitiateCheckout (trackServer eventId=booking.id).
      event_id: booked.id,
    });
    try {
      // BUG-02 fix: send guest_email so server can authorize the payment
      const { data: order } = await createPaymentOrder({
        booking_id: booked.id,
        guest_email: email,
      });
      const options = {
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: "Meeticulous",
        description: service.title,
        order_id: order.razorpay_order_id,
        handler: (response) => {
          // Browser-side conversion for retargeting. Authoritative count is the
          // server CAPI/MP hit (paymentController); Meta/GA4 de-dupe on the shared
          // event_id = razorpay_payment_id. UTM spread stitches ad-click → paid.
          analytics.track(EVENTS.BOOKING_PAID, {
            booking_id: booked.id, service_id: service.id, host_id: host.id,
            value: Number(booked?.customer_total) || 0, currency: "INR",
            event_id: response.razorpay_payment_id,
            transaction_id: response.razorpay_payment_id, // GA4 purchase de-dupe key
            ...utm,
          });
          // Move to the "wrapping up" screen INSTANTLY so the return from
          // Razorpay never feels frozen. The verify round-trip runs in the
          // background and the labour animation covers its latency; the screen
          // only reveals confirmed (or an error) once verify settles.
          const verifyTask = verifyPayment({
            booking_id: booked.id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
            ga_client_id: gaClientId(),   // join server GA4 hit to this web session
          })
            .then(({ data: verifyData }) => {
              // Post-payment the server creates the calendar event; pick up link.
              if (verifyData?.booking) {
                setConfirmation((prev) => ({ ...prev, ...verifyData.booking }));
              }
              if (verifyData?.invoice) setInvoiceRef(verifyData.invoice);
              return { ok: true };
            })
            // Shape failures into a result so the promise never rejects: server
            // reject (err.response) vs network/timeout (no response) handled in
            // completeFinalize.
            .catch((error) => ({ ok: false, error }));
          triggerFinalize("Payment successful! Booking confirmed.", verifyTask);
        },
        prefill: {
          name: name.trim(),
          email,
          contact: fullPhone,
        },
        theme: { color: themeColor },
        // Guest closed the Razorpay modal without paying. Re-enable the Pay button
        // (stays on the payment step) so they can retry; booking remains unpaid.
        modal: {
          ondismiss: () => {
            setPaymentLoading(false);
            setPayState("closed"); // the step itself says what happened
          },
        },
      };
      const rzp = new window.Razorpay(options);
      // A failed charge inside the modal (declined card / failed UPI). Surface a
      // message and keep the user on the payment step to retry.
      rzp.on("payment.failed", (resp) => {
        setPaymentLoading(false);
        setPayState("closed");
        toast.error(resp?.error?.description || "Payment failed — please try again.");
      });
      rzp.open();
    } catch (err) {
      const conflict = err.response?.status === 409;
      if (conflict && /already received/i.test(err.response.data?.message || "")) {
        setPayError({ type: "network" }); // paid in another tab: "still confirming, don't pay again"
      } else if (conflict) {
        setPayState("gone");
      } else {
        setPayState("closed");
        toastError(err, "Failed to initiate payment");
      }
    } finally {
      setPaymentLoading(false);
    }
  };

  // The host's theme colour is only known after the fetch resolves, but the
  // loading spinner paints before that. Seed it from a colour the profile page
  // stashed for this slug so the spinner matches the host immediately; fall back
  // to brand orange only for a cold direct link (never visited the profile).
  const seededTheme = useMemo(() => {
    try {
      const c = sessionStorage.getItem(`bas_theme:${profileSlug}`);
      return isValidHex(c) ? c : null;
    } catch { return null; }
  }, [profileSlug]);

  // Derive theme color from host profile (seed → default while host loads).
  const themeColor = host && isValidHex(host.theme_color)
    ? host.theme_color
    : (seededTheme || DEFAULT_THEME_COLOR);

  // Masked phone for the verify screen: dial code + last 4, middle dotted.
  const maskedPhone = (() => {
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 4) return fullPhone;
    return `${dialCode} ${"•".repeat(Math.max(3, digits.length - 4))} ${digits.slice(-4)}`;
  })();

  // Once the host resolves, remember its theme colour so a refresh or a repeat
  // booking paints the spinner in the host's colour from the first frame.
  useEffect(() => {
    if (host && isValidHex(host.theme_color)) {
      try { sessionStorage.setItem(`bas_theme:${profileSlug}`, host.theme_color); } catch { /* private mode */ }
    }
  }, [host, profileSlug]);

  if (loading)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-cream">
        <SlotPulse size={56} color={themeColor} label="Setting up your booking" />
        <p className="mt-5 text-lg font-bold text-ink">Setting up your booking</p>
        <p className="mt-1 text-sm text-muted">Just a moment while we load the calendar…</p>
      </div>
    );
  if (!service)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted">Service not found</p>
      </div>
    );

  // Payment step is needed whenever there's an amount to pay: a paid service, OR
  // (interim fee-only mode) a ₹0 service that still owes the booking fee.
  // "Price on request" services are a no-payment enquiry — the host quotes the fee
  // offline — so they skip the payment step entirely (overrides fee-only too).
  const priceOnRequest = service.price_on_request === true;
  const isPaid = !priceOnRequest && (service.price > 0 || fees.feeOnly);
  // BUG-16 fix: logged-in users skip the OTP verification step
  const STEPS = [
    "time",
    "details",
    ...(user ? [] : ["otp"]),
    ...(isPaid ? ["payment"] : []),
    "confirmed",
  ];

  const total = payableTotal();
  const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  const totalText = priceOnRequest ? "On request" : total > 0 ? rupees(total) : "Free";
  // Server list is authoritative (includes Google busy + blocked dates);
  // local computation is the deploy-skew fallback only.
  const timeSlots = serverSlots ?? getTimeSlots();
  // Until this day's times have arrived, show the placeholders: the render between
  // picking a day and the fetch starting would otherwise flash the local fallback.
  const slotsPending = slotsLoading || slotsDate !== selectedDate;
  const isOffline = service.meeting_mode === "offline";
  const facts = `${service.duration} min · ${isOffline ? "In person" : "Online"}`;
  const zoneName = hostTz === "Asia/Kolkata" ? "India time" : tzAbbr;
  const dayText = selectedDate?.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const hostFirst = firstNameOf(host.name, "the host");

  // ── Calendar ──
  const dayButton = (d, i) => {
    const on = selectedDate?.toDateString() === d.toDateString();
    return (
      <button key={+d} type="button" className="ck-day" disabled={!isDateSelectable(d)} aria-pressed={on}
        aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        onClick={() => selectDate(d)}>
        {(i === 0 || d.getDate() === 1) && <em>{MONTHS[d.getMonth()].slice(0, 3)}</em>}
        {d.getDate()}
      </button>
    );
  };
  const weeks = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(today, i - today.getDay() + weekOffset * 7));
  const [from, to] = [weeks[0], weeks[weeks.length - 1]];
  const calendar = (
    <div>
      <div className="ck-row">
        <b>{from.getMonth() === to.getMonth() ? MONTHS[from.getMonth()] : `${MONTHS[from.getMonth()]} to ${MONTHS[to.getMonth()]}`} {to.getFullYear()}</b>
        <div>
          <button type="button" className="ck-icon" aria-label="Earlier weeks" disabled={weekOffset === 0} onClick={() => setWeekOffset((w) => Math.max(0, w - 4))}>
            <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="ck-icon" aria-label="Later weeks" onClick={() => setWeekOffset((w) => w + 4)}>
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="ck-cal">
        {DAYS_SHORT.map((d) => <small key={d}>{d}</small>)}
        {weeks.map(dayButton)}
      </div>
    </div>
  );
  // The phone's day strip always reaches the picked day, even one chosen far ahead.
  const stripDays = Math.max(21, selectedDate ? Math.round((selectedDate - today) / DAY_MS) + 4 : 0);
  const strip = (
    <div className="ck-strip" ref={stripRef}>
      {Array.from({ length: stripDays }, (_, i) => addDays(today, i)).map((d, i) => (
        <button key={+d} type="button" className="ck-chip" disabled={!isDateSelectable(d)}
          aria-pressed={selectedDate?.toDateString() === d.toDateString()}
          aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          onClick={() => selectDate(d)}>
          {i === 0 ? "Today" : DAYS_SHORT[d.getDay()]}<b>{d.getDate()}</b>{MONTHS[d.getMonth()].slice(0, 3)}
        </button>
      ))}
    </div>
  );
  // Desktop: one list in two columns beside the calendar. Phone: grouped by part of day.
  const parts = wide || embedded ? [["", timeSlots]].filter(([, list]) => list.length) : [
    ["Morning", timeSlots.filter((t) => parseInt(t, 10) < 12)],
    ["Afternoon", timeSlots.filter((t) => parseInt(t, 10) >= 12 && parseInt(t, 10) < 17)],
    ["Evening", timeSlots.filter((t) => parseInt(t, 10) >= 17)],
  ].filter(([, list]) => list.length);

  const times = !selectedDate ? (
    <div className="ck-none">
      <p><b>Pick a day to begin</b></p>
      <p className="ck-sub">We&rsquo;ll show you {hostFirst}&rsquo;s open times.</p>
    </div>
  ) : (
    <div className="ck-timecol">
      <div className="ck-row"><b>{selectedDate.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</b></div>
      <div className="ck-times" aria-busy={slotsPending}>
        {slotsPending ? (
          <div className="ck-slots" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="ck-slot ck-slot--wait" />)}
          </div>
        ) : (
          <>
            {calendarUnverified && timeSlots.length > 0 && (
              <p className="ck-warn">We couldn&rsquo;t reach {hostFirst}&rsquo;s calendar just now, so these times may need confirming.</p>
            )}
            {timeSlots.length === 0 && (
              <div className="ck-none">
                <p><b>No open times that day</b></p>
                <p className="ck-sub">Try another date.</p>
              </div>
            )}
            {parts.map(([label, list]) => (
              <div key={label || "all"}>
                {label && <p className="ck-part">{label}</p>}
                <div className="ck-slots">
                  {list.map((t) => (
                    <button key={t} type="button" className="ck-slot" aria-pressed={selectedTime === t}
                      onClick={() => {
                        if (t !== selectedTime) {
                          analytics.track(EVENTS.BOOKING_SLOT_PICKED, { service_id: service.id, host_id: host.id });
                        }
                        setSelectedTime(t);
                      }}>
                      {formatTime(t)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );

  // ── Summary: beside the step on desktop, in the price sheet on a phone ──
  const canEdit = !confirmation; // once the booking exists, its time and price are fixed
  const bookingFee = confirmation?.customer_total != null
    ? Number(confirmation.platform_fee_amount || 0) + Number(confirmation.platform_fee_gst || 0)
    : fees.bookingFee;
  // Fee lines: the server's snapshot once the booking exists, else today's fee settings.
  const feeGst = confirmation?.customer_total != null
    ? Number(confirmation.platform_fee_gst || 0)
    : Math.round((fees.bookingFee - fees.platformFee) * 100) / 100;
  const summary = (
    <>
      <div className="ck-what">
        {/* Desktop: the service's picture beside its name (the camera+calendar mark when it has none).
            Beside, not above: it uses the card's width and adds no height. */}
        <div className="ck-what__head">
          {(wide || embedded) && (
            <div className="ck-thumb">
              {service.thumbnail_url
                ? <img src={service.thumbnail_url} alt="" />
                : <img className="ck-thumb__mark" src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" />}
            </div>
          )}
          <div>
            {wide || embedded ? <h1>{service.title}</h1> : <p>{service.title}</p>}
            <p>{facts}{service.total_bookings > 0 ? ` · ${service.total_bookings} booked` : ""}</p>
          </div>
        </div>
        {service.description && <p className="ck-desc">{service.description}</p>}
        {step === "time" && (
          <Link to={`/${profileSlug}/${serviceSlug}`} className="ck-link ck-link--plain">Read more</Link>
        )}
      </div>
      {selectedDate && (
        <div className="ck-when">
          <CalendarDays size={20} strokeWidth={2} aria-hidden="true" />
          <div>
            <b>{dayText}{selectedTime ? `, ${formatTime(selectedTime)}` : ""}</b>
            <span>{selectedTime ? `to ${formatTime(getEndTime(selectedTime))}, ${zoneName}` : "No time picked yet"}</span>
          </div>
          {canEdit && (step === "details" || step === "otp") && (
            <button type="button" className="ck-link" onClick={() => setStep("time")} aria-label="Change day or time">Change</button>
          )}
        </div>
      )}
      <div className="ck-lines">
        {isPaid && (
          <>
            <div><span>{service.title}</span><span>{rupees(service.price)}</span></div>
            {bookingFee > 0 && (
              <>
                <div><span>Platform Fee</span><span>{rupees(Math.round((bookingFee - feeGst) * 100) / 100)}</span></div>
                {feeGst > 0 && <div><span>GST on Platform Fee ({Math.round(fees.gstRate * 100)}%)</span><span>{rupees(feeGst)}</span></div>}
              </>
            )}
            {appliedCoupon && (
              <div className="ck-good">
                <span>Discount ({appliedCoupon.code})</span>
                <span>−{rupees(Math.round(couponDiscount * 100) / 100)}</span>
              </div>
            )}
          </>
        )}
        {canEdit && isPaid && couponsEnabled && (
          appliedCoupon ? (
            <button type="button" className="ck-link ck-link--plain" onClick={clearCoupon}>Remove coupon</button>
          ) : couponOpen ? (
            <form className="ck-field" onSubmit={(e) => { e.preventDefault(); applyCoupon(); }}>
              <div className="ck-coupon">
                <div className="ck-line">
                  <input value={couponCode} onChange={(e) => { setCouponCode(e.target.value); setCouponMsg(""); }}
                    placeholder="Coupon code" aria-label="Coupon code" autoComplete="off" autoFocus />
                </div>
                <button type="submit" className="ck-link" disabled={couponBusy || !couponCode.trim()}>{couponBusy ? "Checking…" : "Apply"}</button>
              </div>
              {couponMsg && <p role="alert" className="mt-1 text-sm text-error-fg">{couponMsg}</p>}
            </form>
          ) : (
            <button type="button" className="ck-link ck-link--plain" onClick={() => setCouponOpen(true)}>Add a coupon</button>
          )
        )}
      </div>
      <div className="ck-sumtotal">
        <span>{confirmation?.payment_status === "paid" ? "Paid" : "Total"}{isPaid && <small>Inclusive of all taxes</small>}</span>
        <b>{totalText}</b>
      </div>
    </>
  );

  // The cancellation policy is disclosed BEFORE payment (paid only; free bookings
  // cancel any time): its best tier in one line, every tier one tap away. Uses the
  // service's resolved tiers when present (P3+), else the standard policy.
  const tiers = service.cancellation_policy?.tiers;
  const best = cancellationSegments(tiers)[0];
  const policyNote = isPaid ? (
    <p className="ck-note">
      {best.pct} if you cancel {best.when}.{" "}
      {embedded
        ? <Link to="/refund" target="_blank" rel="noreferrer">Refund policy</Link>
        : <button type="button" onClick={() => setPolicyOpen(true)}>Refund policy</button>}
    </p>
  ) : <p className="ck-note">Free to cancel. We&rsquo;ll never spam you.</p>;

  // ── What each step shows, and its one main button ──
  let screen, action, note = null, dockInfo = null, dockAction;
  // Phone only: paying takes a swipe (SwipeToPay); desktop and the widget keep the button.
  const swipe = (label, onConfirm, busy) => (!wide && !embedded ? <SwipeToPay label={label} onConfirm={onConfirm} busy={busy} /> : null);
  // "Step 2 of 3": the code step is skipped for a signed-in guest; paying is part of the last step.
  const FLOW = ["time", "details", ...(user ? [] : ["otp"])];
  const stepNo = step === "payment" ? FLOW.length : FLOW.indexOf(step) + 1;
  const count = stepNo > 0 && <p className="ck-count">Step {stepNo} of {FLOW.length}</p>;
  // One line under the main button: what happens when it is pressed.
  const secure = payLabelSafe() && <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;
  const payLabel = isPaid && total > 0;
  function payLabelSafe() { return isPaid && total > 0; }

  if (finalizing) {
    screen = <FinalizingScreen isPaid={isPaid} task={finalizeTaskRef.current} onDone={completeFinalize} />;
  } else if (payError) {
    // Payment verify failed after the instant move — smart by failure type.
    screen = (
      <div className="ck-mid" role="alert">
        {payError.type === "server" ? (
          <>
            <h2>We couldn&rsquo;t verify your payment</h2>
            <p className="ck-sub">If money left your account, please <b>don&rsquo;t pay again</b>. Contact us with your details and we&rsquo;ll sort it out right away.</p>
          </>
        ) : (
          <>
            <h2>Still confirming your payment</h2>
            <p className="ck-sub">This can take a moment on a slow connection. You&rsquo;ll get a confirmation email shortly. Please <b>don&rsquo;t pay again</b>.</p>
          </>
        )}
      </div>
    );
    action = <a className="ck-go" href="mailto:team@meeticulous.com">Contact support</a>;
  } else if (step === "time") {
    screen = (
      <>
        {!wide && !embedded && <h1 className="ck-svc">{service.title} · {facts}</h1>}
        {count}
        {!wide && !embedded && service.description && <p className="sr-only">{service.description}</p>}
        <div className="ck-head">
          <h2>When works for you?</h2>
          {!wide && !embedded && <button type="button" className="ck-link" onClick={() => setMonthOpen(true)}>Full month</button>}
        </div>
        <div className="ck-pick">
          {wide || embedded ? calendar : strip}
          {times}
        </div>
        <p className="ck-tz">Times are in {zoneName === tzAbbr ? tzAbbr : `${zoneName} (${tzAbbr})`}.</p>
      </>
    );
    action = (
      <CheckoutButton disabled={!selectedTime} onClick={() => {
        analytics.track(EVENTS.BOOKING_STARTED, {
          service_id: service.id, host_id: host.id,
          price: Number(service.price) || 0,
        });
        setStep("details");
      }}>
        {selectedTime ? "Continue" : "Pick a time"}
      </CheckoutButton>
    );
    const next = <p className="ck-next">Next: <b>your details</b>{user ? "" : ", then a quick code"}</p>;
    note = wide || embedded ? <>{next}{policyNote}</> : next;
    dockInfo = selectedTime
      ? <><b>{dayText}, {formatTime(selectedTime)}</b><span>{service.duration} min</span></>
      : <span>Choose a day and a time</span>;
  } else if (step === "details") {
    screen = (
      <>
        {count}
        <h2>Who&rsquo;s coming?</h2>
        <p className="ck-sub">We&rsquo;ll send your booking details and reminders here.</p>
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); handleSendOtp(); }}>
          <Field id="bk-name" label="Your name" error={errors.name} ok={!!name.trim()} wideRow>
            <input id="bk-name" autoComplete="name" placeholder="e.g. Riya Sharma" value={name}
              onChange={(e) => { setName(e.target.value); clearError("name"); }} />
          </Field>
          <Field id="bk-email" label="Email" error={errors.email} ok={EMAIL_OK.test(email.trim())}>
            <input id="bk-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
              onChange={(e) => { setEmail(e.target.value); clearError("email"); }} />
          </Field>
          <Field id="bk-phone" label="Mobile number" error={errors.phone} ok={isPhoneValid}>
            <select aria-label="Country code" value={dialCode} onChange={(e) => setDialCode(e.target.value)}>
              {DIAL_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input id="bk-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={phone}
              onChange={(e) => { setPhone(e.target.value); clearError("phone"); }} />
          </Field>
          {/* State = place of supply for the GST invoice. Only a paid booking has one. */}
          {isPaid && (
            <Field id="bk-state" label="State" error={errors.state} hint="Needed for your GST invoice." ok={!!billing.state_code} wideRow>
              <BillingStateInput id="bk-state" value={billing.state} required invalid={!!errors.state} describedBy="bk-state-hint"
                onChange={(state, state_code) => { setBilling((prev) => ({ ...prev, state, state_code })); clearError("state"); }} />
            </Field>
          )}
          {showBilling ? (
            <>
              {isPaid && (
                <>
                  <Field id="bk-gstin" label="GSTIN (optional)">
                    <input id="bk-gstin" autoComplete="off" autoCapitalize="characters" value={billing.gstin}
                      onChange={(e) => setBilling((b) => ({ ...b, gstin: e.target.value.toUpperCase() }))} />
                  </Field>
                  <Field id="bk-address" label="Billing address (optional)">
                    <input id="bk-address" autoComplete="street-address" value={billing.address}
                      onChange={(e) => setBilling((b) => ({ ...b, address: e.target.value }))} />
                  </Field>
                </>
              )}
              <Field id="bk-notes" label={`Note for ${hostFirst} (optional)`} wideRow>
                <input id="bk-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </>
          ) : (
            <button type="button" className="ck-link ck-link--plain ck-wide justify-self-start" onClick={() => setShowBilling(true)}>
              + {isPaid ? "Add GSTIN or a note" : "Add a note"}
            </button>
          )}
          {/* Enter in any field submits; the visible button lives in the frame. */}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </>
    );
    action = (
      <CheckoutButton busy={otpSending || verifying} onClick={handleSendOtp}>
        {otpSending || verifying ? "Please wait…" : !user ? "Send my code" : payLabel ? `Continue to pay ${totalText}` : "Confirm booking"}
      </CheckoutButton>
    );
    if (user && payLabel) dockAction = swipe(`Pay ${totalText}`, handleSendOtp, otpSending || verifying);
    note = <>{!user ? <p className="ck-next">Next: a <b>6-digit code</b> to your {otpViaWhatsApp ? "WhatsApp" : "email"}</p> : secure}{policyNote}</>;
  } else if (step === "otp") {
    screen = (
      <div className="ck-mid">
        {count}
        <h2>Enter the code</h2>
        <p className="ck-sub">
          {otpViaWhatsApp ? <>Sent on WhatsApp to <b>{maskedPhone}</b></> : <>Sent to <b>{email}</b>. Not there in a minute? Check your spam folder.</>}
        </p>
        <OtpSlots className="ck-otp" value={otp} autoFocus aria-label="6-digit code" disabled={verifying}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        <p className="ck-sub">Paste the whole code or type it in. It checks itself.</p>
        <button type="button" className="ck-link" disabled={resendIn > 0 || otpSending || verifying} onClick={handleSendOtp}>
          {resendIn > 0 ? `Send it again in 0:${String(resendIn).padStart(2, "0")}` : "Send it again"}
        </button>
        <button type="button" className="ck-link" disabled={verifying} onClick={() => setStep("details")}>
          {otpViaWhatsApp ? "Change number" : "Change email"}
        </button>
      </div>
    );
    action = (
      <CheckoutButton busy={verifying} disabled={otp.length !== 6 || otpSending} onClick={handleVerifyAndBook}>
        {verifying ? "Checking…" : payLabel ? `Verify and pay ${totalText}` : "Verify and book"}
      </CheckoutButton>
    );
    note = <>{secure}{policyNote}</>;
  } else if (step === "payment") {
    // No separate "review and pay" screen: Razorpay opens by itself over this one.
    // It is what the guest sees when that window is closed, fails, or can't open.
    const gone = payState === "gone";
    screen = (
      <div className="ck-mid" aria-live="polite">
        {/* Rupy looks after money (BRAND_RULES mascots). */}
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        {count}
        <h2>{{ opening: "Opening payment", review: "Check the new total", gone: "That time was just taken" }[payState] || "Payment not finished"}</h2>
        <p className="ck-sub">
          {{
            opening: "Razorpay will open in a moment.",
            review: <>The total is now <b>{totalText}</b>. Nothing has been charged.</>,
            gone: "You have not been charged. Please pick another time.",
          }[payState] || "Your slot isn't confirmed until you pay. Your details are saved, so you can pay now."}
        </p>
      </div>
    );
    action = gone
      ? <CheckoutButton onClick={pickAnotherTime}>Pick another time</CheckoutButton>
      : <CheckoutButton busy={paymentLoading} onClick={() => handlePayment()}>{paymentLoading ? "Opening payment…" : `Pay ${totalText}`}</CheckoutButton>;
    if (!gone) dockAction = swipe(`Pay ${totalText}`, () => handlePayment(), paymentLoading);
    note = gone ? null : <>{secure}{policyNote}</>;
  } else if (step === "confirmed" && confirmation) {
    const scheduledISO = wallClockToUTC(
      selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(),
      ...selectedTime.split(":").map(Number), hostTz
    );
    const calTitle = `${service.title} with ${host.name}`;
    // Offline (in-person) services: use the host's map link / city as the
    // event location and directions; online services keep the Meet link.
    const mapLink = host.map_link || "";
    const venueText = host.location || "In person";
    const calDetails = confirmation.meeting_link
      ? `Join: ${confirmation.meeting_link}`
      : (isOffline && mapLink ? `Directions: ${mapLink}` : "");
    const calLocation = confirmation.meeting_link
      || (isOffline ? (mapLink || venueText) : "Online");
    const calEvent = { title: calTitle, details: calDetails, location: calLocation, startISO: scheduledISO, durationMin: service.duration || 30 };
    const isPaidBooking = confirmation.payment_status === "paid";
    const receiptData = {
      receiptId: confirmation.id ? `#${String(confirmation.id).replace(/-/g, "").slice(0, 8).toUpperCase()}` : "—",
      bookingId: confirmation.id,
      whenText: `${selectedDate?.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at ${formatTime(selectedTime)} (${tzAbbr})`,
      serviceTitle: service.title,
      category: service.category,
      duration: service.duration,
      timezone: tzAbbr,
      venue: confirmation.meeting_link,
      hostName: host.name,
      guestName: name.trim(),
      guestEmail: email,
      customerPhone: fullPhone,
      status: confirmation.status,
      paymentStatus: confirmation.payment_status,
      paymentId: confirmation.payment_id,
      gateway: confirmation.payment_id ? "Razorpay" : "",
      price: service.price,
      platformFee: confirmation.platform_fee_amount,
      platformFeeGst: confirmation.platform_fee_gst,
      total: confirmation.customer_total,
    };
    const icon = { size: 20, strokeWidth: 2, "aria-hidden": true };
    screen = (
      <>
        <div className="ck-donehead">
          <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
          <h2 className="ck-done">You&rsquo;re booked.</h2>
        </div>
        <p className="ck-see">See you soon{name.trim() ? `, ${firstNameOf(name)}` : ""}.</p>
        <div className="ck-ticket">
          <div className="ck-ticket__top">
            <span className="ck-dot">Booked</span>
            <span>{service.duration} min · {confirmation.meeting_link ? "Online" : isOffline ? "In person" : "Online"}</span>
          </div>
          <div className="ck-ticket__when">
            <div><small>Date</small><b>{dayText}</b></div>
            <div><small>Time</small><b>{formatTime(selectedTime)}</b><span>to {formatTime(getEndTime(selectedTime))}, {zoneName}</span></div>
          </div>
          <p className="ck-ticket__what">{service.title} with {host.name}</p>
        </div>
        <div className="ck-boxes">
          {confirmation.meeting_link ? (
            <div className="ck-box">
              <Video {...icon} />
              <b>Meeting link</b>
              <span>{confirmation.meeting_link.replace(/^https?:\/\//, "")}</span>
              <a className="ck-link ck-link--plain" href={confirmation.meeting_link} target="_blank" rel="noreferrer">Join It</a>
            </div>
          ) : isOffline ? (
            <div className="ck-box">
              <MapPin {...icon} />
              <b>Where</b>
              <span>{venueText}</span>
              {mapLink && <a className="ck-link ck-link--plain" href={mapLink} target="_blank" rel="noreferrer">Directions</a>}
            </div>
          ) : null}
          <div className="ck-box">
            <ReceiptText {...icon} />
            <b>Booking number</b>
            <span>{receiptData.receiptId}{isPaidBooking ? ` · ${rupees(confirmation.customer_total)} paid` : ""}</span>
            {invoiceRef
              ? <a className="ck-link ck-link--plain" href={invoiceUrl(invoiceRef.id, invoiceRef.token)} target="_blank" rel="noreferrer">Invoice</a>
              : isPaidBooking && <button type="button" className="ck-link ck-link--plain" onClick={() => downloadReceipt(receiptData)}>Receipt</button>}
          </div>
        </div>
        <ul className="ck-after">
          <li><b>Now:</b> your confirmation{isPaidBooking ? " and invoice are" : " is"} on the way to {email}.</li>
          <li><b>Before it:</b> a reminder a day ahead, and another an hour before.</li>
          <li><b>On the day:</b> {confirmation.meeting_link ? "join from the link here or in your email." : isOffline ? "the address is here and in your email." : "the details are in your email."}</li>
        </ul>
        <div className="ck-links">
          {confirmation?.manage_token && <Link className="ck-link" to={`/manage-booking/${confirmation.manage_token}`}>Change or cancel</Link>}
          <a className="ck-link" href={buildICS({ ...calEvent, uid: confirmation.id })} download={`${service.title.replace(/\s+/g, "-")}.ics`}>Download .ics</a>
        </div>
      </>
    );
    action = <a className="ck-go" href={googleCalUrl(calEvent)} target="_blank" rel="noreferrer">Add to Google Calendar</a>;
  }

  // Back never reopens the form once the booking exists: that could book twice.
  const profileUrl = `/${profileSlug}`;
  const back = finalizing ? null
    : step === "confirmed" ? { to: profileUrl, label: "Close", close: true }
    : step === "details" ? { onClick: () => setStep("time") }
    : step === "otp" ? { onClick: () => { if (!verifying) setStep("details"); } }
    : { to: profileUrl };

  return (
    <>
      {host?.is_verified === false && (
        <p className="m-0 bg-[color:var(--warning-bg)] px-4 py-2 text-center text-sm text-ink">
          This creator is pending admin verification. Bookings may be subject to confirmation.
        </p>
      )}
      <CheckoutFrame byline="Services by" host={host} back={back} embedded={embedded}
        progress={(STEPS.indexOf(step) + 1) / STEPS.length} total={totalText}
        stepKey={finalizing ? "finalizing" : payError ? "pay-error" : step}
        summary={summary} action={action} dockAction={dockAction} note={note} sheetNote={policyNote} dockInfo={dockInfo}>
        {screen}
      </CheckoutFrame>
      <CheckoutSheet open={monthOpen} onClose={() => setMonthOpen(false)} title="Pick a day">{calendar}</CheckoutSheet>
      <CheckoutSheet open={policyOpen} onClose={() => setPolicyOpen(false)} title="Refund policy">
        <CancellationPolicyNote tiers={tiers} plain />
        <p className="ck-note"><Link to="/guest-terms" target="_blank">Guest booking terms</Link> · <Link to="/privacy" target="_blank">Privacy</Link></p>
      </CheckoutSheet>
    </>
  );
};

export default ServiceBooking;
