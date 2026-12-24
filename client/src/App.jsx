import { Suspense, useState, useMemo, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, useLocation, useParams, Navigate, Outlet } from 'react-router-dom';
import ChromeContext from './context/ChromeContext';
import toast from 'react-hot-toast';
import BrandToaster from './components/common/BrandToaster';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import PageGuides, { GUIDES_IN_PAGE } from './components/common/PageGuides';
import useFeatureFlags from './hooks/useFeatureFlags';
import useIsMobile from './hooks/useIsMobile';
import KycNudgeStrip from './components/dashboard/KycNudgeStrip';
import ProtectedRoute from './components/common/ProtectedRoute';
import HostRoute from './components/common/HostRoute';
import GuestRoute from './components/common/GuestRoute';
import AnalyticsBridge from './components/common/AnalyticsBridge';
import ConsentBanner from './components/common/ConsentBanner';
import ScrollToTop from './components/common/ScrollToTop';
import ToExplore from './components/explore/ToExplore';
import ForHeroFit from './components/common/ForHeroFit';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';
import { EeStroke } from './components/loaders/MeeticulousLoader';
import { hostSeedColor } from './utils/hostSeed';
import { useAuth } from './context/AuthContext';
import { useFeature, useFeatures } from './context/FeatureContext';
import { syncPushSubscription } from './utils/push';

// Community-shell routes that render inside CommunityLayout (which carries its own
// top bar under community_v2). Profile pages (/community/<slug>, /team) are NOT
// here — they keep the global navbar.
const inCommunityShell = (p) => p === '/community' || p === '/community/new' || p === '/community/alerts'
  || p.startsWith('/community/s/') || p.startsWith('/community/tag/') || p.startsWith('/community/t/') || p.startsWith('/community/p/');
import { KycProvider } from './context/KycContext';
import { captureReferral, redeemGiftLink, getMe } from './services/api';
import { captureAttribution } from './utils/attribution';
import lazyWithRetry from './utils/lazyWithRetry';
import { RESERVED_FIRST_SEGMENTS } from './config/reservedSegments';

// lazyWithRetry wraps React.lazy: it retries transient chunk-fetch failures and,
// on a stale-chunk-after-deploy 404, does a one-shot full reload to pull the
// fresh build — instead of throwing an unrecoverable white screen.
const lazy = lazyWithRetry;

// Signed-in shells (host / admin / guest) are lazy too: public visitors never
// render them, so they stay out of the public entry bundle. They suspend into
// the route-level <Suspense> below like every lazy page.
const DashboardLayout = lazy(() => import('./components/common/DashboardLayout'));
const DashboardLayoutV2 = lazy(() => import('./components/common/DashboardLayoutV2'));
const OverviewLayout = lazy(() => import('./components/common/OverviewLayout'));
const AdminLayout = lazy(() => import('./components/common/AdminLayout'));
const GuestLayout = lazy(() => import('./components/common/GuestLayout'));

// Bottom-right floating circle: re-opens the cookie/consent banner. It replaced
// the Bolt (now Tithi) support-chat launcher site-wide (owner request 2026-10-31).
// Exception: the Help pages mount the Tithi widget in that same corner instead,
// because their "Chat with Tithi" card opens it via the 'bolt:open' event.
const CookieButton = lazy(() => import('./components/common/CookieButton'));
const BotWidget = lazy(() => import('./components/common/BotWidget'));
const HELP_PAGE = /^\/help(\/|$)/;
const OpeningTakeover = lazy(() => import('./components/opening/OpeningTakeover'));

// ── Route-level lazy loading ──────────────────────────────────────────────────
// Guard components stay eager (always needed, small); layouts are lazy (above).
// Every page component is lazy — only downloaded when the route is visited.

// Public pages
const Home           = lazy(() => import('./pages/Home'));
const AgentTithi     = lazy(() => import('./pages/AgentTithi'));
const UnifiedLogin   = lazy(() => import('./pages/UnifiedLogin'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword  = lazy(() => import('./pages/ResetPassword'));
const ErrorPage      = lazy(() => import('./pages/ErrorPage'));
const Offline        = lazy(() => import('./pages/Offline'));
const Help           = lazy(() => import('./pages/Help'));
const HelpDocs       = lazy(() => import('./pages/HelpDocs'));
const HelpDoc        = lazy(() => import('./pages/HelpDoc'));
const Support        = lazy(() => import('./pages/Support'));
const Contact        = lazy(() => import('./pages/Contact'));
const ReportBug      = lazy(() => import('./pages/ReportBug'));
const Privacy        = lazy(() => import('./pages/Privacy'));
const Terms          = lazy(() => import('./pages/Terms'));
const MembershipTerms = lazy(() => import('./pages/MembershipTerms'));
const Refund         = lazy(() => import('./pages/Refund'));
const GuestTerms     = lazy(() => import('./pages/GuestTerms'));
const HostAgreement  = lazy(() => import('./pages/HostAgreement'));
const HostFees       = lazy(() => import('./pages/HostFees'));
const EarningsCalculator = lazy(() => import('./pages/EarningsCalculator'));
const ToolsIndex = lazy(() => import('./pages/tools/ToolsIndex'));
const TemplatesIndex = lazy(() => import('./pages/TemplatesIndex'));
const NoShowCalculator = lazy(() => import('./pages/tools/NoShowCalculator'));
const GstCalculator = lazy(() => import('./pages/tools/GstCalculator'));
const Glossary = lazy(() => import('./pages/Glossary'));
const GlossaryTerm = lazy(() => import('./pages/GlossaryTerm'));
const Press = lazy(() => import('./pages/Press'));
const Security = lazy(() => import('./pages/Security'));
const Newsletter = lazy(() => import('./pages/Newsletter'));
const Links = lazy(() => import('./pages/links/Links'));
const Stats = lazy(() => import('./pages/Stats'));
const Unsubscribe    = lazy(() => import('./pages/Unsubscribe'));
const About          = lazy(() => import('./pages/About'));
const Careers        = lazy(() => import('./pages/Careers'));
const JobDetail      = lazy(() => import('./pages/JobDetail'));
const Enterprise     = lazy(() => import('./pages/Enterprise'));
const HowItWorks     = lazy(() => import('./pages/HowItWorks'));
// SEO discovery hubs — crawlable directories that internally link every
// /for/* profession page (Solutions) and /compare/* competitor page (Compare).
const Solutions      = lazy(() => import('./pages/Solutions'));
const Compare        = lazy(() => import('./pages/Compare'));

// Competitor comparison pages (/compare/*, formerly /lp/*). Pages not yet rebuilt
// still draw their own header/footer and call useHideChrome() to drop the global nav.
const BookASlothVsMeeticulous = lazy(() => import('./pages/compare/BookASlothVsMeeticulous'));
const TopmateVsMeeticulous = lazy(() => import('./pages/compare/TopmateVsMeeticulous'));
const CalendlyAlternative  = lazy(() => import('./pages/compare/CalendlyAlternative'));
const SetmoreAlternative   = lazy(() => import('./pages/compare/SetmoreAlternative'));
const AcuityAlternative    = lazy(() => import('./pages/compare/AcuityAlternative'));
const SimplybookAlternative = lazy(() => import('./pages/compare/SimplybookAlternative'));
const ZohoBookingsAlternative = lazy(() => import('./pages/compare/ZohoBookingsAlternative'));
const CalComAlternative    = lazy(() => import('./pages/compare/CalComAlternative'));
const TidyCalAlternative   = lazy(() => import('./pages/compare/TidyCalAlternative'));

// Vendor auth: Google signup/login, plus LinkedIn behind the host_linkedin_login flag
const BecomeAHost    = lazy(() => import('./pages/BecomeAHost'));
const InviteLanding  = lazy(() => import('./pages/InviteLanding'));
// Host + guest login share one page (UnifiedLogin); /login-as-vendor is kept as an
// alias so server OAuth callbacks and old links still resolve (never linked publicly).
const Changelog      = lazy(() => import('./pages/Changelog'));
const ChangelogRelease = lazy(() => import('./pages/ChangelogRelease'));
const Pricing        = lazy(() => import('./pages/Pricing'));
const AppointmentBookingSoftware = lazy(() => import('./pages/AppointmentBookingSoftware'));
const Blog           = lazy(() => import('./pages/Blog'));
const WallOfLove     = lazy(() => import('./pages/WallOfLove'));
const SubmitReview   = lazy(() => import('./pages/SubmitReview'));
const Opening        = lazy(() => import('./pages/Opening'));
const Inaugurators   = lazy(() => import('./pages/Inaugurators'));
const BlogPost       = lazy(() => import('./pages/BlogPost'));
const CommunityFeed  = lazy(() => import('./pages/community/CommunityFeed'));
const CommunityAlerts = lazy(() => import('./pages/community/CommunityAlerts'));
const NewPost        = lazy(() => import('./pages/community/NewPost'));
const CommunitySpace = lazy(() => import('./pages/community/CommunitySpace'));
const CommunityTag   = lazy(() => import('./pages/community/CommunityTag'));
const CommunityItem  = lazy(() => import('./pages/community/CommunityItem'));
const CommunityGuidelines = lazy(() => import('./pages/community/CommunityGuidelines'));
const ContributorShubham = lazy(() => import('./pages/community/ContributorShubham'));
const ContributorTithi = lazy(() => import('./pages/community/ContributorTithi'));
const CommunityTeam   = lazy(() => import('./pages/community/CommunityTeam'));
const Moments        = lazy(() => import('./pages/Moments'));
const MomentPage     = lazy(() => import('./pages/MomentPage'));
const GoogleAuthDone = lazy(() => import('./pages/GoogleAuthDone'));
const LinkedinAuthDone = lazy(() => import('./pages/LinkedinAuthDone'));

// Vendor Onboarding (Google-first 7-step flow)
const GoogleStart     = lazy(() => import('./pages/onboarding/GoogleStart'));
// Signup v2 (founder 2026-12-20): build first, Google last. Behind onboarding_v2.
const SignupV2        = lazy(() => import('./pages/onboarding/v2/SignupV2'));
const PublishV2       = lazy(() => import('./pages/onboarding/v2/PublishV2'));
const PageStep        = lazy(() => import('./pages/onboarding/PageStep'));
const ServiceStep     = lazy(() => import('./pages/onboarding/ServiceStep'));
const PlansStep       = lazy(() => import('./pages/onboarding/PlansStep'));
// The host plan checkout on the shared frame (2026-12-18). Onboarding reaches it through PlansStep.
const PlanCheckout    = lazy(() => import('./pages/upgrade/PlanCheckout'));
const CalendarStep    = lazy(() => import('./pages/onboarding/CalendarStep'));
const LiveStep        = lazy(() => import('./pages/onboarding/LiveStep'));

// Admin login
const AdminLogin = lazy(() => import('./pages/AdminLogin'));

// Host Lab — the host-dashboard redesign prototype. Sample data only, no auth,
// no API, not linked from any nav. Lazy, so it costs nothing until visited.
const HostLab = lazy(() => import('./pages/hostlab/HostLab'));
// QR Design System Playground — isolated modular QR & print design exploration route.
const QrDesignSystemPlayground = lazy(() => import('./pages/preview/QrDesignSystemPlayground'));

// Vendor dashboard
const Dashboard   = lazy(() => import('./pages/Dashboard'));
const Bookings    = lazy(() => import('./pages/Bookings'));
const Earnings    = lazy(() => import('./pages/Earnings'));
const ProfileSetup = lazy(() => import('./pages/ProfileSetup'));
const Availability = lazy(() => import('./pages/Availability'));
const Products    = lazy(() => import('./pages/Products'));
const Courses     = lazy(() => import('./pages/Courses'));
const Memberships = lazy(() => import('./pages/Memberships'));
// Catalog item editors on their own routes (add-new + edit/:id), like services.
const ProductEditor = lazy(() => import('./pages/catalog/ProductEditor'));
const CourseEditor  = lazy(() => import('./pages/catalog/CourseEditor'));
const TierEditor    = lazy(() => import('./pages/catalog/TierEditor'));
const MyMemberships = lazy(() => import('./pages/MyMemberships'));
const MyMembership = lazy(() => import('./pages/MyMembership'));
const MembershipReceipt = lazy(() => import('./pages/MembershipReceipt'));
const MyCourses   = lazy(() => import('./pages/MyCourses'));
const CoursePage  = lazy(() => import('./pages/CoursePage'));
const CourseCheckout = lazy(() => import('./pages/CourseCheckout'));
const CourseEnrolled = lazy(() => import('./pages/CourseEnrolled'));
const HostCoupons = lazy(() => import('./pages/HostCoupons'));
const Testimonials = lazy(() => import('./pages/Testimonials'));
const UpgradePlan = lazy(() => import('./pages/UpgradePlan'));
const Payouts     = lazy(() => import('./pages/Payouts'));
const ChatPage    = lazy(() => import('./pages/ChatPage'));
const ReferEarn   = lazy(() => import('./pages/ReferEarn'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Invoices     = lazy(() => import('./pages/Invoices'));
const Feedback     = lazy(() => import('./pages/Feedback'));

// Studio Client CRM ("Host 360") — Studio+ only, gated server-side.
const ClientsList  = lazy(() => import('./pages/ClientsList'));
const ClientsV2    = lazy(() => import('./pages/ClientsV2'));
const TodayV2      = lazy(() => import('./pages/TodayV2'));
const BookingsV2   = lazy(() => import('./pages/BookingsV2'));
const CatalogV2    = lazy(() => import('./pages/CatalogV2'));
const EarningsV2     = lazy(() => import('./pages/EarningsV2'));
const PayoutsV2      = lazy(() => import('./pages/PayoutsV2'));
const TransactionsV2 = lazy(() => import('./pages/TransactionsV2'));
const InvoicesV2     = lazy(() => import('./pages/InvoicesV2'));
const AvailabilityV2 = lazy(() => import('./pages/AvailabilityV2'));
// dashboard_sections_v2 (ships OFF): graduated Intelligence + Community consoles.
// Insights (Kept): Overview / Revenue / Audience / Demand as one page with tabs.
const Insights         = lazy(() => import('./pages/intelligence/Insights'));
const CommunityActivity = lazy(() => import('./pages/community/CommunityActivity'));
const CommunityMentions = lazy(() => import('./pages/community/CommunityMentions'));
const CommunityAnswer   = lazy(() => import('./pages/community/CommunityAnswer'));
const CommunitySpaces   = lazy(() => import('./pages/community/CommunitySpaces'));
const TestimonialsV2 = lazy(() => import('./pages/TestimonialsV2'));
const ReferEarnV2    = lazy(() => import('./pages/ReferEarnV2'));
const ProfileSetupV2 = lazy(() => import('./pages/ProfileSetupV2'));
// Grow (Kept): one section with tabs — Overview · Your page · Reviews · Refer & earn · Community.
const GrowOverview = lazy(() => import('./pages/grow/GrowOverview'));
const GrowYourPage = lazy(() => import('./pages/grow/YourPage'));
const GrowBadges = lazy(() => import('./pages/grow/GrowBadges'));
const GrowKarma = lazy(() => import('./pages/grow/GrowKarma'));
const Leaderboard = lazy(() => import('./pages/leaderboard/Leaderboard'));
const ListPage = lazy(() => import('./pages/lists/ListPage'));
const ListsIndex = lazy(() => import('./pages/lists/ListsIndex'));
const BadgesIndex = lazy(() => import('./pages/badges/BadgesIndex'));
const BadgeDetail = lazy(() => import('./pages/badges/BadgeDetail'));
// badges_v2 (ships OFF): trophy shelf + a page per badge.
const BadgeShelf = lazy(() => import('./pages/grow/badges/BadgeShelf'));
const BadgePage = lazy(() => import('./pages/grow/badges/BadgePage'));
const GrowCommunity = lazy(() => import('./pages/grow/GrowCommunity'));
const UpgradePlanV2  = lazy(() => import('./pages/UpgradePlanV2'));
const KycHomeV2      = lazy(() => import('./pages/kyc/KycHomeV2'));
const ChatPageV2     = lazy(() => import('./pages/ChatPageV2'));
// Kept Settings (dashboard_v2): grouped rows, pushed sub-screens on phone, two panes on desktop.
const AccountPane       = lazy(() => import('./pages/settings/AccountPane'));
const NotificationsPane = lazy(() => import('./pages/settings/NotificationsPane'));
const IntegrationsPane  = lazy(() => import('./pages/settings/IntegrationsPane'));
const HelpHub           = lazy(() => import('./pages/help/HelpHub'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const PushPrompt = lazy(() => import('./components/common/PushPrompt'));
const ClientDetail = lazy(() => import('./pages/ClientDetail'));

// KYC (host identity verification)
const KycHome      = lazy(() => import('./pages/kyc/KycHome'));
const KycFlow      = lazy(() => import('./pages/kyc/KycFlow'));
const KycStart     = lazy(() => import('./pages/kyc/KycStart'));
const KycBank      = lazy(() => import('./pages/kyc/KycBank'));
const KycAddress   = lazy(() => import('./pages/kyc/KycAddress'));
const KycSubmitted = lazy(() => import('./pages/kyc/KycSubmitted'));

// Service Module v2
const CatalogList     = lazy(() => import('./pages/catalog/CatalogList'));
const ServicesList = lazy(() => import('./pages/services/ServicesList'));
const AddService   = lazy(() => import('./pages/services/AddService'));
const EditService  = lazy(() => import('./pages/services/EditService'));

// Customer (guest) pages
const GuestOverview    = lazy(() => import('./pages/GuestOverview'));
const GuestInvoices    = lazy(() => import('./pages/GuestInvoices'));
const CustomerBookings = lazy(() => import('./pages/CustomerBookings'));
const GuestBookingDetail = lazy(() => import('./pages/GuestBookingDetail'));
const CustomerProfile  = lazy(() => import('./pages/CustomerProfile'));
const CustomerReviews  = lazy(() => import('./pages/CustomerReviews'));
const ReviewPage       = lazy(() => import('./pages/ReviewPage'));
const ManageBooking    = lazy(() => import('./pages/ManageBooking'));
const Loyalty          = lazy(() => import('./pages/Loyalty'));

// Public host / service pages
const HostProfile     = lazy(() => import('./pages/HostProfile'));
const ServiceBooking  = lazy(() => import('./pages/ServiceBooking'));
const EmbedList     = lazy(() => import('./pages/embed/EmbedBooking').then((m) => ({ default: m.EmbedList })));
const EmbedService  = lazy(() => import('./pages/embed/EmbedBooking').then((m) => ({ default: m.EmbedService })));
const ProfileReviews = lazy(() => import('./pages/ProfileReviews'));
const ServiceDetail   = lazy(() => import('./pages/ServiceDetail'));
const ProductPurchase = lazy(() => import('./pages/ProductPurchase'));
const ProductCheckout = lazy(() => import('./pages/ProductCheckout'));

// Admin — Dashboard
const SuperDashboard = lazy(() => import('./pages/admin/SuperDashboard'));

// Admin — Core
const AdminBookings = lazy(() => import('./pages/admin/AdminBookings'));
const AdminServices = lazy(() => import('./pages/admin/AdminServices'));
const AdminMemberships = lazy(() => import('./pages/admin/AdminMemberships'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminPaymentSettings = lazy(() => import('./pages/admin/AdminPaymentSettings'));

// Admin — People
const AdminProviders = lazy(() => import('./pages/admin/AdminProviders'));
const AdminKYC       = lazy(() => import('./pages/admin/AdminKYC'));
const AdminKycOverview = lazy(() => import('./pages/admin/AdminKycOverview'));
const Host360List    = lazy(() => import('./pages/admin/Host360List'));
const AdminActivation = lazy(() => import('./pages/admin/AdminActivation'));
const Host360Detail  = lazy(() => import('./pages/admin/Host360Detail'));
const Guest360List   = lazy(() => import('./pages/admin/Guest360List'));
const Guest360Detail = lazy(() => import('./pages/admin/Guest360Detail'));

// Admin — Finance
const AdminTransactions = lazy(() => import('./pages/admin/AdminTransactions'));
const AdminPayouts      = lazy(() => import('./pages/admin/AdminPayouts'));
const AdminRefunds      = lazy(() => import('./pages/admin/AdminRefunds'));

// Admin — Content
const AdminPages        = lazy(() => import('./pages/admin/AdminPages'));
const AdminBlogs        = lazy(() => import('./pages/admin/AdminBlogs'));
const AdminNewsletter   = lazy(() => import('./pages/admin/AdminNewsletter'));
const AdminFAQ          = lazy(() => import('./pages/admin/AdminFAQ'));
const AdminTestimonials = lazy(() => import('./pages/admin/AdminTestimonials'));

// Admin — Support
const AdminTickets   = lazy(() => import('./pages/admin/AdminTickets'));
const AdminDisputes  = lazy(() => import('./pages/admin/AdminDisputes'));
const AdminReviews   = lazy(() => import('./pages/admin/AdminReviews'));
const AdminCommunity = lazy(() => import('./pages/admin/AdminCommunity'));
const AdminFeedback  = lazy(() => import('./pages/admin/AdminFeedback'));
const AdminBotSupport = lazy(() => import('./pages/admin/AdminBotSupport'));
const AdminSupportChat = lazy(() => import('./pages/admin/AdminSupportChat'));
const SupportInsights = lazy(() => import('./pages/admin/SupportInsights'));

// Admin — Platform
const AdminAppearance    = lazy(() => import('./pages/admin/AdminAppearance'));
const AdminMenuBuilder   = lazy(() => import('./pages/admin/AdminMenuBuilder'));
const AdminFooterBuilder = lazy(() => import('./pages/admin/AdminFooterBuilder'));
const AdminCommunication = lazy(() => import('./pages/admin/AdminCommunication'));
const AdminNotifications = lazy(() => import('./pages/admin/AdminNotifications'));
const AdminCampaigns     = lazy(() => import('./pages/admin/AdminCampaigns'));
const AdminBadges        = lazy(() => import('./pages/admin/AdminBadges'));
const Explore         = lazy(() => import('./pages/Explore'));
const ExploreResults  = lazy(() => import('./pages/ExploreResults'));
const ServicesDirectory  = lazy(() => import('./pages/services/ServicesDirectory'));
const ProfessionServices = lazy(() => import('./pages/services/ProfessionServices'));
const ProfessionLanding  = lazy(() => import('./pages/for/ProfessionLanding'));
const Astrologers        = lazy(() => import('./pages/for/Astrologers'));
const ArchitectPage      = lazy(() => import('./pages/for/ArchitectPage'));
const DentistPage        = lazy(() => import('./pages/for/DentistPage'));
const CharteredAccountants = lazy(() => import('./pages/for/CharteredAccountants'));
const SportsTurf         = lazy(() => import('./pages/for/SportsTurf'));
const LawyersPage        = lazy(() => import('./pages/for/LawyersPage'));
const Pediatricians      = lazy(() => import('./pages/for/Pediatricians'));
const Gynecologists      = lazy(() => import('./pages/for/Gynecologists'));
const Dermatologists     = lazy(() => import('./pages/for/Dermatologists'));
const GeneralPhysicians  = lazy(() => import('./pages/for/GeneralPhysicians'));
const Physiotherapists   = lazy(() => import('./pages/for/Physiotherapists'));
const BusinessConsultants = lazy(() => import('./pages/for/BusinessConsultants'));
const EntSpecialists     = lazy(() => import('./pages/for/EntSpecialists'));
const Ophthalmologists   = lazy(() => import('./pages/for/Ophthalmologists'));
const Nutritionists      = lazy(() => import('./pages/for/Nutritionists'));
const LifeCoaches        = lazy(() => import('./pages/for/LifeCoaches'));
const Spas               = lazy(() => import('./pages/for/Spas'));
const SalonPage          = lazy(() => import('./pages/for/SalonPage'));
const Veterinarians      = lazy(() => import('./pages/for/Veterinarians'));
const FeaturesIndex = lazy(() => import('./pages/features/FeaturesIndex'));
const CancellationsFeature = lazy(() => import('./pages/features/CancellationsFeature'));
const PaymentsFeature = lazy(() => import('./pages/features/PaymentsFeature'));
const SchedulingFeature       = lazy(() => import('./pages/features/SchedulingFeature'));
const BookingPagesFeature     = lazy(() => import('./pages/features/BookingPagesFeature'));
const AvailabilityFeature     = lazy(() => import('./pages/features/AvailabilityFeature'));
const GoogleCalendarFeature   = lazy(() => import('./pages/features/GoogleCalendarFeature'));
const NotificationsFeature    = lazy(() => import('./pages/features/NotificationsFeature'));
const ClientManagementFeature = lazy(() => import('./pages/features/ClientManagementFeature'));
const DigitalProductsFeature  = lazy(() => import('./pages/features/DigitalProductsFeature'));
const CoursesFeature         = lazy(() => import('./pages/features/CoursesFeature'));
const MembershipsFeature     = lazy(() => import('./pages/features/MembershipsFeature'));
const ReviewsFeature          = lazy(() => import('./pages/features/ReviewsFeature'));
const AnalyticsFeature        = lazy(() => import('./pages/features/AnalyticsFeature'));

// Admin — Operations
const AdminPlans  = lazy(() => import('./pages/admin/AdminPlans'));
const AdminAddons = lazy(() => import('./pages/admin/AdminAddons'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminServiceCategories = lazy(() => import('./pages/admin/AdminServiceCategories'));
const SearchOverview  = lazy(() => import('./pages/admin/search/SearchOverview'));
const SearchQueries   = lazy(() => import('./pages/admin/search/SearchQueries'));
const SearchListings  = lazy(() => import('./pages/admin/search/SearchListings'));
const SearchListingDetail = lazy(() => import('./pages/admin/search/SearchListingDetail'));
const SearchTry       = lazy(() => import('./pages/admin/search/SearchTry'));
const SearchPins      = lazy(() => import('./pages/admin/search/SearchControls').then((m) => ({ default: m.SearchPins })));
const SearchHidden    = lazy(() => import('./pages/admin/search/SearchControls').then((m) => ({ default: m.SearchHidden })));

// Admin — System (M1: RBAC foundation)
const AdminStaff = lazy(() => import('./pages/admin/AdminStaff'));
const AdminAudit = lazy(() => import('./pages/admin/AdminAudit'));
const AdminReservedSlugs = lazy(() => import('./pages/admin/AdminReservedSlugs'));
const AdminReferrals = lazy(() => import('./pages/admin/AdminReferrals'));
const AdminInviteLinks = lazy(() => import('./pages/admin/AdminInviteLinks'));
const AdminBlockedIps = lazy(() => import('./pages/admin/AdminBlockedIps'));

// Admin — Platform Control
const AdminFeatureStatus = lazy(() => import('./pages/admin/AdminFeatureStatus'));

// Admin — Sales CRM command center
const SalesDesk       = lazy(() => import('./pages/admin/sales/SalesDesk'));
const RelationshipDesk = lazy(() => import('./pages/admin/sales/RelationshipDesk'));
const SalesLeads      = lazy(() => import('./pages/admin/sales/SalesLeads'));
const SalesLists      = lazy(() => import('./pages/admin/sales/SalesLists'));
const SalesLeadDetail = lazy(() => import('./pages/admin/sales/SalesLeadDetail'));
const SalesFollowUps  = lazy(() => import('./pages/admin/sales/SalesFollowUps'));
const SalesPipeline   = lazy(() => import('./pages/admin/sales/SalesPipeline'));
const SalesReports    = lazy(() => import('./pages/admin/sales/SalesReports'));
const CustomerDetail  = lazy(() => import('./pages/admin/sales/CustomerDetail'));
const SalesTemplates  = lazy(() => import('./pages/admin/sales/SalesTemplates'));
const ColdCallingLayout = lazy(() => import('./pages/admin/sales/ColdCallingLayout'));
const ColdCallOverview = lazy(() => import('./pages/admin/sales/ColdCallOverview'));
const ColdCallFollowUps = lazy(() => import('./pages/admin/sales/ColdCallFollowUps'));
const ColdCallHistory = lazy(() => import('./pages/admin/sales/ColdCallHistory'));
const ColdCallLists = lazy(() => import('./pages/admin/sales/ColdCallLists'));
const ColdCallReports = lazy(() => import('./pages/admin/sales/ColdCallReports'));
const ColdCallToday = lazy(() => import('./pages/admin/sales/ColdCallToday'));
const ColdCallLead = lazy(() => import('./pages/admin/sales/ColdCallLead'));
const SalesSequences  = lazy(() => import('./pages/admin/sales/SalesSequences'));

// Admin — Finance (P1: double-entry ledger)
const AdminFinanceDashboard = lazy(() => import('./pages/admin/AdminFinanceDashboard'));
const AdminJournal = lazy(() => import('./pages/admin/AdminJournal'));
const AdminLedger  = lazy(() => import('./pages/admin/AdminLedger'));
// Admin — GST command center (P2 UI)
const AdminGstOverview     = lazy(() => import('./pages/admin/AdminGstOverview'));
const AdminGstTransactions = lazy(() => import('./pages/admin/AdminGstTransactions'));
const AdminGstInvoices     = lazy(() => import('./pages/admin/AdminGstInvoices'));
const AdminGstIssues       = lazy(() => import('./pages/admin/AdminGstIssues'));
const AdminGstReconciliation = lazy(() => import('./pages/admin/AdminGstReconciliation'));
const AdminGstItc          = lazy(() => import('./pages/admin/AdminGstItc'));
const AdminGstReturns      = lazy(() => import('./pages/admin/AdminGstReturns'));
const AdminGstReports      = lazy(() => import('./pages/admin/AdminGstReports'));
const AdminGstSettings     = lazy(() => import('./pages/admin/AdminGstSettings'));
const AdminGstExports      = lazy(() => import('./pages/admin/AdminGstExports'));
// Admin — SEO audit dashboard
const AdminSeo = lazy(() => import('./pages/admin/AdminSeo'));
const Presentation = lazy(() => import('./pages/presentation/Presentation'));
const Agents = lazy(() => import('./pages/agents/Agents'));

// ── Fallback shown while a route chunk downloads ──────────────────────────────
const PageLoader = ({ onLoadingChange }) => {
  // On a host's URL (/:username/…) the loader takes the host's colour once we have seen it.
  const firstSegment = useLocation().pathname.split('/')[1];
  useLayoutEffect(() => {
    onLoadingChange(true);
    return () => onLoadingChange(false);
  }, [onLoadingChange]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-cream">
      <EeStroke color={hostSeedColor(firstSegment)} label="Loading page" />
    </div>
  );
};

// Refer & Earn attribution: a host who arrived via ?ref=<username> had it stashed
// in localStorage (AuthContext). Once they're an authed host, POST it once — the
// server write-once-guards, so re-fires are harmless — then clear it.
function useReferralCapture() {
  const { user } = useAuth();
  useEffect(() => {
    const ref = localStorage.getItem('bas_ref');
    if (!ref || !user?.is_host) return;
    captureReferral({ ref }).catch(() => {}).finally(() => localStorage.removeItem('bas_ref'));
  }, [user?.is_host]);
}

// Gifted Pro pay-it-forward: a ?gift=CODE link stashed at signup (AuthContext).
// The server grants only once onboarding is complete and replies keep=true until
// then, so the code stays stashed and is retried on the next dashboard visit.
function useGiftRedeem() {
  const { user, updateUser } = useAuth();
  useEffect(() => {
    const code = localStorage.getItem('bas_gift');
    if (!code || !user?.is_host) return;
    redeemGiftLink(code)
      .then(({ data }) => {
        if (data?.keep) return;
        localStorage.removeItem('bas_gift');
        if (data?.redeemed) {
          toast.success('A fellow creator gifted you a month of Pro.');
          // Pull the fresh session so the plan + gift show without a reload.
          getMe().then(({ data: fresh }) => updateUser(fresh)).catch(() => {});
        }
      })
      .catch(() => {});
  }, [user?.is_host, user?.onboarding_completed]);
}

// dashboard_v2 (ships OFF): graduated Clients page (lab design on real CRM data).
// Fails closed — undefined flag serves the existing ClientsList.
function ClientsListRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <ClientsV2 /> : <ClientsList />;
}

// dashboard_v2: the graduated Today page replaces the Overview on the flag path.
// /start is the v2 signup; with the flag off it sends hosts to today's flow.
function SignupV2Route() {
  const { flags } = useFeatureFlags();
  // Local review only: /start?preview opens the flow with the flag off (never in prod builds).
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('preview')) return <SignupV2 />;
  if (!Object.keys(flags).length) return null; // flags still loading
  return flags.onboarding_v2 ? <SignupV2 /> : <Navigate to="/vendor-register" replace />;
}
function DashboardHomeRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <TodayV2 /> : <Dashboard />;
}
function BookingsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <BookingsV2 /> : <Bookings />;
}
function CatalogRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <CatalogV2 /> : <CatalogList />;
}
// dashboard_v2: the Money hub — four real routes graduated in place, each with the
// shared Money SubNav. Fails closed to the existing page.
function EarningsRoute() {
  const { flags } = useFeatureFlags();
  // Kept: Earnings folded into Insights › Revenue. The old URL keeps working.
  if (flags.dashboard_sections_v2) return <Navigate to="/dashboard/intelligence/revenue" replace />;
  return flags.dashboard_v2 ? <EarningsV2 /> : <Earnings />;
}
function PayoutsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <PayoutsV2 /> : <Payouts />;
}
function TransactionsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <TransactionsV2 /> : <Transactions />;
}
function InvoicesRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <InvoicesV2 /> : <Invoices />;
}
// dashboard_v2: Schedule (availability editor) + Grow (social proof, refer & earn).
function AvailabilityRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <AvailabilityV2 /> : <Availability />;
}
// dashboard_sections_v2 (ships OFF): gates the graduated Intelligence + Community
// consoles. Fails closed — undefined/false flag redirects to the dashboard home,
// so the routes exist but lead nowhere until the founder flips it on after QA.
function SectionsRoute({ children }) {
  const { flags } = useFeatureFlags();
  return flags.dashboard_sections_v2 ? children : <Navigate to="/dashboard" replace />;
}
function TestimonialsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <TestimonialsV2 /> : <Testimonials />;
}
// Grow's own two pages exist only on the dashboard_v2 path; off-flag they fall back
// to the pages Grow had before (Social proof, Account), so no link leads nowhere.
function GrowHomeRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <GrowOverview /> : <Navigate to="/dashboard/testimonials" replace />;
}
function GrowBadgesRoute() {
  const { flags } = useFeatureFlags();
  if (!flags.dashboard_v2) return <Navigate to="/dashboard/testimonials" replace />;
  return flags.badges_v2 ? <BadgeShelf /> : <GrowBadges />;
}
// Grow → Karma. Flag off → back to Badges (fails closed).
function GrowKarmaRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 && flags.karma ? <GrowKarma /> : <Navigate to="/dashboard/grow/badges" replace />;
}
// One badge's page. Flag off → back to the list (fails closed).
function GrowBadgePageRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 && flags.badges_v2 ? <BadgePage /> : <Navigate to="/dashboard/grow/badges" replace />;
}
function GrowPageRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <GrowYourPage /> : <Navigate to="/dashboard/profile" replace />;
}
// Community's four routes: a Grow tab on the dashboard_v2 path (Mentions opens
// Activity on its Mentions filter), the four old pages otherwise.
function CommunityRoute({ view, Old }) {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <GrowCommunity view={view} /> : <Old />;
}
function ReferralsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <ReferEarnV2 /> : <ReferEarn />;
}
// dashboard_v2: Settings hub — Account / Plan / Verification / Help, each a real
// route with the shared Settings SubNav. Fails closed to the existing page.
function ProfileRoute() {
  const { flags } = useFeatureFlags();
  // Kept: /dashboard/profile is the Settings root (phone list / desktop Account pane).
  return flags.dashboard_v2 ? <AccountPane root /> : <ProfileSetup />;
}
// Kept Settings sub-screens (additive routes). Off-flag they fall back to the old page.
const SETTINGS_PANES = { account: AccountPane, notifications: NotificationsPane, integrations: IntegrationsPane };
function SettingsPaneRoute() {
  const { flags } = useFeatureFlags();
  const { pane } = useParams();
  const Pane = SETTINGS_PANES[pane];
  if (!flags.dashboard_v2 || !Pane) return <Navigate to="/dashboard/profile" replace />;
  return <Pane />;
}
function UpgradeRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <UpgradePlanV2 /> : <UpgradePlan />;
}
function KycRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <KycHomeV2 /> : <KycHome />;
}
function ChatRoute() {
  const { flags } = useFeatureFlags();
  // Kept: the chat page IS Help (Tithi + answers + feedback). ChatPageV2 stays for reference.
  return flags.dashboard_v2 ? <HelpHub /> : <ChatPage />;
}
// Kept: every notification, grouped by day (the bell opens it on phones). Additive route.
function NotificationsRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <NotificationsPage /> : <Navigate to="/dashboard" replace />;
}
// Kept: feedback is one option on Help now; the old URL opens Help with its sheet up.
function FeedbackRoute() {
  const { flags } = useFeatureFlags();
  return flags.dashboard_v2 ? <Navigate to="/dashboard/chat?feedback=1" replace /> : <Feedback />;
}

function DashboardWrapper({ children }) {
  const phone = useIsMobile('(max-width: 1023px)');
  useReferralCapture();
  useGiftRedeem();
  const { pathname } = useLocation();
  const { flags } = useFeatureFlags();
  // Phones share the host navigation while page content still follows its rollout.
  if (phone || flags.dashboard_v2) {
    return <HostRoute><DashboardLayoutV2>
      {!flags.dashboard_v2 && pathname !== '/dashboard' && <KycNudgeStrip />}
      {children}
    </DashboardLayoutV2></HostRoute>;
  }
  // The Overview page ships the reference chrome (207px single-column sidebar +
  // toolbar). Every other host page keeps the existing rail/panel DashboardLayout.
  if (pathname === '/dashboard') {
    return <HostRoute><OverviewLayout>{children}</OverviewLayout></HostRoute>;
  }
  return <HostRoute><DashboardLayout>{children}</DashboardLayout></HostRoute>;
}

// SECURITY: AdminWrapper does NOT use ProtectedRoute (which checks vendor/user session).
// AdminLayout has its own isolated guard that checks the 'bas_admin' session only.
// A vendor/user with no admin session is redirected to /backstage, not /login.
function AdminWrapper({ children }) {
  return <AdminLayout>{children}</AdminLayout>;
}

// /for/* marketing pages: tags them .for-page so their headings use the page's
// own palette instead of the global maroon (index.css). display:contents keeps
// the wrapper out of layout.
function ForPageScope() {
  return <div className="for-page" style={{ display: 'contents' }}><Outlet /></div>;
}

// /login-as-vendor → /login?as=host, keeping ?error= / ?redirect= (OAuth
// callbacks still land on the old path, so the route itself must stay).
function HostLoginRedirect() {
  const { search } = useLocation();
  const qs = new URLSearchParams(search);
  qs.set('as', 'host');
  return <Navigate to={`/login?${qs}`} replace />;
}

function BookingRedirect() {
  const { profileSlug } = useParams();
  return <Navigate to={`/${profileSlug}`} replace />;
}


// /blogs/* is a common mistype of the canonical /blog/* — keep the link alive.
// In production Vercel 301s these before the app ever loads (client/vercel.json);
// this covers what that cannot — local dev, and in-app <Link> navigation, which
// never reaches the server. Both are needed.
function BlogsRedirect() {
  const { slug } = useParams();
  return <Navigate to={slug ? `/blog/${slug}` : '/blog'} replace />;
}


function App() {
  const location = useLocation();
  const { user } = useAuth();
  // community_v2 gives the community shell its own top bar, so drop the global one there.
  const communityV2 = useFeature('community_v2');

  // Snapshot marketing attribution (UTM/referrer/landing) on first arrival, once,
  // before any signup/newsletter/enterprise call reads it (CRM Phase 2b).
  useEffect(() => { captureAttribution(); }, []);

  // Web Push (flag web_push, ships OFF). Strict check — FeatureContext fails OPEN
  // while loading, and a service worker must never register before the flag says so.
  const { flags, ready: flagsReady } = useFeatures();
  const pushOn = flagsReady && flags.web_push === true;
  useEffect(() => {
    if (!pushOn || !user?.id || !('serviceWorker' in navigator)) return undefined;
    syncPushSubscription();
    // sw.js falls back to postMessage when it can't navigate an open tab itself.
    const onMessage = (e) => {
      const url = e.data && e.data.type === 'push:navigate' ? e.data.url : null;
      if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) window.location.assign(url);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [pushOn, user?.id]);

  // Full-bleed pages (error / offline) flip this on via ChromeContext so the
  // global Navbar + Footer drop — even the catch-all 404, whose URL is unknown
  // ahead of time and so can't be matched by a pathname prefix.
  const [chromeHiddenState, setChromeHidden] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  // Website widget (/embed/*) runs inside a host's own site: no Navbar, footer,
  // consent banner or bot — the same full-bleed rules as error pages.
  const chromeHidden = chromeHiddenState || location.pathname.startsWith('/embed/');
  // 'default' → normal footer rules; 'minimal' → a not-found error state asked
  // for the stripped footer, forced on even when it would normally be hidden.
  const [footerMode, setFooterMode] = useState('default');
  const [serviceChrome, setServiceChrome] = useState(false);
  const [hostColor, setHostColor] = useState(null);
  const chromeValue = useMemo(() => ({ setChromeHidden, setFooterMode, setServiceChrome, setHostColor }), []);

  // Host profile URLs (/:username, /:username/{products|courses|membership|badges}) own a
  // host-branded header. HostProfile hides the global navbar itself, but only once its
  // lazy chunk mounts: the Suspense fallback showed the marketing navbar first. Hide it
  // by URL too so the wrong bar never paints. Reserved first segments are app routes.
  const profileMatch = /^\/([^/]+)\/?(?:(?:products|courses|membership|badges)\/?)?$/.exec(location.pathname);
  const isProfilePath = !!profileMatch && !RESERVED_FIRST_SEGMENTS.includes(profileMatch[1].toLowerCase());

  // Guest booking page (/:profileSlug/booking/:serviceSlug), the product checkout and the
  // course checkout (/:u/courses/:slug/checkout|enrolled) are focused checkouts: the
  // host's own bar (CheckoutFrame), no global navbar or footer. Terms and refund links
  // live in its refund policy sheet.
  const isBookingPage = /^\/[^/]+\/(?:booking\/[^/]+|products\/[^/]+\/checkout|courses?\/[^/]+\/(?:checkout|enrolled)|membership\/[^/]+\/checkout)\/?$/.test(location.pathname);

  // Link-in-bio page: its own top bar and footer, nothing floating over the links.
  const isLinksPage = /^\/links\/?$/.test(location.pathname);

  const hideNavbar =
    chromeHidden ||
    isLinksPage ||
    isBookingPage ||
    isProfilePath ||
    (communityV2 && inCommunityShell(location.pathname)) ||
    location.pathname.startsWith('/dashboard') ||
    // Host Lab prototype ships its own rail + topbar, same as the real console.
    location.pathname.startsWith('/host-lab') ||
    location.pathname.startsWith('/preview/qr-design-system') ||
    // Guest console (/user/*) ships its own shell + topbar (GuestLayout → Kept shell),
    // so the global navbar must not also render — otherwise two headers stack and
    // the guest sees two identity blocks (account name vs booking name).
    location.pathname.startsWith('/user') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/super-dashboard') ||
    location.pathname.startsWith('/vendor-register') ||
    location.pathname.startsWith('/start') ||
    location.pathname.startsWith('/lp') ||
    location.pathname === '/become-a-host' ||
    // Auth doors are full-bleed (brand panel + card, no global chrome).
    location.pathname === '/login' ||
    location.pathname === '/login-as-vendor' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password' ||
    location.pathname === '/opening' ||
    location.pathname === '/backstage';

  const isAuthPage =
    location.pathname === '/login' ||
    location.pathname === '/login-as-vendor' ||
    location.pathname === '/become-a-host';

  const isProductPage = /^\/[^/]+\/(?:products?|courses?)\/[^/]+(?:\/(?:checkout|enrolled))?\/*$/i.test(location.pathname);
  // Signed-in users get the footer on public pages too: every app shell
  // (/dashboard, /user, /admin, /vendor-register, community shell…) is already
  // covered by hideNavbar, so a session alone is no reason to drop it.
  const hideFooter = hideNavbar || isAuthPage;
  // Pages a guest reaches through a host get the compact footer (cream, guest
  // legal links, "Powered by"): service, product and course pages. Host profiles
  // and their badge page render it themselves (HostProfile.jsx).
  const compactFooter = isProductPage || serviceChrome;

  // Support bot rides along on public + host surfaces, but not admin, onboarding,
  // auth, or the stripped error/offline chrome.
  const hideBot =
    chromeHidden ||
    isLinksPage ||
    isAuthPage ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/super-dashboard') ||
    location.pathname.startsWith('/vendor-register') ||
    location.pathname.startsWith('/start') ||
    location.pathname.startsWith('/host-lab') ||
    location.pathname.startsWith('/preview/qr-design-system') ||
    location.pathname === '/backstage';

  return (
    <ChromeContext.Provider value={chromeValue}>
      <ScrollToTop />
      <ForHeroFit />
      <BrandToaster />
      {/* Boundary wraps the whole chrome, not just <Routes>: a throw in Navbar,
          ConsentBanner or AnalyticsBridge is ABOVE the route content and would
          otherwise unmount the entire tree into a blank white screen. resetKey
          clears the error when the user navigates to a different path. */}
      <RouteErrorBoundary resetKey={location.pathname}>
      <AnalyticsBridge />
      {/* Booking-alerts nudge: hosts, once per session, until on (web_push). */}
      {pushOn && user?.id && <Suspense fallback={null}><PushPrompt /></Suspense>}
      {/* Keep error / offline pages a clean single card — consent is still
          surfaced on every normal page. */}
      {!chromeHidden && (
        <ConsentBanner variant={location.pathname.startsWith('/lp') || isBookingPage || isLinksPage ? 'slim' : 'full'} />
      )}
      {/* Service, product and course pages carry the host's own bar (HostHeader), not the site's. */}
      {!hideNavbar && !routeLoading && !serviceChrome && !isProductPage && <Navbar />}
      {/* The ONE <main> landmark for every route (pages and shells render <div>s);
          the Navbar's skip link targets it. Always rendered, never swapped by
          route, so the route tree never remounts when the chrome changes. */}
      <main id="content" tabIndex={-1} className="outline-none">
      <Suspense fallback={<PageLoader onLoadingChange={setRouteLoading} />}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Home />} />
          {/* Competitor comparison pages — live under the /compare hub. */}
          <Route path="/compare/bookasloth-vs-meeticulous" element={<BookASlothVsMeeticulous />} />
          <Route path="/compare/topmate-alternative" element={<TopmateVsMeeticulous />} />
          <Route path="/compare/calendly-alternative" element={<CalendlyAlternative />} />
          <Route path="/compare/setmore-alternative" element={<SetmoreAlternative />} />
          <Route path="/compare/acuity-alternative" element={<AcuityAlternative />} />
          <Route path="/compare/simplybook-alternative" element={<SimplybookAlternative />} />
          <Route path="/compare/zoho-bookings-alternative" element={<ZohoBookingsAlternative />} />
          <Route path="/compare/cal-com-alternative" element={<CalComAlternative />} />
          <Route path="/compare/tidycal-alternative" element={<TidyCalAlternative />} />
          {/* Old /lp/* URLs (Oct 2026 move). vercel.json 301s them at the edge;
              these cover in-app navigation from a stale link or cached bundle. */}
          {['calendly', 'topmate', 'setmore', 'acuity', 'simplybook', 'zoho-bookings'].map((c) => (
            <Route key={c} path={`/lp/${c}-alternative`} element={<Navigate to={`/compare/${c}-alternative`} replace />} />
          ))}
          {/* Unknown /lp/* and /compare/* slugs → branded noindex 404, not a redirect
              to the hub (soft 404) nor the /:profileSlug/:serviceSlug catch. */}
          <Route path="/lp/*" element={<ErrorPage code={404} />} />
          <Route path="/compare/*" element={<ErrorPage code={404} />} />
          <Route path="/login" element={<UnifiedLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/invite/:slug" element={<InviteLanding />} />
          <Route path="/help" element={<Help />} />
          <Route path="/help/docs" element={<HelpDocs />} />
          <Route path="/help/docs/:slug" element={<HelpDoc />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/changelog/:version" element={<ChangelogRelease />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/appointment-booking-software" element={<AppointmentBookingSoftware />} />
          <Route path="/wall-of-love" element={<WallOfLove />} />
          {/* Review Meeticulous itself — page handles its own sign-in (host Google / guest OTP). */}
          <Route path="/submit-review" element={<SubmitReview />} />
          <Route path="/opening" element={<Opening />} />
          <Route path="/inaugurators" element={<Inaugurators />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          {/* Community: the API gate 404s while the flag is off, and the pages render NotFound. */}
          <Route path="/community" element={<CommunityFeed />} />
          <Route path="/community/alerts" element={<CommunityAlerts />} />
          <Route path="/community/new" element={<NewPost />} />
          <Route path="/community/guidelines" element={<CommunityGuidelines />} />
          <Route path="/community/sndatarkar" element={<ContributorShubham />} />
          <Route path="/community/tithi" element={<ContributorTithi />} />
          <Route path="/community/team" element={<CommunityTeam />} />
          <Route path="/community/s/:key" element={<CommunitySpace />} />
          <Route path="/community/tag/:tag" element={<CommunityTag />} />
          <Route path="/community/t/:slug" element={<CommunityItem />} />
          <Route path="/community/p/:slug" element={<CommunityItem />} />
          <Route path="/moments" element={<Moments />} />
          <Route path="/moments/:slug" element={<MomentPage />} />
          <Route path="/blogs" element={<BlogsRedirect />} />
          <Route path="/blogs/:slug" element={<BlogsRedirect />} />
          <Route path="/about" element={<About />} />
          {/* SEO discovery hubs — link every profession + competitor landing page */}
          <Route path="/solutions" element={<Solutions />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/careers/:jobSlug" element={<JobDetail />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/terms/memberships" element={<MembershipTerms />} />
          <Route path="/refund" element={<Refund />} />
          <Route path="/guest-terms" element={<GuestTerms />} />
          <Route path="/host-agreement" element={<HostAgreement />} />
          <Route path="/host-fees" element={<HostFees />} />
          <Route path="/earnings-calculator" element={<EarningsCalculator />} />
          <Route path="/tools" element={<ToolsIndex />} />
          <Route path="/templates" element={<TemplatesIndex />} />
          <Route path="/tools/no-show-cost-calculator" element={<NoShowCalculator />} />
          <Route path="/tools/gst-calculator" element={<GstCalculator />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/glossary/:slug" element={<GlossaryTerm />} />
          <Route path="/press" element={<Press />} />
          <Route path="/security" element={<Security />} />
          <Route path="/newsletter" element={<Newsletter />} />
          <Route path="/links" element={<Links />} />
          <Route path="/stats" element={<Stats />} />
          {/* Public leaderboards (flag `leaderboard`; the API 404s while off). "all" = every profession. */}
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/leaderboard/:profession" element={<Leaderboard />} />
          <Route path="/leaderboard/:profession/:city" element={<Leaderboard />} />
          {/* Weekly static "Best X in Y" lists (snapshot frozen every Sunday; crawlers get server HTML). */}
          <Route path="/lists" element={<ListsIndex />} />
          <Route path="/lists/:slug" element={<ListPage />} />
          {/* Every host badge + who earned each one first (crawlers get server HTML). */}
          <Route path="/badges" element={<BadgesIndex />} />
          <Route path="/badges/:slug" element={<BadgeDetail />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          {/* Customers never register — accounts are created automatically
              during booking (phone OTP). Old signup URL redirects home. */}
          <Route path="/signup" element={<Navigate to="/" replace />} />
          {/* #534: email/password host signup retired — hosts use Google at /become-a-host. */}
          <Route path="/vendor/signup" element={<Navigate to="/become-a-host" replace />} />
          {/* /register is a host-signup alias → become-a-host. */}
          <Route path="/register" element={<Navigate to="/become-a-host" replace />} />

          {/* Host signup — Google (+ LinkedIn when host_linkedin_login is ON) */}
          <Route path="/become-a-host" element={<BecomeAHost />} />
          {/* Host login door (Google, + LinkedIn when host_linkedin_login is ON) — also the Google/LinkedIn callback error target. */}
          <Route path="/login-as-vendor" element={<HostLoginRedirect />} />
          <Route path="/auth/google/done" element={<GoogleAuthDone />} />
          <Route path="/auth/linkedin/done" element={<LinkedinAuthDone />} />

          {/* Vendor Onboarding (Google-first flow):
              claim → category (persona) → preview → live. The plan screen is a
              resume/upgrade safety net, not a forced step (paywall deferred to
              the dashboard). About + WhatsApp were folded into PreviewStep. */}
          <Route path="/vendor-register" element={<GoogleStart />} />
          <Route path="/start" element={<SignupV2Route />} />
          <Route path="/start/publish" element={<PublishV2 />} />
          {/* 3-screen flow: Your page → First service → Live. /claim, /category and
              /category/all all render PageStep so old resume links keep working. */}
          <Route path="/vendor-register/:slug/claim"    element={<PageStep />} />
          <Route path="/vendor-register/:slug/category" element={<PageStep />} />
          <Route path="/vendor-register/:slug/category/all" element={<PageStep />} />
          <Route path="/vendor-register/:slug/preview" element={<ServiceStep />} />
          <Route path="/vendor-register/:slug/plan"     element={<PlansStep />} />
          {/* Conditional detour between plan and live: only hosts without a working Google Calendar land here (skippable). */}
          <Route path="/vendor-register/:slug/calendar" element={<CalendarStep />} />
          <Route path="/vendor-register/:slug/live"     element={<LiveStep />} />

          {/* Admin login (Backstage). */}
          <Route path="/backstage" element={<AdminLogin />} />

          {/* Vendor dashboard */}
          <Route path="/dashboard" element={<DashboardWrapper><DashboardHomeRoute /></DashboardWrapper>} />
          <Route path="/dashboard/bookings" element={<DashboardWrapper><BookingsRoute /></DashboardWrapper>} />
          <Route path="/dashboard/clients" element={<DashboardWrapper><ClientsListRoute /></DashboardWrapper>} />
          <Route path="/dashboard/clients/:id" element={<DashboardWrapper><ClientDetail /></DashboardWrapper>} />
          <Route path="/dashboard/earnings" element={<DashboardWrapper><EarningsRoute /></DashboardWrapper>} />
          {/* One list of everything sellable. Additive: Services, Products,
              Courses and Coupons keep their own routes and pages. The
              console_v2 rail points here instead of at the four. */}
          <Route path="/dashboard/catalog" element={<DashboardWrapper><CatalogRoute /></DashboardWrapper>} />
          <Route path="/dashboard/services" element={<DashboardWrapper><ServicesList /></DashboardWrapper>} />
          <Route path="/dashboard/service/add-new" element={<DashboardWrapper><AddService /></DashboardWrapper>} />
          <Route path="/dashboard/service/edit/:id" element={<DashboardWrapper><EditService /></DashboardWrapper>} />
          <Route path="/dashboard/service/view/:id" element={<DashboardWrapper><EditService /></DashboardWrapper>} />
          <Route path="/dashboard/availability" element={<DashboardWrapper><AvailabilityRoute /></DashboardWrapper>} />
          {/* dashboard_sections_v2 (ships OFF): Intelligence + Community consoles.
              SectionsRoute redirects to /dashboard until the flag is flipped on. */}
          {/* One route for the four tabs (overview|revenue|audience|demand); Insights
              redirects anything else to overview, so the old URLs all keep working. */}
          <Route path="/dashboard/intelligence/:tab" element={<DashboardWrapper><SectionsRoute><Insights /></SectionsRoute></DashboardWrapper>} />
          <Route path="/dashboard/community/activity" element={<DashboardWrapper><SectionsRoute><CommunityRoute view="activity" Old={CommunityActivity} /></SectionsRoute></DashboardWrapper>} />
          <Route path="/dashboard/community/mentions" element={<DashboardWrapper><SectionsRoute><CommunityRoute view="mentions" Old={CommunityMentions} /></SectionsRoute></DashboardWrapper>} />
          <Route path="/dashboard/community/answer" element={<DashboardWrapper><SectionsRoute><CommunityRoute view="answer" Old={CommunityAnswer} /></SectionsRoute></DashboardWrapper>} />
          <Route path="/dashboard/community/spaces" element={<DashboardWrapper><SectionsRoute><CommunityRoute view="spaces" Old={CommunitySpaces} /></SectionsRoute></DashboardWrapper>} />
          <Route path="/dashboard/profile" element={<DashboardWrapper><ProfileRoute /></DashboardWrapper>} />
          <Route path="/dashboard/settings/:pane" element={<DashboardWrapper><SettingsPaneRoute /></DashboardWrapper>} />
          <Route path="/dashboard/kyc" element={<DashboardWrapper><KycRoute /></DashboardWrapper>} />
          {/* KycProvider sits OUTSIDE DashboardWrapper on purpose: DashboardLayout
              renders pages inside PageTransition (keyed on pathname), so a provider
              below it would remount — and lose every field — on each step. */}
          <Route path="/dashboard/kyc/flow" element={<KycProvider><DashboardWrapper><KycFlow /></DashboardWrapper></KycProvider>}>
            <Route index element={<Navigate to="start" replace />} />
            <Route path="start" element={<KycStart />} />
            <Route path="bank" element={<KycBank />} />
            <Route path="address" element={<KycAddress />} />
            <Route path="submitted" element={<KycSubmitted />} />
          </Route>
          <Route path="/dashboard/products" element={<DashboardWrapper><Products /></DashboardWrapper>} />
          <Route path="/dashboard/courses" element={<DashboardWrapper><Courses /></DashboardWrapper>} />
          <Route path="/dashboard/memberships" element={<DashboardWrapper><Memberships /></DashboardWrapper>} />
          <Route path="/dashboard/coupons" element={<DashboardWrapper><HostCoupons /></DashboardWrapper>} />
          {/* Catalog item editors: real add + edit pages per type, like
              /dashboard/service/add-new + /dashboard/service/edit/:id. Coupons
              still open their page's create form (useAddNewRoute). */}
          <Route path="/dashboard/product/add-new" element={<DashboardWrapper><ProductEditor /></DashboardWrapper>} />
          <Route path="/dashboard/product/edit/:id" element={<DashboardWrapper><ProductEditor /></DashboardWrapper>} />
          <Route path="/dashboard/course/add-new" element={<DashboardWrapper><CourseEditor /></DashboardWrapper>} />
          <Route path="/dashboard/course/edit/:id" element={<DashboardWrapper><CourseEditor /></DashboardWrapper>} />
          <Route path="/dashboard/memberships/tier/add-new" element={<DashboardWrapper><TierEditor /></DashboardWrapper>} />
          <Route path="/dashboard/memberships/tier/edit/:id" element={<DashboardWrapper><TierEditor /></DashboardWrapper>} />
          <Route path="/dashboard/coupon/add-new" element={<DashboardWrapper><HostCoupons /></DashboardWrapper>} />
          {/* Retired "coming soon" teaser (2026-11-27): the singular URL lands on the real page. */}
          <Route path="/dashboard/membership" element={<Navigate to="/dashboard/memberships" replace />} />
          <Route path="/dashboard/testimonials" element={<DashboardWrapper><TestimonialsRoute /></DashboardWrapper>} />
          <Route path="/dashboard/grow" element={<DashboardWrapper><GrowHomeRoute /></DashboardWrapper>} />
          <Route path="/dashboard/grow/page" element={<DashboardWrapper><GrowPageRoute /></DashboardWrapper>} />
          <Route path="/dashboard/grow/badges" element={<DashboardWrapper><GrowBadgesRoute /></DashboardWrapper>} />
          <Route path="/dashboard/grow/badges/:slug" element={<DashboardWrapper><GrowBadgePageRoute /></DashboardWrapper>} />
          <Route path="/dashboard/grow/karma" element={<DashboardWrapper><GrowKarmaRoute /></DashboardWrapper>} />
          <Route path="/dashboard/upgrade" element={<DashboardWrapper><UpgradeRoute /></DashboardWrapper>} />
          <Route path="/dashboard/upgrade/checkout" element={<HostRoute><PlanCheckout /></HostRoute>} />
          <Route path="/dashboard/payments/payouts" element={<DashboardWrapper><PayoutsRoute /></DashboardWrapper>} />
          <Route path="/dashboard/referrals" element={<DashboardWrapper><ReferralsRoute /></DashboardWrapper>} />
          <Route path="/dashboard/payments/transactions" element={<DashboardWrapper><TransactionsRoute /></DashboardWrapper>} />
          <Route path="/dashboard/invoices" element={<DashboardWrapper><InvoicesRoute /></DashboardWrapper>} />
          <Route path="/dashboard/feedback" element={<DashboardWrapper><FeedbackRoute /></DashboardWrapper>} />
          <Route path="/dashboard/chat" element={<DashboardWrapper><ChatRoute /></DashboardWrapper>} />
          <Route path="/dashboard/notifications" element={<DashboardWrapper><NotificationsRoute /></DashboardWrapper>} />

          {/* Host Lab — redesign prototype of the host dashboard. Its own shell,
              its own sample data, zero API calls. Deliberately NOT wrapped in
              DashboardWrapper/HostRoute: it is a design artefact, not a host
              surface, so it needs no session and touches no real account. */}
          <Route path="/host-lab/*" element={<HostLab />} />
          <Route path="/preview/qr-design-system" element={<QrDesignSystemPlayground />} />

          {/* Super Dashboard (main admin entry) */}
          <Route path="/super-dashboard" element={<AdminWrapper><SuperDashboard /></AdminWrapper>} />
          <Route path="/super-dashboard/:view" element={<AdminWrapper><SuperDashboard /></AdminWrapper>} />

          {/* Legacy /admin root -> redirect */}
          <Route path="/admin" element={<Navigate to="/super-dashboard" replace />} />

          {/* Operations — Bookings */}
          <Route path="/admin/activation" element={<AdminWrapper><AdminActivation /></AdminWrapper>} />
          <Route path="/admin/bookings" element={<AdminWrapper><AdminBookings /></AdminWrapper>} />
          <Route path="/admin/bookings/:filter" element={<AdminWrapper><AdminBookings /></AdminWrapper>} />

          {/* Operations — Services */}
          <Route path="/admin/services" element={<AdminWrapper><AdminServices /></AdminWrapper>} />
          <Route path="/admin/services/categories" element={<AdminWrapper><AdminServiceCategories /></AdminWrapper>} />
          <Route path="/admin/memberships" element={<AdminWrapper><AdminMemberships /></AdminWrapper>} />

          {/* Operations */}
          <Route path="/admin/addons" element={<AdminWrapper><AdminAddons /></AdminWrapper>} />
          <Route path="/admin/plans" element={<AdminWrapper><AdminPlans /></AdminWrapper>} />
          <Route path="/admin/referrals" element={<AdminWrapper><AdminReferrals /></AdminWrapper>} />
          <Route path="/admin/invite-links" element={<AdminWrapper><AdminInviteLinks /></AdminWrapper>} />
          <Route path="/admin/professions" element={<AdminWrapper><AdminCategories /></AdminWrapper>} />
          <Route path="/admin/search" element={<AdminWrapper><SearchOverview /></AdminWrapper>} />
          <Route path="/admin/search/queries" element={<AdminWrapper><SearchQueries /></AdminWrapper>} />
          <Route path="/admin/search/listings" element={<AdminWrapper><SearchListings /></AdminWrapper>} />
          <Route path="/admin/search/listings/service/:id" element={<AdminWrapper><SearchListingDetail /></AdminWrapper>} />
          <Route path="/admin/search/try" element={<AdminWrapper><SearchTry /></AdminWrapper>} />
          <Route path="/admin/search/pins" element={<AdminWrapper><SearchPins /></AdminWrapper>} />
          <Route path="/admin/search/hidden" element={<AdminWrapper><SearchHidden /></AdminWrapper>} />

          {/* People */}
          <Route path="/admin/host360" element={<AdminWrapper><Host360List /></AdminWrapper>} />
          <Route path="/admin/host360/:hostId" element={<AdminWrapper><Host360Detail /></AdminWrapper>} />
          <Route path="/admin/guest360" element={<AdminWrapper><Guest360List /></AdminWrapper>} />
          <Route path="/admin/guest360/:key" element={<AdminWrapper><Guest360Detail /></AdminWrapper>} />
          <Route path="/admin/providers" element={<AdminWrapper><AdminProviders /></AdminWrapper>} />
          <Route path="/admin/providers/:status" element={<AdminWrapper><AdminProviders /></AdminWrapper>} />
          <Route path="/admin/kyc" element={<AdminWrapper><AdminKycOverview /></AdminWrapper>} />
          <Route path="/admin/kyc/:status" element={<AdminWrapper><AdminKYC /></AdminWrapper>} />

          {/* Finance */}
          <Route path="/admin/finance/transactions" element={<AdminWrapper><AdminTransactions /></AdminWrapper>} />
          <Route path="/admin/finance/payouts" element={<AdminWrapper><AdminPayouts /></AdminWrapper>} />
          <Route path="/admin/finance/refunds" element={<AdminWrapper><AdminRefunds /></AdminWrapper>} />

          {/* Content */}
          <Route path="/admin/content/pages" element={<AdminWrapper><AdminPages /></AdminWrapper>} />
          <Route path="/admin/content/blogs" element={<AdminWrapper><AdminBlogs /></AdminWrapper>} />
          <Route path="/admin/content/newsletter" element={<AdminWrapper><AdminNewsletter /></AdminWrapper>} />
          <Route path="/admin/content/faq" element={<AdminWrapper><AdminFAQ /></AdminWrapper>} />
          <Route path="/admin/content/testimonials" element={<AdminWrapper><AdminTestimonials /></AdminWrapper>} />

          {/* Support */}
          <Route path="/admin/support/chat" element={<AdminWrapper><AdminSupportChat /></AdminWrapper>} />
          <Route path="/admin/support/insights" element={<AdminWrapper><SupportInsights /></AdminWrapper>} />
          <Route path="/admin/support/tickets" element={<AdminWrapper><AdminTickets /></AdminWrapper>} />
          <Route path="/admin/support/disputes" element={<AdminWrapper><AdminDisputes /></AdminWrapper>} />
          <Route path="/admin/support/reviews" element={<AdminWrapper><AdminReviews /></AdminWrapper>} />
          <Route path="/admin/community" element={<AdminWrapper><AdminCommunity /></AdminWrapper>} />
          <Route path="/admin/feedback" element={<AdminWrapper><AdminFeedback /></AdminWrapper>} />
          <Route path="/admin/support/bolt" element={<AdminWrapper><AdminBotSupport /></AdminWrapper>} />
          <Route path="/admin/support/bolt/:page" element={<AdminWrapper><AdminBotSupport /></AdminWrapper>} />

          {/* Platform */}
          <Route path="/admin/platform/appearance" element={<AdminWrapper><AdminAppearance /></AdminWrapper>} />
          <Route path="/admin/platform/menu" element={<AdminWrapper><AdminMenuBuilder /></AdminWrapper>} />
          <Route path="/admin/platform/footer" element={<AdminWrapper><AdminFooterBuilder /></AdminWrapper>} />
          <Route path="/admin/platform/communication" element={<AdminWrapper><AdminCommunication /></AdminWrapper>} />
          <Route path="/admin/notifications" element={<AdminWrapper><AdminNotifications /></AdminWrapper>} />
          <Route path="/admin/campaigns" element={<AdminWrapper><AdminCampaigns /></AdminWrapper>} />
          <Route path="/admin/badges" element={<AdminWrapper><AdminBadges /></AdminWrapper>} />

          {/* Finance — double-entry ledger (P1) */}
          <Route path="/admin/finance" element={<AdminWrapper><AdminFinanceDashboard /></AdminWrapper>} />
          <Route path="/admin/finance/journal" element={<AdminWrapper><AdminJournal /></AdminWrapper>} />
          <Route path="/admin/finance/ledger" element={<AdminWrapper><AdminLedger /></AdminWrapper>} />

          {/* GST command center (P2) */}
          <Route path="/admin/gst" element={<AdminWrapper><AdminGstOverview /></AdminWrapper>} />
          <Route path="/admin/gst/transactions" element={<AdminWrapper><AdminGstTransactions /></AdminWrapper>} />
          <Route path="/admin/gst/invoices" element={<AdminWrapper><AdminGstInvoices /></AdminWrapper>} />
          <Route path="/admin/gst/issues" element={<AdminWrapper><AdminGstIssues /></AdminWrapper>} />
          <Route path="/admin/gst/reconciliation" element={<AdminWrapper><AdminGstReconciliation /></AdminWrapper>} />
          <Route path="/admin/gst/itc" element={<AdminWrapper><AdminGstItc /></AdminWrapper>} />
          <Route path="/admin/gst/returns" element={<AdminWrapper><AdminGstReturns /></AdminWrapper>} />
          <Route path="/admin/gst/reports" element={<AdminWrapper><AdminGstReports /></AdminWrapper>} />
          <Route path="/admin/gst/settings" element={<AdminWrapper><AdminGstSettings /></AdminWrapper>} />
          <Route path="/admin/gst/exports" element={<AdminWrapper><AdminGstExports /></AdminWrapper>} />

          {/* SEO audit dashboard (read-only) */}
          <Route path="/admin/seo" element={<AdminWrapper><AdminSeo /></AdminWrapper>} />
          <Route path="/admin/seo/:view" element={<AdminWrapper><AdminSeo /></AdminWrapper>} />

          {/* System — bare /admin/system has no page; send it to the dashboard */}
          <Route path="/admin/system" element={<Navigate to="/super-dashboard" replace />} />

          {/* System — Staff & Roles, Audit Logs (M1) */}
          <Route path="/admin/staff" element={<AdminWrapper><AdminStaff /></AdminWrapper>} />
          <Route path="/admin/system/audit" element={<AdminWrapper><AdminAudit /></AdminWrapper>} />
          <Route path="/admin/system/reserved" element={<AdminWrapper><AdminReservedSlugs /></AdminWrapper>} />
          <Route path="/admin/security/blocked-ips" element={<AdminWrapper><AdminBlockedIps /></AdminWrapper>} />

          {/* Marketing & performance insights — now a SuperDashboard tab; keep old path as redirect */}
          <Route path="/admin/insights" element={<Navigate to="/super-dashboard/insights" replace />} />

          {/* Departments retired — the two-level nav rail replaces the hub grids.
              Redirect old bookmarks to the dashboard. */}
          <Route path="/admin/dept" element={<Navigate to="/super-dashboard" replace />} />
          <Route path="/admin/dept/:dept" element={<Navigate to="/super-dashboard" replace />} />

          {/* Platform Control */}
          <Route path="/admin/features" element={<AdminWrapper><AdminFeatureStatus /></AdminWrapper>} />

          {/* Sales CRM command center — /admin/sales folds into the Leads workspace */}
          <Route path="/admin/sales" element={<Navigate to="/admin/sales/desk" replace />} />
          <Route path="/admin/sales/desk" element={<AdminWrapper><SalesDesk /></AdminWrapper>} />
          <Route path="/admin/sales/relationships" element={<AdminWrapper><RelationshipDesk /></AdminWrapper>} />
          <Route path="/admin/sales/leads" element={<AdminWrapper><SalesLeads /></AdminWrapper>} />
          <Route path="/admin/sales/leads/:id" element={<AdminWrapper><SalesLeadDetail /></AdminWrapper>} />
          <Route path="/admin/sales/lists" element={<AdminWrapper><SalesLists /></AdminWrapper>} />
          <Route path="/admin/sales/lists/:id" element={<AdminWrapper><SalesLists /></AdminWrapper>} />
          <Route path="/admin/sales/follow-ups" element={<AdminWrapper><SalesFollowUps /></AdminWrapper>} />
          <Route path="/admin/sales/reports" element={<AdminWrapper><SalesReports /></AdminWrapper>} />
          <Route path="/admin/customer/:leadId" element={<AdminWrapper><CustomerDetail /></AdminWrapper>} />
          <Route path="/admin/sales/pipeline" element={<AdminWrapper><SalesPipeline /></AdminWrapper>} />
          <Route path="/admin/sales/templates" element={<AdminWrapper><SalesTemplates /></AdminWrapper>} />
          <Route path="/admin/sales/cold-calling" element={<AdminWrapper><ColdCallingLayout /></AdminWrapper>}>
            <Route index element={<ColdCallOverview />} />
            <Route path="today" element={<ColdCallToday />} />
            <Route path="lead/:leadId" element={<ColdCallLead />} />
            <Route path="follow-ups" element={<ColdCallFollowUps />} />
            <Route path="history" element={<ColdCallHistory />} />
            <Route path="lists" element={<ColdCallLists />} />
            <Route path="reports" element={<ColdCallReports />} />
          </Route>
          {/* Sequences, split by audience (v3.160): host lifecycle → Growth, cold acquisition → Marketing. */}
          <Route path="/admin/growth/sequences" element={<AdminWrapper><SalesSequences audience="customer" title="Lifecycle Sequences" subtitle="Post-signup host journeys — onboarding, activation, win-back. Fire through the gated send queue; nothing sends while the CRM kill-switch is off." /></AdminWrapper>} />
          <Route path="/admin/marketing/sequences" element={<AdminWrapper><SalesSequences audience="lead" title="Acquisition Sequences" subtitle="Automated cold-lead nurture. Fire through the gated send queue; nothing sends while the CRM kill-switch is off." /></AdminWrapper>} />
          {/* Back-compat: the old combined route now lands on lifecycle. */}
          <Route path="/admin/sales/sequences" element={<AdminWrapper><SalesSequences audience="customer" title="Lifecycle Sequences" /></AdminWrapper>} />

          {/* General settings */}
          <Route path="/admin/settings" element={<AdminWrapper><AdminSettings /></AdminWrapper>} />
          <Route path="/admin/settings/payment" element={<AdminWrapper><AdminPaymentSettings /></AdminWrapper>} />

          {/* Explore hub: start page, then one results page per type (config/exploreTypes.js). */}
          <Route path="/explore" element={<Explore />} />
          <Route path="/explore/services" element={<ExploreResults type="services" />} />
          <Route path="/explore/hosts" element={<ExploreResults type="hosts" />} />
          <Route path="/explore/courses" element={<ExploreResults type="courses" />} />
          <Route path="/explore/products" element={<ExploreResults type="products" />} />
          <Route path="/hosts" element={<ToExplore type="hosts" />} />
          <Route path="/host" element={<ToExplore type="hosts" />} />
          <Route path="/courses" element={<ToExplore type="courses" />} />
          <Route path="/course" element={<ToExplore type="courses" />} />
          <Route path="/products" element={<ToExplore type="products" />} />
          <Route path="/product" element={<ToExplore type="products" />} />
          <Route path="/find" element={<ToExplore />} />
          <Route path="/search" element={<ToExplore />} />

          {/* Services directory — public SEO (profession-scoped listing pages) */}
          <Route path="/services" element={<ServicesDirectory />} />
          <Route path="/services/:profession" element={<ProfessionServices />} />

          {/* Profession marketing landing pages (/for/:profession) — sell BAS per profession. */}
          {/* Bespoke standalone /for pages must precede the :profession catch-all. */}
          {/* ForPageScope tags them .for-page so headings keep each page's palette. */}
          <Route element={<ForPageScope />}>
          <Route path="/for/astrologers" element={<Astrologers />} />
          <Route path="/for/architects" element={<ArchitectPage />} />
          <Route path="/for/dentists" element={<DentistPage />} />
          <Route path="/for/chartered-accountants" element={<CharteredAccountants />} />
          <Route path="/for/sports-turf" element={<SportsTurf />} />
          <Route path="/for/lawyers" element={<LawyersPage />} />
          <Route path="/for/pediatricians" element={<Pediatricians />} />
          <Route path="/for/gynecologists" element={<Gynecologists />} />
          <Route path="/for/dermatologists" element={<Dermatologists />} />
          <Route path="/for/doctors" element={<GeneralPhysicians />} />
          <Route path="/for/physiotherapists" element={<Physiotherapists />} />
          <Route path="/for/business-consultant" element={<BusinessConsultants />} />
          <Route path="/for/ent-specialists" element={<EntSpecialists />} />
          <Route path="/for/ophthalmologists" element={<Ophthalmologists />} />
          <Route path="/for/nutritionists" element={<Nutritionists />} />
          <Route path="/for/life-coaches" element={<LifeCoaches />} />
          <Route path="/for/spa" element={<Spas />} />
          <Route path="/for/salon" element={<SalonPage />} />
          <Route path="/for/veterinarians" element={<Veterinarians />} />
          <Route path="/for/:profession" element={<ProfessionLanding />} />
          </Route>

          {/* Feature marketing pages — one bespoke page per slug, global Navbar + Footer.
              Unknown /features/* slugs fall through to the 404 route. */}
          <Route path="/features" element={<FeaturesIndex />} />
          <Route path="/features/cancellations-and-refunds" element={<CancellationsFeature />} />
          <Route path="/features/payments" element={<PaymentsFeature />} />
          <Route path="/features/online-scheduling" element={<SchedulingFeature />} />
          <Route path="/features/booking-pages" element={<BookingPagesFeature />} />
          <Route path="/features/availability" element={<AvailabilityFeature />} />
          <Route path="/features/google-calendar" element={<GoogleCalendarFeature />} />
          <Route path="/features/notifications" element={<NotificationsFeature />} />
          <Route path="/features/client-management" element={<ClientManagementFeature />} />
          <Route path="/features/digital-products" element={<DigitalProductsFeature />} />
          <Route path="/features/courses" element={<CoursesFeature />} />
          <Route path="/features/memberships" element={<MembershipsFeature />} />
          <Route path="/features/reviews" element={<ReviewsFeature />} />
          <Route path="/features/analytics" element={<AnalyticsFeature />} />

          {/* Support / Contact — placeholders; MUST precede the /:profileSlug catch-all */}
          <Route path="/support" element={<Support />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/get-in-touch" element={<Contact />} />
          <Route path="/report-a-bug" element={<ReportBug />} />
          <Route path="/enterprise" element={<Enterprise />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          {/* Tithi's public profile (Community Manager) — linked from her community author chip. */}
          <Route path="/agent-tithi" element={<AgentTithi />} />
          {/* Full-screen shareable product pitch deck (pages/presentation/). */}
          <Route path="/presentation" element={<Presentation />} />
          <Route path="/agents" element={<Agents />} />

          {/* Branded error pages — config-driven (see config/errorCatalog.js).
              One <ErrorPage> component renders all of them; adding a code = a
              catalog entry + a <Route> here + the segment in reservedSegments.js.
              Static paths out-rank the /:profileSlug catch-all in RR v6, but they
              MUST precede it (and be reserved) so a user can't claim "/404". */}
          <Route path="/400" element={<ErrorPage code={400} />} />
          <Route path="/401" element={<ErrorPage code={401} />} />
          <Route path="/403" element={<ErrorPage code={403} />} />
          <Route path="/404" element={<ErrorPage code={404} />} />
          <Route path="/405" element={<ErrorPage code={405} />} />
          <Route path="/408" element={<ErrorPage code={408} />} />
          <Route path="/409" element={<ErrorPage code={409} />} />
          <Route path="/410" element={<ErrorPage code={410} />} />
          <Route path="/413" element={<ErrorPage code={413} />} />
          <Route path="/415" element={<ErrorPage code={415} />} />
          <Route path="/422" element={<ErrorPage code={422} />} />
          <Route path="/429" element={<ErrorPage code={429} />} />
          <Route path="/500" element={<ErrorPage code={500} />} />
          <Route path="/502" element={<ErrorPage code={502} />} />
          <Route path="/503" element={<ErrorPage code={503} />} />
          <Route path="/504" element={<ErrorPage code={504} />} />
          {/* /maintenance is a friendly alias for the 503 maintenance page. */}
          <Route path="/maintenance" element={<ErrorPage code={503} />} />
          {/* /offline — reachable now; the Service Worker will serve it from
              cache in a follow-up branch. */}
          <Route path="/offline" element={<Offline />} />

          {/* Public host/service pages — specific before dynamic */}
          <Route path="/:profileSlug/review" element={<ProfileReviews />} />
          <Route path="/:profileSlug/badges" element={<HostProfile tab="badges" />} />
          {/* Catalog items: slug-only /:u/products/:slug and /:u/courses/:slug; the
              old singular paths render the same page, which resolves the key
              (slug → id → legacy slug) and replaces the URL with the canonical
              slug URL in ONE hop; the edge 301s real requests the same way. */}
          <Route path="/:profileSlug/products/:productSlug" element={<ProductPurchase />} />
          <Route path="/:profileSlug/products/:productSlug/checkout" element={<ProductCheckout />} />
          <Route path="/:username/courses/:slug" element={<CoursePage />} />
          <Route path="/:username/courses/:slug/checkout" element={<CourseCheckout />} />
          <Route path="/:username/courses/:slug/enrolled" element={<CourseEnrolled />} />
          <Route path="/:profileSlug/product/:productSlug" element={<ProductPurchase />} />
          <Route path="/:username/course/:slug" element={<CoursePage />} />
          {/* Profile tabs — each its own URL on the same HostProfile (left card stays).
              These words are reserved service slugs server-side (serviceController
              RESERVED_SERVICE_SLUGS); /membership was the standalone MembershipSpace. */}
          <Route path="/:profileSlug/products" element={<HostProfile tab="products" />} />
          <Route path="/:profileSlug/courses" element={<HostProfile tab="courses" />} />
          <Route path="/:profileSlug/membership" element={<HostProfile tab="membership" />} />
          {/* One membership tier (pass + day-1 bento + plan card) and its checkout. */}
          <Route path="/:profileSlug/membership/:tierSlug" element={<HostProfile tab="membership" membershipPage="detail" />} />
          <Route path="/:profileSlug/membership/:tierSlug/checkout" element={<HostProfile tab="membership" membershipPage="checkout" />} />
          <Route path="/:profileSlug/booking" element={<BookingRedirect />} />
          {/* Website widget — framed by public/embed.js on a host's own site. */}
          <Route path="/embed/:profileSlug" element={<EmbedList />} />
          <Route path="/embed/:profileSlug/:serviceSlug" element={<EmbedService />} />
          <Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} />
          <Route path="/:profileSlug/:serviceSlug" element={<ServiceDetail />} />
          <Route path="/:profileSlug" element={<HostProfile />} />

          {/* Guest (customer) space — /user/* . GuestRoute admits any signed-in user
              (a dual-login host can visit their guest space). GuestLayout wraps them
              in the shared Kept shell with the guest nav model. */}
          <Route element={<GuestRoute><GuestLayout /></GuestRoute>}>
            <Route path="/user" element={<GuestOverview />} />
            <Route path="/user/my-bookings" element={<CustomerBookings />} />
            <Route path="/user/my-bookings/:id" element={<GuestBookingDetail />} />
            <Route path="/user/products" element={<MyCourses key="products" kind="product" />} />
            <Route path="/user/courses" element={<MyCourses />} />
            <Route path="/user/memberships" element={<MyMemberships />} />
            <Route path="/user/memberships/receipts/:id" element={<MembershipReceipt />} />
            <Route path="/user/memberships/:username" element={<MyMembership />} />
            <Route path="/user/invoices" element={<GuestInvoices />} />
            <Route path="/user/profile" element={<CustomerProfile />} />
            <Route path="/user/reviews" element={<CustomerReviews />} />
            <Route path="/user/loyalty" element={<Loyalty />} />
            <Route path="/user/chat" element={<ChatPage />} />
          </Route>

          {/* Leave a review for one completed booking (booking-completed email CTA).
              Shared + ownership-checked: either party to a booking may use it, so it
              stays role-agnostic and top-level — NOT under /user. */}
          <Route path="/review/:bookingId" element={<ProtectedRoute><ReviewPage /></ProtectedRoute>} />

          {/* Public, token-authorized guest self-service (MF3 #516). No auth guard —
              the signed manage-booking token IS the auth. Reachable by an anonymous
              (no-session) guest from their confirmation link / email. */}
          <Route path="/manage-booking/:token" element={<ManageBooking />} />

          {/* Backward-compat: old flat guest paths → /user/* (in-flight emails, bookmarks). */}
          <Route path="/my-bookings" element={<Navigate to="/user/my-bookings" replace />} />
          <Route path="/profile" element={<Navigate to="/user/profile" replace />} />
          <Route path="/reviews" element={<Navigate to="/user/reviews" replace />} />
          <Route path="/loyalty" element={<Navigate to="/user/loyalty" replace />} />

          {/* Unknown URL → branded 404 (same component as the /404 route). */}
          <Route path="*" element={<ErrorPage code={404} />} />
        </Routes>
      </Suspense>
      </main>
      {!GUIDES_IN_PAGE.test(location.pathname) && <PageGuides pathname={location.pathname} />}
      {/* The product/service chrome drops only the default footer: a not-found
          state's minimal footer (useMinimalFooter) still renders there. */}
      {footerMode === 'minimal'
        ? !chromeHidden && !location.pathname.startsWith('/admin') && <Footer variant="minimal" />
        : !hideFooter && (compactFooter
          ? <Footer variant="compact" stickyBar hostColor={hostColor} />
          : <Footer variant="full" showSignupCta={!/^\/(?:how-it-works|enterprise)\/*$/i.test(location.pathname)} />)}
      </RouteErrorBoundary>
      {!hideBot && (
        <Suspense fallback={null}>
          {HELP_PAGE.test(location.pathname) ? <BotWidget /> : <CookieButton />}
        </Suspense>
      )}
      {/* Site-wide "The Opening" takeover — self-gates on window + route + one-per-device. */}
      <Suspense fallback={null}><OpeningTakeover /></Suspense>
    </ChromeContext.Provider>
  );
}

export default App;
