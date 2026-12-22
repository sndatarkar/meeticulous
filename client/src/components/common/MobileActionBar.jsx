export default function MobileActionBar({ hidden = false, children }) {
  return (
    <div
      aria-hidden={hidden}
      className={`sd-floating-bar${hidden ? ' is-hidden' : ''} lg:hidden fixed bottom-0 inset-x-0 z-40 flex items-center gap-3 bg-white border-t border-gray-200 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]`}
    >
      {children}
    </div>
  );
}
