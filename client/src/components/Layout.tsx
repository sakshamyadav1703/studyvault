import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowRight, BookOpen, Compass, Home, Library, LogOut, Moon, Search, Sun } from "lucide-react";
import QuickSearch from "./QuickSearch";
import { useAuth } from "../context/AuthContext";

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

  // app pages get their own background colour
  useEffect(() => {
    const inApp = ["/home", "/library", "/search"].includes(pathname) || pathname.startsWith("/folders/");
    document.documentElement.classList.toggle("app-bg", inApp);
  }, [pathname]);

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

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 dark:border-slate-800/80 bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" onClick={() => { setSearching(false); window.scrollTo(0, 0); }} className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#5243c2] flex items-center justify-center shadow-sm shadow-[#5243c2]/25"><BookOpen className="w-5 h-5 text-white" strokeWidth={2.1} /></span>
              <span className="font-serif text-[21px] font-bold tracking-tight">StudyVault<span className="text-[#5243c2]">.</span></span>
            </Link>
            {showNav && <nav className="hidden md:flex items-center gap-1">
              {([[user ? "/home" : "/", Home, "Home"], ["/library", Library, "My Library"], ["/search", Compass, "Explore"]] as const).map(([to, Icon, label]) => (
                <NavLink key={to} to={to} end className={({ isActive }) => `px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${isActive ? "bg-[#5243c2]/10 text-[#5243c2]" : "text-slate-600 dark:text-slate-400"}`}><Icon className="w-4 h-4" /> {label}</NavLink>
              ))}
            </nav>}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {showNav ? (
              <button onClick={() => setSearching(true)} aria-label="Quick search" className="flex items-center gap-2 px-3 py-1.5 rounded-xl border bg-[var(--card)] text-sm text-slate-500"><Search className="w-4 h-4" /> <span className="hidden sm:inline">Search…</span> <kbd className="hidden sm:inline ml-2 text-[10px]">⌘K</kbd></button>
            ) : (
              <>
                <Link to="/search" className="hidden sm:inline-flex px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300">Explore materials</Link>
                <Link to="/login" className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300">Log in</Link>
              </>
            )}
            <button onClick={() => setDark(!dark)} aria-label="Toggle theme" className="p-2 rounded-full border bg-[var(--card)] text-slate-600 dark:text-slate-300">{dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}</button>
            {user && <NavLink to="/profile" className={({ isActive }) => `rounded-full px-4 py-2 text-sm font-medium ${isActive ? "bg-[#5243c2]/10 text-[#5243c2]" : ""}`}>Profile</NavLink>}
            {user ? (
              <button onClick={() => window.confirm("Log out of StudyVault?") && logout()} title="Log out" className="p-2 text-slate-500"><LogOut className="w-4 h-4" /></button>
            ) : (
              <Link to="/signup" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5243c2] hover:bg-[#4336a3] text-white text-sm font-medium">Get started <ArrowRight className="w-4 h-4" /></Link>
            )}
          </div>
        </div>
      </header>
      {searching && <QuickSearch onClose={() => setSearching(false)} />}
      <main key={pathname} className="page"><Outlet /></main>
    </>
  );
}
