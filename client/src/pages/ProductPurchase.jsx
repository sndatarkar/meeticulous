import { localListingReviews } from '../dev/localListingReviews';
import ListingReviews from '../components/ListingReviews';
import GstInvoiceDetails, { billingAddressText } from "../components/ui/GstInvoiceDetails";
import { overviewHtml, overviewText } from '../utils/productOverview';
import '../styles/listing-overview.css';
import OtpVerification, { useOtpCooldown } from "../components/ui/OtpVerification";
import DetailSummary from "../components/common/DetailSummary";
import DetailHostCard from '../components/common/DetailHostCard';
import { HostPhoto } from '../components/common/HostAvatar';
import DetailSectionNav from "../components/common/DetailSectionNav";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Download, FileText, Package, ShieldCheck, ShoppingBag, Tag, UserRound } from "lucide-react";
import { useParams, useSearchParams, useLocation, Link, Navigate } from "react-router-dom";
import {
  getProductPublic,
  sendOtp,
  createProductOrder,
  verifyProductPayment,
  freeDownloadProduct,
  downloadProduct,
  resendProductLink,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import BillingStateInput from "../components/ui/BillingStateInput";
import { analytics, EVENTS, gaClientId } from "../services/analytics";
import useUtm from "../hooks/useUtm";
import { applyProfileTheme, DEFAULT_THEME_COLOR, getContrastRatio, isValidHex, shadeHex } from "../utils/themeUtils";
import { useMinimalFooter } from "../context/ChromeContext";
import loadRazorpay from "../utils/loadRazorpay";
import Seo from "../components/common/Seo";
import PoweredByMeeticulous from "../components/common/PoweredByMeeticulous";
import ProductHeroArtwork from "../components/booking/ProductHeroArtwork";
import { SITE_URL, productGraphJsonLd, productMeta, productPath as productPathFor, catalogRobots } from "../utils/seo";
import { catalogFaqs, updatedLabel } from "../utils/profileFaqs";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import { SlotPulse } from "../components/loaders/MeeticulousLoader";
import toast from "react-hot-toast";
import StickyBuyBar from "../components/common/StickyBuyBar";

const TYPE_LABELS = {
  pdf: "PDF",
  template: "Template",
  ebook: "eBook",
  prompt_pack: "Prompt Pack",
  resource: "Resource",
  other: "Digital Product",
};

const formatPrice = (amount) => amount.toLocaleString("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  maximumFractionDigits: 2,
});

// Combined field limits plus separators fit in the payment order's address note.
const PRODUCT_SECTIONS = [
  { id: "product-about", icon: "overview", label: "Overview" },
  { id: "product-included", icon: "deliverables", label: "What's included" },
  { id: "product-maker", icon: "host", label: "Host" },
  { id: "product-delivery", icon: "notes", label: "How you get it" },
  { id: "product-faq", icon: "faq", label: "FAQ" },
  { id: "product-reviews", icon: "reviews", label: "Reviews" },
];

// Only treat http(s) URLs as navigable. Anything else (javascript:, data:, …)
// is rejected so a malicious stored URL can't be opened as a link.
// The buy CTA's look, shared by the purchase card and the mobile bottom bar (host accent).
const BUY_CTA_CLASS = "inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--profile-accent)] px-5 text-sm font-medium text-[color:var(--profile-accent-text)] hover:brightness-95 hover:text-[color:var(--profile-accent-text)] hover:no-underline";

const safeUrl = (url) =>
  /^https?:\/\//i.test(String(url || "")) ? url : null;

function MobileProductSummary({ product, cover, hostName, productType, productPrice, isFree, fees, formattedTotal, checkoutPath }) {
  const footerRef = useRef(null);
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setFooterVisible(entry.isIntersecting);
    }, { rootMargin: "-56px 0px 0px" });
    observer.observe(footerRef.current);
    return () => observer.disconnect();
  }, []);

  const action = isFree ? "Get it for free" : "Buy now";
  const total = isFree ? "Free" : formattedTotal;
  return (
    <>
      <section className="lg:hidden sd-mobile-booking-section" aria-label="Product summary">
        <div className="sd-mobile-booking-card">
          <div className="sd-mobile-booking-thumb">
            <img src={cover || "/service-og-default.jpg"} alt="" loading="lazy" className="sd-booking-thumb-img" />
            <div className="sd-booking-thumb-pills">
              <span className="sd-thumb-duration-pill"><FileText size={13} aria-hidden="true" />{productType}</span>
            </div>
          </div>
          <div className="sd-mobile-booking-body">
            <div>
              <h2 className="sd-mobile-booking-title">{product.title}</h2>
              <p className="sd-mobile-booking-sub">By {hostName} · Digital download</p>
            </div>
            <div className="sd-mobile-price-box">
              <div className="sd-mobile-price-row"><span>Product</span><strong>{productPrice}</strong></div>
              {!isFree && <div className="sd-mobile-price-row"><span>Platform fee &amp; GST</span><strong>{formatPrice(fees)}</strong></div>}
              <div className="sd-mobile-price-row sd-mobile-price-total"><span>Total</span><strong>{total}</strong></div>
            </div>
            <ul className="sd-mobile-trust-list">
              {product.profiles?.is_verified && <li><ShieldCheck size={15} aria-hidden="true" /><span>Verified host</span></li>}
              <li><Download size={15} aria-hidden="true" /><span>Email delivery</span></li>
              {Number(product.purchase_count) > 0 && <li><ShoppingBag size={15} aria-hidden="true" /><span>{Number(product.purchase_count).toLocaleString("en-IN")} {isFree ? (Number(product.purchase_count) === 1 ? "download" : "downloads") : "sold"}</span></li>}
              <li><FileText size={15} aria-hidden="true" /><span>Up to 3 downloads</span></li>
            </ul>
            <p className="text-sm text-muted">Verify your email{isFree ? "" : " and complete payment"}. Your download link works for 24 hours.</p>
            <p className="sd-mobile-booking-policy">By proceeding, you agree to our <Link to="/terms">Guest Policies</Link>.</p>
          </div>
          <div className="sd-mobile-booking-footer" ref={footerRef}>
            <div className="sd-mobile-footer-price">
              <div className="sd-mobile-footer-amount">{productPrice}</div>
              <div className="sd-mobile-footer-sub">{isFree ? "No payment required" : fees > 0 ? `Total ${total} incl. fee` : "No extra fees"}</div>
            </div>
            <Link to={checkoutPath} className="sd-mobile-footer-cta hover:no-underline hover:brightness-95"
              style={{ background: "var(--profile-accent)", color: "var(--profile-accent-text)" }}>{action}<ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <StickyBuyBar figure={productPrice} note="Instant download" hidden={footerVisible}>
        <Link to={checkoutPath} tabIndex={footerVisible ? -1 : undefined} className={BUY_CTA_CLASS}>{action}</Link>
      </StickyBuyBar>
    </>
  );
}

const ProductPurchase = ({ checkoutPage = false }) => {
  // productSlug may be an old id / legacy slug — the payload's slug is canonical
  // and the page replaces the URL with it (below).
  const { profileSlug: username, productSlug: productKey } = useParams();
  const [searchParams] = useSearchParams();
  const { search, pathname } = useLocation();
  // The old singular /:u/product/:key path renders this page too (App.jsx).
  const legacyPath = !pathname.includes('/products/');
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState(PRODUCT_SECTIONS[0].id);
  const [openFaq, setOpenFaq] = useState(null);
  const [heroHidden, setHeroHidden] = useState(false);

  useEffect(() => {
    if (!product || checkoutPage) return;
    const nav = document.getElementById("product-section-nav");
    const hero = document.getElementById("product-hero");
    const sections = PRODUCT_SECTIONS.map(({ id }) => document.getElementById(id)).filter(Boolean);
    // Nothing to track while the page is redirecting to its canonical slug URL.
    if (!nav || !hero) return;
    const updateScrollState = () => {
      // Measure against the site header, independent of the summary bar.
      const stickyTop = 56;
      setHeroHidden(hero.getBoundingClientRect().bottom <= stickyTop);
      const readingLine = nav.getBoundingClientRect().bottom + 24;
      const current = sections.findLast((section) => section.getBoundingClientRect().top <= readingLine);
      setActiveSection(current?.id || PRODUCT_SECTIONS[0].id);
    };
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [product, checkoutPage]);
  // Not-found state gets the stripped minimal footer, header kept.
  useMinimalFooter(!loading && !product);

  // step: 'details' | 'otp' | 'payment' | 'done'
  const [step, setStep] = useState("details");
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const buyerEmail = email.trim().toLowerCase();
  const [phone, setPhone] = useState("");
  const buyerPhone = phone.replace(/[\s\-().]/g, "");
  const validPhone = /^\+?\d{8,15}$/.test(buyerPhone);
  // Optional place-of-supply for the GST invoice on the platform fee.
  const [showGstDetails, setShowGstDetails] = useState(false);
  const [buyerState, setBuyerState] = useState({ name: "", code: "" });
  const [gstin, setGstin] = useState("");
  const [buyerAddress, setBuyerAddress] = useState({});
  const [resendIn, setResendIn] = useOtpCooldown();
  const [otp, setOtp] = useState("");
  // Verify-step error, shown inline under the code box (a toast here landed on
  // top of the Verify button on phones).
  const [otpError, setOtpError] = useState("");
  const [order, setOrder] = useState(null); // Razorpay order, created at the OTP step (paid)
  const utm = useUtm(); // first-touch ad attribution → carried into the paid conversion event
  const [otpSending, setOtpSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [downloadToken, setDownloadToken] = useState("");
  const [downloadInfo, setDownloadInfo] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // Lost-link recovery (re-issue a lapsed download link).
  const [resendOpen, setResendOpen] = useState(false);
  const [resendStage, setResendStage] = useState("idle"); // 'idle' | 'otp'
  const [resendOtp, setResendOtp] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    getProductPublic(username, productKey)
      .then(({ data }) => setProduct(data))
      .catch(() => toast.error("Product not found"))
      .finally(() => setLoading(false));
  }, [productKey, username]);

  // Deep link from the download email (?dl=<token>) jumps straight to download.
  useEffect(() => {
    const dl = searchParams.get("dl");
    if (dl) {
      setDownloadToken(dl);
      setStep("done");
    }
  }, [searchParams]);

  const pageRef = useRef(null);
  const hostAccent = isValidHex(product?.profiles?.theme_color) ? product.profiles.theme_color : DEFAULT_THEME_COLOR;

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    applyProfileTheme(page, hostAccent);
    const tint = shadeHex(hostAccent, 0.88);
    const readableAccent = getContrastRatio(hostAccent, tint) >= 4.5 ? hostAccent : shadeHex(hostAccent, -0.6);
    page.style.setProperty("--product-accent-ink", readableAccent);
  }, [product, hostAccent]);

  // Platform fee comes from the server (never hardcoded here, so it can't drift
  // from what's actually charged).
  const fee = Number(product?.platform_fee ?? 0);
  const gst = Number(product?.platform_fee_gst ?? 0);
  const total = product
    ? (product.total != null ? Number(product.total) : Number(product.price) + fee + gst)
    : 0;

  const checkoutDetailsValid = Boolean(
    name.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && validPhone && buyerState.code,
  );

  const handleSendOtp = async () => {
    if (!checkoutDetailsValid) {
      toast.error("Enter your name, a valid email, WhatsApp number, and state");
      return;
    }
    setOtpSending(true);
    try {
      await sendOtp({ email: buyerEmail, name });
      toast.success("Verification code sent to your email!");
      setOtp("");
      setResendIn(30);
      setOtpError("");
      setStep("otp");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send code");
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerify = async () => {
    if (otp.length !== 6) {
      setOtpError("Enter the 6-digit code");
      return;
    }
    setOtpError("");
    setVerifying(true);
    try {
      if (Number(product.price) === 0) {
        // Free product — the server verifies the OTP itself (single-use) and
        // issues the download token only on a valid code.
        const { data } = await freeDownloadProduct({
          product_id: product.id,
          buyer_name: name,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
          buyer_state: buyerState.name,
          otp,
        });
        setDownloadToken(data.download_token);
        setStep("done");
        toast.success("Download ready!");
      } else {
        // Paid product — the OTP is verified server-side as part of order
        // creation, which also binds the verified buyer + the price-at-order
        // into the Razorpay order. No separate verify-OTP round trip.
        const { data } = await createProductOrder({
          product_id: product.id,
          buyer_name: name,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
          buyer_state: buyerState.name,
          buyer_gstin: showGstDetails ? gstin : "",
          buyer_address: showGstDetails
            ? billingAddressText(buyerAddress)
            : "",
          otp,
        });
        setOrder(data);
        setStep("payment");
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handlePayment = async () => {
    const loaded = await loadRazorpay();
    if (!loaded) {
      toast.error("Payment gateway failed to load");
      return;
    }
    if (!order) {
      toast.error("Please verify your email first");
      setStep("details");
      return;
    }
    setPaymentLoading(true);
    try {
      const options = {
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: "Meeticulous",
        description: product.title,
        order_id: order.razorpay_order_id,
        handler: async (response) => {
          try {
            // The server reads the buyer + amount from the order it created, so
            // we only need to hand back the Razorpay payment proof.
            const { data } = await verifyProductPayment({
              product_id: product.id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              ga_client_id: gaClientId(), // join server GA4 hit to this web session
            });
            setDownloadToken(data.download_token);
            setStep("done");
            toast.success("Payment successful!");
            // Browser-side conversion for retargeting. Server CAPI/MP is the
            // authoritative count; de-dupe on event_id = razorpay_payment_id.
            analytics.track(EVENTS.PRODUCT_PURCHASED, {
              product_id: product.id,
              value: Number(total) || 0, currency: "INR",
              event_id: response.razorpay_payment_id,
              transaction_id: response.razorpay_payment_id, // GA4 purchase de-dupe key
              ...utm,
            });
          } catch {
            toast.error("Payment verification failed. Contact support.");
          }
        },
        prefill: { name, email: buyerEmail, contact: buyerPhone },
        theme: { color: hostAccent },
        modal: {
          ondismiss: () => {
            setPaymentLoading(false);
            toast("Payment cancelled — you can try again when ready.", { icon: "🫤" });
          },
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setPaymentLoading(false);
        toast.error(resp?.error?.description || "Payment failed — please try again.");
      });
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to initiate payment");
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { data } = await downloadProduct(downloadToken);
      setDownloadInfo(data);
      const url = safeUrl(data.file_url);
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      } else {
        toast.error("Download link is invalid. Contact the seller.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  // ── Lost-link recovery ───────────────────────────────────────
  const handleResendStart = async () => {
    if (!email) {
      toast.error("Enter the email you purchased with");
      return;
    }
    setResending(true);
    try {
      await sendOtp({ email: buyerEmail, name });
      setResendStage("otp");
      toast.success("Verification code sent to your email");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send code");
    } finally {
      setResending(false);
    }
  };

  const handleResendConfirm = async () => {
    if (resendOtp.length !== 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    setResending(true);
    try {
      const { data } = await resendProductLink({
        product_id: product.id,
        buyer_email: buyerEmail,
        otp: resendOtp,
      });
      if (data.download_token) {
        setDownloadToken(data.download_token);
        setStep("done");
        toast.success("Download link restored!");
      } else {
        toast.success(data.message || "If a purchase exists, a link is on its way.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not resend link");
    } finally {
      setResending(false);
    }
  };

  if (loading)
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <SlotPulse size={48} label="Loading product" />
      </div>
    );
  if (!product)
    return (
      <RenamedHostRedirect username={username}>
        <div className="text-center py-20 text-muted">Product not found</div>
      </RenamedHostRedirect>
    );

  // An id or legacy slug in the URL → the canonical slug URL (keeps ?dl=…).
  if (product.slug && (product.slug !== productKey || legacyPath)) {
    return <Navigate to={`${productPathFor(username, product.slug)}${checkoutPage ? "/checkout" : ""}${search}`} replace />;
  }

  const summary = product.short_description?.trim();
  const overview = overviewText(product.long_description || "").trim() || product.description?.trim() || summary || "";
  const intro = summary || overview.split(/(?<=[.!?])\s|\n/)[0];
  const host = product.profiles;
  const hostName = host?.name || username;
  const productType = TYPE_LABELS[product.type] || TYPE_LABELS.other;
  const isFree = Number(product.price) === 0;
  const formattedTotal = formatPrice(total);
  const productPrice = isFree ? "Free" : formatPrice(Number(product.price));
  const deliveryLabel = isFree ? "Instant download after a quick email check" : "Download after payment";
  const accessNote = isFree
    ? "Verify your email to download for free. No payment is required."
    : "Verify your email and complete payment to get the download link.";
  const showMobilePurchase = !checkoutPage && step === "details";
  const cover = product.thumbnail_url || product.cover_image;
  const productPath = productPathFor(username, product.slug || productKey);
  const meta = productMeta({ product, host: host || {} });
  // Visible FAQ = the same Q&A the FAQPage JSON-LD carries.
  const faqs = catalogFaqs({ kind: "product", host: host || {}, item: product });
  const updated = updatedLabel(product.updated_at);
  const canonical = `${SITE_URL}${productPath}`;
  const isPreview = searchParams.get("preview") === "1";


  return (
    <div ref={pageRef} className={`pp-page ${!checkoutPage && heroHidden ? "is-scrolled" : ""} relative isolate min-h-screen text-ink ${checkoutPage ? "bg-canvas" : "bg-canvas lg:bg-pink-100"}`}>
      {/* Minimalist purchase fields: label above (already in the markup) + a clean
          bottom border instead of the heavy fb-input outline. Same colours; focus
          underlines in the product's accent. */}
      <style>{`
        .pp-page .fb-input {
          min-height: 44px;
          padding: 0.5rem 0.125rem;
          border: 0;
          border-bottom: 1.5px solid var(--color-line);
          border-radius: 0;
          background: transparent;
          transition: border-color 0.18s ease;
        }
        .pp-page .fb-input::placeholder { color: var(--text-muted); }
        /* Section titles are ink (--fg-heading); maroon stays for brand + actions. */
        .pp-page h2 { color: var(--fg-heading); }
        .pp-page .fb-input:focus {
          border-color: transparent;
          border-bottom-color: var(--product-accent-ink);
          box-shadow: none;
        }
      `}</style>
      <Seo
        title={meta.title}
        description={meta.description}
        canonical={canonical}
        image={product.thumbnail_url || host?.profile_image || `${SITE_URL}/og-image.png`}
        robots={checkoutPage ? "noindex" : catalogRobots(host || {}, isPreview)}
        jsonLd={[productGraphJsonLd({ product, username, siteUrl: SITE_URL, faqs })]}
      />
      {!checkoutPage && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem] overflow-hidden bg-maroon sm:h-[29rem]">
          <ProductHeroArtwork />
        </div>
      )}
      {!checkoutPage && (
        <DetailSummary visible={heroHidden} title={product.title} badge={productType}>
          by {hostName} · {productPrice} · {deliveryLabel}
        </DetailSummary>
      )}
      <div className="app-container pb-12 pt-6 sm:pb-20 sm:pt-9">
        {!checkoutPage && <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-x-2 text-sm text-blush max-lg:whitespace-nowrap max-lg:overflow-hidden lg:mb-5 lg:flex-wrap">
          <Link to="/" className="text-blush hover:text-white hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/${username}`} className="text-blush hover:text-white hover:underline">{hostName}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="break-words font-semibold text-white max-lg:truncate">{product.title}</span>
        </nav>}

        <div className={checkoutPage ? "mx-auto grid max-w-[68rem] items-stretch gap-4 md:grid-cols-[minmax(14rem,0.9fr)_minmax(0,2.1fr)]" : "grid grid-cols-1 items-start gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]"}>
          {checkoutPage && (
            <aside className="min-w-0 self-start overflow-hidden rounded-3xl border border-maroon-200 bg-white">
              <div className="relative aspect-[16/10] w-full bg-[var(--profile-accent-light)]">
                <img
                  src={cover || "/service-og-default.jpg"}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <Link to={productPath} aria-label="Back to product" className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-neutral-700 shadow-sm hover:bg-white hover:text-ink hover:no-underline">
                  <ArrowLeft size={15} aria-hidden="true" /> Back
                </Link>
              </div>
              <div className="p-5">
                <h1 className="break-words font-heading text-xl font-bold !text-[color:var(--product-accent-ink)]">{product.title}</h1>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1"><FileText size={14} aria-hidden="true" />{productType}</span>
                  <span className="inline-flex items-center gap-1"><Download size={14} aria-hidden="true" />{deliveryLabel}</span>
                </div>
                {(summary || overview) && (
                  <>
                    <p className="mt-3 line-clamp-2 break-words text-sm leading-relaxed text-muted">{summary || overview}</p>
                    <Link to={productPath} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[color:var(--product-accent-ink)]">
                      Read more <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </>
                )}
                <Link to={`/${username}`} className="mt-3 flex items-center gap-2 border-t border-maroon-100 pt-3 text-sm text-neutral-700 hover:text-[color:var(--product-accent-ink)]">
                  <HostPhoto src={host?.profile_image} className="h-7 w-7 shrink-0 rounded-full object-cover"
                    fallback={<UserRound size={17} aria-hidden="true" />} />
                  <span className="break-words">By <strong>{hostName}</strong></span>
                </Link>
                <div className="mt-4 rounded-xl bg-[var(--profile-accent-light)] p-3">
                  <dl className="space-y-2 text-sm tabular-nums">
                    <div className="flex justify-between gap-2"><dt>Product price</dt><dd>{productPrice}</dd></div>
                    {!isFree && fee > 0 && (
                      <div className="flex justify-between gap-2"><dt>Booking fee</dt><dd>{formatPrice(fee)}</dd></div>
                    )}
                    {!isFree && gst > 0 && (
                      <div className="flex justify-between gap-2"><dt>GST on fee</dt><dd>{formatPrice(gst)}</dd></div>
                    )}
                    <div className="flex justify-between gap-2 border-t border-maroon-200 pt-2 font-bold text-[color:var(--product-accent-ink)]">
                      <dt>Total</dt><dd>{isFree ? productPrice : formattedTotal}</dd>
                    </div>
                  </dl>
                  {isFree ? (
                    <p className="mt-2 text-xs leading-relaxed text-muted">No payment is required.</p>
                  ) : (fee > 0 || gst > 0) && (
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      {fee > 0 && gst > 0
                        ? "The total includes the booking fee and GST on that fee."
                        : fee > 0 ? "The total includes the booking fee." : "The total includes applicable GST."}
                    </p>
                  )}
                </div>
              </div>
            </aside>
          )}
          {!checkoutPage && <header id="product-hero" className="min-w-0 pb-1 text-blush lg:pb-4 lg:col-start-1 lg:row-start-1">
            <p className="hidden text-sm font-bold lg:block">{productType}</p>
            <h1 className="break-words font-heading text-3xl font-extrabold leading-tight tracking-tight !text-white sm:text-4xl lg:mt-2 lg:text-5xl">
              {product.title}
            </h1>
            {intro && (
              <p className={`mt-2 max-w-xl break-words text-base leading-relaxed text-blush lg:mt-3 lg:text-lg ${!summary && intro === overview ? "max-lg:hidden" : "max-lg:line-clamp-2"}`}>
                {intro}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm lg:mt-4 lg:gap-x-5">
              <span className="inline-flex items-center gap-2"><Download size={17} aria-hidden="true" /> {deliveryLabel}</span>
              <Link to={`/${username}`} className="inline-flex items-center gap-2 text-white hover:text-white hover:underline max-lg:order-last max-lg:w-full lg:border-l lg:border-white/30 lg:pl-4">
                <span className="lg:hidden"><HostPhoto src={host?.profile_image} className="h-6 w-6 rounded-full object-cover"
                  fallback={<UserRound size={17} aria-hidden="true" />} /></span>
                <UserRound size={17} className="hidden lg:block" aria-hidden="true" /> By {hostName}
              </Link>
              {Number(product.purchase_count) > 0 && (
                <span className="inline-flex items-center gap-1 lg:gap-2 lg:border-l lg:border-white/30 lg:pl-4">
                  {isFree ? <Download size={17} aria-hidden="true" /> : <ShoppingBag size={17} aria-hidden="true" />}{" "}
                  {Number(product.purchase_count).toLocaleString("en-IN")} {isFree ? (Number(product.purchase_count) === 1 ? "download" : "downloads") : "sold"}
                </span>
              )}
            </div>
          </header>}

          <div className={checkoutPage ? "min-w-0" : `min-w-0 space-y-4 ${showMobilePurchase && !cover ? "hidden lg:block" : ""} lg:col-start-2 lg:row-span-2 lg:row-start-1 ${step === "details" ? "product-sidebar lg:sticky lg:top-[calc(4.5rem+1px)] motion-safe:transition-[top] motion-safe:duration-200" : ""}`}>
            {!checkoutPage && <>
            <section id="product-purchase" aria-label="Purchase options" className="overflow-hidden rounded-3xl border border-maroon-100 bg-white shadow-lg">
              <div
                className={`grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${heroHidden ? "lg:grid-rows-[0fr] lg:opacity-0" : ""}`}
                data-product-thumbnail
              >
                <div className="min-h-0 overflow-hidden">
                  {cover ? (
                    <img src={cover} alt={`${product.title} cover`} className="block aspect-[16/10] w-full bg-[var(--profile-accent-light)] object-contain" />
                  ) : (
                    <div aria-hidden="true" className="grid aspect-[16/10] place-items-center bg-gradient-to-br from-[color:var(--profile-accent-light)] to-[color-mix(in_srgb,var(--profile-accent)_25%,white)] text-[color:var(--product-accent-ink)]">
                      <div className="rounded-2xl border border-white/80 bg-white/75 p-7 shadow-lg">
                        <Package size={56} strokeWidth={1.25} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="hidden p-5 sm:p-6 lg:block">
                <p className="font-heading text-3xl font-semibold tabular-nums">{productPrice}</p>
                {!isFree && (fee > 0 || gst > 0) && (
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {fee > 0 && <span>+ {formatPrice(fee)} Platform Fee</span>}
                    {gst > 0 && <span>{fee > 0 ? " and " : "+ "}{formatPrice(gst)} GST</span>}
                    {" "}at checkout.
                  </p>
                )}
                {step === "details" && (
                  <Link
                    to={`${productPath}/checkout`}
                    className={`mt-4 w-full ${BUY_CTA_CLASS}`}
                  >
                    {isFree ? "Get it for free" : "Buy now"}
                  </Link>
                )}
                <p className="mt-3 text-sm text-neutral-700">{accessNote}</p>
                <ul className="mt-4 space-y-3 border-t border-maroon-100 pt-4 text-sm text-neutral-700">
                  <li className="flex items-center gap-3"><FileText size={18} className="text-[color:var(--product-accent-ink)]" aria-hidden="true" /> {productType}</li>
                  <li className="flex items-center gap-3"><Download size={18} className="text-[color:var(--product-accent-ink)]" aria-hidden="true" /> {deliveryLabel}</li>
                  <li className="flex items-center gap-3"><ShieldCheck size={18} className="text-[color:var(--product-accent-ink)]" aria-hidden="true" /> Email verification</li>
                </ul>
              </div>
            </section>

            </>}

            <section
              id="product-checkout"
              aria-label="Product checkout"
              tabIndex={-1}
              hidden={!checkoutPage && step === "details"}
              className={step === "otp" ? "min-w-0" : checkoutPage ? "h-full min-w-0 rounded-3xl border border-maroon-200 bg-white p-5 sm:p-6" : "fb-card min-w-0 scroll-mt-24 p-5 sm:p-6"}
            >
            {step === "otp" && (
              <OtpVerification
                tc={hostAccent} email={buyerEmail} otp={otp} setOtp={(v) => { setOtp(v); setOtpError(""); }}
                verifying={verifying} otpSending={otpSending} resendIn={resendIn} error={otpError}
                onBack={() => { setOtp(""); setStep("details"); }}
                onVerify={handleVerify} onResend={handleSendOtp}
                verifyLabel={isFree ? "Verify & Get Download" : "Verify & Continue to Payment"}
              />
            )}
            {/* Step: details */}
            {step === "details" && (
              <>
                <h2 className={checkoutPage ? "mb-2 font-heading text-2xl font-bold !text-[color:var(--product-accent-ink)]" : "mb-2 text-lg font-bold"}>
                  {Number(product.price) === 0
                    ? "Get this for free"
                    : "Complete your purchase"}
                </h2>
                <p className="mb-5 text-sm leading-relaxed text-muted">{accessNote}</p>
                <div className="space-y-4">
                  <div className={checkoutPage ? "grid gap-x-5 gap-y-4 sm:grid-cols-2" : "grid grid-cols-1 gap-4"}>
                    <div>
                      <label htmlFor="product-name" className="block text-sm font-medium mb-1">
                        Your Name <span aria-hidden="true" className="text-error-fg">*</span>
                      </label>
                      <input
                        type="text"
                        id="product-name"
                        placeholder="Enter your name"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="fb-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="product-email" className="block text-sm font-medium mb-1">
                        Email Address <span aria-hidden="true" className="text-error-fg">*</span>
                      </label>
                      <input
                        type="email"
                        id="product-email"
                        placeholder="Enter your email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="fb-input"
                      />
                      <p className="text-xs text-muted mt-1">
                        We’ll send your code and download link here.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="product-phone" className="block text-sm font-medium mb-1">
                        WhatsApp number <span aria-hidden="true" className="text-error-fg">*</span>
                      </label>
                      <input
                        type="tel"
                        id="product-phone"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="fb-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="product-state" className="block text-sm font-medium mb-1">
                        State <span aria-hidden="true" className="text-error-fg">*</span>
                      </label>
                      <BillingStateInput
                        id="product-state"
                        required
                        value={buyerState.name}
                        onChange={(name, code) => setBuyerState({ name, code })}
                      />
                    </div>
                  </div>
                  {!isFree && (
                    <GstInvoiceDetails prefix="product" showGstDetails={showGstDetails} setShowGstDetails={setShowGstDetails}
                      gstin={gstin} setGstin={setGstin} buyerAddress={buyerAddress} setBuyerAddress={setBuyerAddress} />
                  )}
                  <button
                    onClick={handleSendOtp}
                    disabled={otpSending || !checkoutDetailsValid}
                    className="btn w-full !rounded-full py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                    style={{ background: "var(--profile-accent)", color: "var(--profile-accent-text)" }}
                  >
                    {otpSending ? "Sending..." : "Send OTP"}
                  </button>

                  {/* Lost-link recovery */}
                  <div className="text-center pt-1">
                    {!resendOpen ? (
                      <button
                        type="button"
                        onClick={() => setResendOpen(true)}
                        className="text-xs text-muted hover:text-muted underline"
                      >
                        Already purchased? Resend my download link
                      </button>
                    ) : (
                      <div className="bg-neutral-50 rounded-xl p-4 text-left mt-2">
                        <p className="text-sm font-medium mb-2">Resend download link</p>
                        {resendStage === "idle" ? (
                          <>
                            <p className="text-xs text-muted mb-3">
                              We'll email a fresh link to the address you bought with above.
                            </p>
                            <button
                              type="button"
                              onClick={handleResendStart}
                              disabled={resending || !email}
                              className="btn w-full text-white py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                              style={{ background: "var(--profile-accent)", color: "var(--profile-accent-text)" }}
                            >
                              {resending ? "Sending..." : "Send verification code"}
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="text-xs text-muted mb-2">
                              Enter the 6-digit code sent to <strong>{email}</strong>
                            </p>
                            <input
                              type="text"
                              aria-label="Email verification code"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              placeholder="000000"
                              className="fb-input text-center tracking-[0.4em] font-mono mb-3"
                              value={resendOtp}
                              onChange={(e) => setResendOtp(e.target.value.replace(/\D/g, ""))}
                            />
                            <button
                              type="button"
                              onClick={handleResendConfirm}
                              disabled={resending || resendOtp.length !== 6}
                              className="btn w-full text-white py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                              style={{ background: "var(--profile-accent)", color: "var(--profile-accent-text)" }}
                            >
                              {resending ? "Verifying..." : "Verify & restore link"}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Step: payment */}
            {step === "payment" && (
              <div className="text-center max-w-xs mx-auto">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{ background: "var(--profile-accent-light)" }}
                >
                  <svg
                    className="w-7 h-7"
                    style={{ color: "var(--product-accent-ink)" }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                    />
                  </svg>
                </div>
                <h2 className="font-bold mb-1">Complete Payment</h2>
                <p className="text-sm text-muted mb-5">
                  You'll receive a secure download link after payment
                </p>
                <div className="bg-neutral-50 rounded-xl p-4 text-sm text-left mb-5">
                  <div className="flex justify-between mb-1">
                    <span className="text-muted">Product</span>
                    <span>{formatPrice(Number(product.price))}</span>
                  </div>
                  {fee > 0 && (
                    <div className="flex justify-between mb-1">
                      <span className="text-muted">Platform Fee</span>
                      <span>₹{fee}</span>
                    </div>
                  )}
                  {gst > 0 && (
                    <div className="flex justify-between mb-1">
                      <span className="text-muted">GST on Platform Fee</span>
                      <span>₹{gst}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-base pt-2 border-t">
                    <span>Total</span>
                    <span style={{ color: "var(--product-accent-ink)" }}>{formattedTotal}</span>
                  </div>
                </div>
                <button
                  onClick={handlePayment}
                  disabled={paymentLoading}
                  className="btn w-full text-white py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ background: "var(--profile-accent)", color: "var(--profile-accent-text)" }}
                >
                  {paymentLoading
                    ? "Opening payment..."
                    : `Pay ${formattedTotal} with Razorpay`}
                </button>
                <p className="text-xs text-muted mt-2">
                  UPI · Card · Wallet accepted
                </p>
              </div>
            )}

            {/* Step: done */}
            {step === "done" && (
              <div className="text-center">
                <div className="w-16 h-16 bg-success-bg rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-8 h-8 text-success-fg"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h2 className="text-xl font-bold !text-success-fg mb-1">
                  {Number(product.price) === 0 ? "You got it!" : "Purchase Complete!"}
                </h2>
                <p className="text-sm text-muted mb-6">
                  {downloadInfo
                    ? `${downloadInfo.downloads_remaining} download${downloadInfo.downloads_remaining !== 1 ? "s" : ""} remaining`
                    : "Ready to download"}
                </p>
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="btn w-full bg-ink text-white py-3 text-sm font-semibold hover:bg-neutral-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-3"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                  </svg>
                  {downloading ? "Opening..." : `Download ${product.title}`}
                </button>
                <p className="text-xs text-muted">
                  Link expires in 24 hours · Max 3 downloads · A copy has been
                  sent to {email || "your email"}
                </p>
                <Link
                  to={`/${username}`}
                  className="block mt-4 text-sm hover:underline"
                  style={{ color: "var(--product-accent-ink)" }}
                >
                  Back to {host?.name}'s profile
                </Link>
              </div>
            )}
            {step === "details" && !isFree && (
              <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
                <ShieldCheck size={15} aria-hidden="true" /> Payments secured by Razorpay
              </p>
            )}
            </section>
          </div>

          {!checkoutPage && <article className="min-w-0 rounded-3xl border border-maroon-100 bg-white shadow-sm lg:col-start-1 lg:row-start-2">
            <DetailSectionNav
              id="product-section-nav"
              label="Product sections"
              activeSection={activeSection}
              sections={PRODUCT_SECTIONS.map(section =>
                section.id === "product-faq" ? { ...section, count: faqs.length } : section
              )}
            />
            <div className="divide-y divide-rose-100 px-6 max-lg:[&>section>h2]:text-base max-lg:[&>section>h2]:font-bold max-lg:[&>section>h2]:!text-ink">
              <section id="product-about" className="scroll-mt-32 py-6">
                <h2 className="font-heading text-2xl font-extrabold">About {product.title}</h2>
                {/* Answer-first summary (AEO/GEO) — the data-built meta description. */}
                {!summary && !product.long_description && <p className="mt-3 text-sm leading-relaxed text-neutral-700 max-lg:hidden">{meta.description}</p>}
                {updated && <p className="mt-1 text-xs text-muted"><time dateTime={product.updated_at}>{updated}</time></p>}
                {product.long_description && overviewText(product.long_description) ? (
                  <div className="listing-overview mt-3 text-sm text-neutral-700"
                    dangerouslySetInnerHTML={{ __html: overviewHtml(product.long_description) }} />
                ) : (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-700">
                    {overview || `${product.title} is a downloadable ${productType} by ${hostName}.`}
                  </p>
                )}
              </section>
              <section id="product-included" className="scroll-mt-32 py-6">
                <h2 className="font-heading text-2xl font-extrabold">What's included</h2>
                {product.included_items?.length ? (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-neutral-700 marker:text-[color:var(--product-accent-ink)]">
                    {product.included_items.map((item, i) => <li key={i} className="break-words">{item}</li>)}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-neutral-700">A downloadable copy of {product.title}.</p>
                )}
                <dl className="mt-4 grid grid-cols-1 divide-y divide-[color:color-mix(in_srgb,var(--product-accent-ink)_28%,transparent)] rounded-xl border border-maroon-100 bg-[var(--profile-accent-light)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {[
                    { label: "Format", value: productType, Icon: FileText },
                    { label: "Price", value: productPrice, Icon: Tag },
                    { label: "Delivery", value: deliveryLabel, Icon: Download },
                  ].map(({ label, value, Icon }) => (
                    <div key={label} className="min-w-0 px-3 py-2.5 text-left">
                      <dt className="flex items-center gap-2 text-xs font-semibold text-muted">
                        <Icon size={15} className="shrink-0 text-[color:var(--product-accent-ink)]" aria-hidden="true" /> {label}
                      </dt>
                      <dd className="mt-1 break-words pl-[calc(15px+0.5rem)] text-sm font-medium text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section id="product-maker" className="scroll-mt-32 py-6">
                <h2 className="font-heading text-2xl font-extrabold">Host</h2>
                <div className="mt-3">
                  <DetailHostCard
                    vendor={{ ...host, name: hostName, username: host?.username || username }}
                    checkoutPath={`${productPath}/checkout`}
                  />
                </div>
              </section>
              <section id="product-delivery" className="scroll-mt-32 py-6">
                <h2 className="font-heading text-2xl font-extrabold">How you get it</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-neutral-700 marker:font-semibold marker:text-[color:var(--product-accent-ink)]">
                  <li>Enter your name, email and state.</li>
                  <li>Enter the code we send by email.</li>
                  {!isFree && <li>Pay with Razorpay.</li>}
                  <li>Download here or use the link in your email.</li>
                </ol>
                {product.important_note && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink">{product.important_note}</p>}
                <p className="mt-4 text-sm text-muted">
                  Up to 3 downloads per link within 24 hours.{" "}
                  <Link to="/refund" className="font-semibold text-[color:var(--product-accent-ink)] underline underline-offset-4">Refund policy</Link>
                </p>
              </section>
              <section id="product-faq" className="scroll-mt-32 py-6">
                <h2 className="font-heading text-2xl font-extrabold">Frequently asked questions</h2>
                <div className="mt-4 space-y-2">
                  {faqs.map(({ q: question, a: answer }, index) => {
                    const isOpen = openFaq === index;
                    const answerId = `product-faq-answer-${index}`;

                    return (
                      <div key={question} className={`rounded-xl border border-maroon-100 ${isOpen ? "bg-[var(--profile-accent-light)]" : ""}`}>
                        <h3 className="m-0">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={answerId}
                          onClick={() => setOpenFaq(isOpen ? null : index)}
                          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-4 py-2 text-left text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--product-accent-ink)]"
                        >
                          {question}
                          <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform duration-300 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} />
                        </button>
                        </h3>
                        <div
                          id={answerId}
                          aria-hidden={!isOpen}
                          className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                        >
                          <div className="min-h-0 overflow-hidden">
                            <p className="px-4 pb-3 text-sm leading-relaxed text-neutral-700">{answer}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section id="product-reviews" className="scroll-mt-32 py-6">
                <h2 className="mb-4 font-heading text-xl font-extrabold tracking-tight !text-ink">Reviews</h2>
                <ListingReviews username={username} key={product.id} reviews={localListingReviews(username, product.slug, 'product', product.reviews)} />
              </section>
            </div>
          </article>}
        </div>

        {showMobilePurchase && (
          <MobileProductSummary
            product={product} cover={cover} hostName={hostName} productType={productType}
            productPrice={productPrice} isFree={isFree} fees={fee + gst}
            formattedTotal={formattedTotal} checkoutPath={`${productPath}/checkout`}
          />
        )}
        {!checkoutPage && (
          <footer className="max-lg:pb-[calc(4rem+env(safe-area-inset-bottom))] lg:mr-[calc(19rem+1.25rem)] xl:mr-[calc(21rem+1.25rem)]">
            <PoweredByMeeticulous />
          </footer>
        )}
      </div>
    </div>
  );
};

export default ProductPurchase;
