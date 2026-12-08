import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';

export function NavLink({ item, className, onClick }) {
  if (item.to) return <Link to={item.to} className={className} onClick={onClick}>{item.label}</Link>;
  return <a href={item.href} className={className} onClick={onClick}>{item.label}</a>;
}

function CtaButton({ to, children, className }) {
  return (
    <Link to={to} className={`inline-flex items-center justify-center gap-2 rounded-full bg-[color:var(--ca-primary)] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(30,58,95,0.24)] transition-all hover:brightness-110 hover:no-underline ${className}`}>
      {children}
    </Link>
  );
}

export default function IndustryNavbar({ items, headerRef, style, startTo = '/become-a-host', loginTo = '/login?as=host' }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header ref={headerRef} style={style} className="sticky top-0 z-50 border-b border-black/5 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Link to="/" className="flex items-center gap-2 hover:no-underline" aria-label="Meeticulous — home">
          <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-md" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="font-heading text-[15px] font-extrabold tracking-tight text-[color:var(--ca-primary)]">Meeticulous</span>
        </Link>
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
          {items.map((item) => (
            <NavLink key={item.label} item={item} className="text-sm font-medium text-[color:var(--ca-ink)] transition-colors hover:text-[color:var(--ca-primary)] hover:no-underline" />
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <Link to={loginTo} className="text-sm font-semibold text-[color:var(--ca-ink)] hover:text-[color:var(--ca-primary)] hover:no-underline">Login</Link>
          <CtaButton to={startTo} className="!px-5 !py-2.5">Start Free <ArrowRight size={15} /></CtaButton>
        </div>
        <button type="button" className="lg:hidden" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      <AnimatePresence>
        {menuOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-black/5 bg-white lg:hidden">
            <div className="flex flex-col gap-1 px-5 py-4">
              {items.map((item) => (
                <NavLink key={item.label} item={item} onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2.5 text-sm font-medium text-[color:var(--ca-ink)] hover:bg-[color:var(--ca-cream)] hover:no-underline" />
              ))}
              <div className="mt-2 flex items-center gap-3 border-t border-black/5 pt-3">
                <Link to={loginTo} className="flex-1 rounded-[16px] border-2 border-black/10 py-2.5 text-center text-sm font-semibold text-[color:var(--ca-ink)] hover:no-underline">Login</Link>
                <CtaButton to={startTo} className="flex-1">Start Free <ArrowRight size={15} /></CtaButton>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
