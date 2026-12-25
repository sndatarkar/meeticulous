import { Toaster, ToastBar } from 'react-hot-toast';
import useIsMobile from '../../hooks/useIsMobile';

// The site's one toast host, dressed as the kit's Toast (design-system/components/feedback):
// ink ground, white text, slot radius, overlay shadow. react-hot-toast puts its own look and
// keyframes inline on every toast, so the brand values have to go through `style` to win.
const SURFACE = {
  background: 'var(--bg-inverse)',
  color: 'var(--mt-white)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-lg)',
  padding: 'var(--space-4) var(--space-5)',
  maxWidth: 'min(400px, calc(100vw - var(--space-8)))',
  fontFamily: 'var(--font-body)',
  fontSize: 'var(--text-body-s)',
  fontWeight: 'var(--weight-medium)',
  lineHeight: 'var(--lh-body-s)',
};

const MOTION_IN = 'var(--dur-base) var(--ease-out)';
const MOTION_OUT = 'var(--dur-fast) var(--ease-out)';

// Icon chips: a light tone disc with the strong tone glyph reads clearly on ink.
const TOAST_OPTIONS = {
  className: 'mt-hot-toast',
  error: { iconTheme: { primary: 'var(--red-100)', secondary: 'var(--red-700)' } },
  success: { iconTheme: { primary: 'var(--green-100)', secondary: 'var(--green-700)' } },
  loading: { iconTheme: { primary: 'var(--mt-pink)', secondary: 'var(--neutral-600)' } },
};

// Phones and tablets (below lg, where the tab bars show): at the top, under the page's bar. The bottom
// holds the main button, the tab bar and the keyboard, and a message there covered the first and hid
// behind the last (founder, 2026-12-25).
const PHONE = '(max-width: 1023.98px)';
const UNDER_BAR = { top: 'calc(env(safe-area-inset-top, 0px) + 76px)' };

export default function BrandToaster() {
  const phone = useIsMobile(PHONE);
  return (
    <Toaster position={phone ? 'top-center' : 'bottom-right'} gutter={10} containerStyle={phone ? UNDER_BAR : undefined} toastOptions={TOAST_OPTIONS}>
      {(t) => (
        <ToastBar
          toast={t}
          style={{
            ...SURFACE,
            // Motion is CSS transitions (index.css, .mt-hot-toast), not the library's keyframes,
            // so a toast dismissed mid-entry reverses from where it is instead of restarting.
            animation: 'none',
            // Exit quicker than entry: the system is answering, not asking.
            transition: `opacity ${t.visible ? MOTION_IN : MOTION_OUT}, transform ${t.visible ? MOTION_IN : MOTION_OUT}`,
            // Visible: leave opacity/transform to the stylesheet so @starting-style can run.
            opacity: t.visible ? undefined : 0,
            transform: t.visible ? undefined : `translateY(${phone ? -6 : 6}px) scale(.97)`,
          }}
        />
      )}
    </Toaster>
  );
}
