import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Globe, Lock, Sparkles, Upload, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

const SEEN_KEY = "studyvault_welcome_day"; // last day the popup was shown
const UPLOADED_KEY = "studyvault_uploaded"; // set once someone has uploaded
const HIDDEN_ROUTES = ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/admin"];

export default function WelcomePopup() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading || HIDDEN_ROUTES.includes(pathname)) return;
    let cancelled = false;
    let timer: number | undefined;

    async function check() {
      const today = new Date().toDateString();
      const uploadedKey = `${UPLOADED_KEY}:${user?.id ?? "guest"}`;
      if (localStorage.getItem(uploadedKey) === "1") return;

      // ask the server each time, because they may have uploaded since logging in
      if (user) {
        const data = await api("/auth/me");
        if (data.user.has_uploaded) {
          localStorage.setItem(uploadedKey, "1");
          localStorage.setItem(`${UPLOADED_KEY}:guest`, "1");
          if (!cancelled) setOpen(false);
          return;
        }
      }

      if (cancelled || localStorage.getItem(SEEN_KEY) === today) return;
      timer = window.setTimeout(() => {
        localStorage.setItem(SEEN_KEY, today);
        setOpen(true);
      }, 600);
    }

    // if storage or the server is unavailable, stay quiet
    check().catch(() => {});
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname, user, loading]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function dismiss() {
    setOpen(false);
  }

  function handleUpload() {
    dismiss();
    navigate(user ? "/home" : "/signup");
  }

  if (!open || HIDDEN_ROUTES.includes(pathname)) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-popup-title"
      onClick={dismiss}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="page relative w-full max-w-md space-y-5 rounded-3xl border bg-[var(--card)] p-6 shadow-2xl sm:p-7"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close welcome message"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[var(--muted)] transition hover:bg-black/5 active:scale-90 dark:hover:bg-white/10"
        >
          <X size={18} />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ece9fc] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5243c2] dark:bg-[#2a2450] dark:text-[#a89fff]">
          <Sparkles size={12} /> Share &amp; Remember
        </div>

        <div className="space-y-2">
          <h2 id="welcome-popup-title" className="font-serif text-2xl font-semibold leading-snug sm:text-[26px]">
            Upload your notes for the future.
          </h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            StudyVault isn&apos;t just for browsing notes — save your own notes, links, and files so they&apos;re ready when exams come around, and helpful for other students too.
          </p>
        </div>

        <ul className="space-y-2.5 text-sm">
          <li className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#ece9fc] text-[#5243c2] dark:bg-[#2a2450] dark:text-[#a89fff]">
              <Lock size={15} />
            </span>
            <span><b>Private by default</b> — keep drafts just for you.</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#e3f5ec] text-[#1f7a53] dark:bg-[#122d22] dark:text-[#6ee7b7]">
              <Globe size={15} />
            </span>
            <span><b>Help others too</b> — publish useful sheets anytime.</span>
          </li>
        </ul>

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="button"
            onClick={handleUpload}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#5243c2] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#4336a3] active:scale-[0.98] sm:flex-1"
          >
            <Upload size={15} /> Upload my notes
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="w-full rounded-full border bg-[var(--bg)] px-5 py-3 text-sm font-medium transition active:scale-[0.98] sm:w-auto"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
