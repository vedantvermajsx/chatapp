import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { APP_NAME, NAV_LINKS } from '../../utils/appLinks';

/**
 * Shared frame for public pages (landing, downloads): glass nav, scroll container, footer.
 * The app shell locks body scroll, so this owns its own scroll area and handles #hash links.
 */
export default function MarketingShell({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const scrollRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);

  const goSection = (e, id) => {
    const el = scrollRef.current?.querySelector(`#${id}`);
    if (el && pathname === '/') {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setOpen(false);
    }
  };

  const ctaTo = user ? '/chat' : '/login';
  const ctaLabel = user ? 'Open chat' : 'Sign in';

  return (
    <div ref={scrollRef} className="mk h-full w-full overflow-y-auto overflow-x-hidden custom-scrollbar" style={{ color: 'var(--g-fg)' }}>
      <header
        className="glass sticky top-0 z-40"
      >
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6" aria-label="Main">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/icon.png" alt="" className="h-8 w-8 rounded-lg object-contain" />
            <span className="font-display text-[16px] font-medium tracking-tight">{APP_NAME}</span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => {
              const id = l.to.startsWith('/#') ? l.to.slice(2) : null;
              return (
                <Link
                  key={l.label}
                  to={id ? '/' : l.to}
                  state={id ? { section: id } : undefined}
                  onClick={id ? (e) => goSection(e, id) : undefined}
                  className="mk-link rounded-full px-3.5 py-1.5 text-[14px] font-medium"
                >
                  {l.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Link to={ctaTo} className="mk-btn mk-btn-primary hidden sm:inline-flex">{ctaLabel}</Link>
            <button
              type="button"
              className="mk-icon-btn md:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>

        {open && (
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-4 md:hidden">
            {NAV_LINKS.map((l) => {
              const id = l.to.startsWith('/#') ? l.to.slice(2) : null;
              return (
                <Link
                  key={l.label}
                  to={id ? '/' : l.to}
                  state={id ? { section: id } : undefined}
                  onClick={id ? (e) => goSection(e, id) : () => setOpen(false)}
                  className="mk-link rounded-xl px-3 py-2.5 text-[15px] font-medium"
                >
                  {l.label}
                </Link>
              );
            })}
            <Link to={ctaTo} className="mk-btn mk-btn-primary mt-2 justify-center">{ctaLabel}</Link>
          </div>
        )}
      </header>

      <main>{children}</main>

      <footer className="border-t" style={{ borderColor: 'var(--g-line)' }}>
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13px] sm:flex-row sm:px-6" style={{ color: 'color-mix(in srgb, var(--g-fg) 60%, transparent)' }}>
          <div className="flex items-center gap-2">
            <img src="/icon.png" alt="" className="h-5 w-5 rounded object-contain" />
            <span>© {new Date().getFullYear()} {APP_NAME}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link to="/downloads" className="mk-link-plain">Downloads</Link>
            <Link to="/terms" className="mk-link-plain">Terms</Link>
            <Link to="/cookie-policy" className="mk-link-plain">Cookies</Link>
            <Link to={ctaTo} className="mk-link-plain">{ctaLabel}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
