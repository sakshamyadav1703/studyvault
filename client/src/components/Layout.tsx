import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowRight, BookOpen, Compass, Home, Library, LogOut, Moon, Search, Sparkles, Sun, User } from "lucide-react";
import QuickSearch from "./QuickSearch";
import FeedbackButton from "./FeedbackButton";
import WelcomePopup from "./WelcomePopup";
import { useAuth } from "../context/AuthContext";

const ROUTES: Record<string, string> = {
  home: "sage", library: "indigo", "my-library": "indigo", folders: "amber",
  search: "cobalt", explore: "cobalt", profile: "plum",
};
const VIBES = ["sage", "indigo", "amber", "cobalt"];

function paletteFor(route: string) {
  if (route === "home" || route === "folders") {
    try {
      const vibe = localStorage.getItem("studyvault_desk_vibe");
      if (vibe && VIBES.includes(vibe)) return vibe;
    } catch { /* storage blocked: use auto */ }
  }
  return ROUTES[route] ?? "default";
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [searching, setSearching] = useState(false);
  const showNav = user || !["/", "/login", "/signup"].includes(pathname);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  // route colour identity: palette lives in index.css
  const route = pathname.startsWith("/u/") ? "profile" : pathname.split("/")[1] || "landing";
  const palette = paletteFor(route);
  useEffect(() => {
    document.documentElement.dataset.palette = palette;
  }, [palette]);

  // Cmd/Ctrl + K opens quick search
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching((v) => !v);
      }
      if (e.key === "Escape") setSearching(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navItems = [
    [user ? "/home" : "/", Home, "Home"],
    ["/library", Library, "Library"],
    ["/search", Compass, "Explore"],
    ...(user ? [["/ask", Sparkles, "Ask"] as const, ["/profile", User, "Profile"] as const] : []),
  ] as const;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 dark:border-slate-800/80 bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link to="/" onClick={() => { setSearching(false); window.scrollTo(0, 0); }} className="flex items-center gap-2 shrink-0 active:scale-95 transition">
              <span className="w-9 h-9 rounded-xl bg-[#5243c2] flex items-center justify-center shadow-sm shadow-[#5243c2]/25"><BookOpen className="w-5 h-5 text-white" strokeWidth={2.1} /></span>
              <span className="font-serif text-[20px] sm:text-[21px] font-bold tracking-tight">StudyVault<span className="text-[#5243c2]">.</span></span>
            </Link>
            {showNav && (
              <nav className="hidden md:flex items-center gap-1">
                {navItems.slice(0, user ? 4 : 3).map(([to, Icon, label]) => (
                  <NavLink
                    key={to}
                    to={to}
                    end
                    className={({ isActive }) => `px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 transition active:scale-95 ${isActive ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-slate-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"}`}
                  >
                    <Icon className="w-4 h-4" /> {label === "Library" ? "My Library" : label}
                  </NavLink>
                ))}
              </nav>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {showNav ? (
              <button onClick={() => setSearching(true)} aria-label="Quick search" className="flex items-center gap-2 p-2 sm:px-3 sm:py-1.5 rounded-full sm:rounded-xl border bg-[var(--card)] text-sm text-slate-500 transition active:scale-95 hover:border-[#5243c2]/40">
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline">Search…</span>
                <kbd className="hidden sm:inline ml-2 text-[10px]">⌘K</kbd>
              </button>
            ) : (
              <>
                <Link to="/search" className="hidden sm:inline-flex px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300">Explore materials</Link>
                <Link to="/login" className="px-2.5 sm:px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">Log in</Link>
              </>
            )}
            <button onClick={() => setDark(!dark)} aria-label="Toggle theme" className="p-2 rounded-full border bg-[var(--card)] text-slate-600 dark:text-slate-300 transition active:scale-95 hover:border-[#5243c2]/40">
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user && (
              <NavLink to="/profile" className={({ isActive }) => `hidden md:inline-flex rounded-full px-4 py-2 text-sm font-medium transition active:scale-95 ${isActive ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "hover:bg-black/5 dark:hover:bg-white/5"}`}>
                Profile
              </NavLink>
            )}
            {user ? (
              <button onClick={() => window.confirm("Log out of StudyVault?") && logout()} title="Log out" aria-label="Log out" className="p-2 rounded-full text-slate-500 transition active:scale-95 hover:text-rose-500">
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <Link to="/signup" className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#5243c2] hover:bg-[#4336a3] text-white text-sm font-medium whitespace-nowrap transition active:scale-95">
                Get started <ArrowRight className="w-4 h-4 hidden sm:inline" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {searching && <QuickSearch onClose={() => setSearching(false)} />}
      <main key={pathname} data-route={route} className={`page ${showNav ? "pb-24 md:pb-0" : "pb-6 md:pb-0"}`}><Outlet /></main>

      {showNav && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-slate-800/80 bg-[var(--card)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
        >
          <div className={`grid ${user ? "grid-cols-5" : "grid-cols-3"} h-16 px-1`}>
            {navItems.map(([to, Icon, label]) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:scale-90 ${isActive ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}
              >
                {({ isActive }) => (
                  <>
                    <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${isActive ? "bg-[var(--accent-soft)]" : ""}`}>
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <FeedbackButton />
      <WelcomePopup />
    </>
  );
}
