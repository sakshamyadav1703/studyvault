import { useNavigate } from "react-router-dom";
import { ArrowRight, Bookmark, Compass, FileText, Folder, Globe, Layers, Link as LinkIcon, ShieldCheck, Sparkles, Star, Zap } from "lucide-react";
import { useMotion } from "../lib/motion";

export default function Landing() {
  const navigate = useNavigate();
  useMotion();
  return (
    <main className="min-h-[calc(100vh-4rem)] overflow-x-hidden">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-20 lg:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#161922] border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#5243c2]" />
              <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#5243c2] dark:text-[#a89fff]">
                Your learning, in good company
              </span>
            </div>

            <h1 className="font-serif text-[42px] sm:text-6xl lg:text-[68px] font-semibold tracking-tight leading-[1.06] text-slate-900 dark:text-white">
              A little more
              <br />
              <span className="italic text-[#5243c2] dark:text-[#9889ff] font-medium">room to learn.</span>
            </h1>

            <p className="text-[16px] sm:text-[19px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              All your class notes, helpful links, and study files — neatly together, easy to find, and yours to share when you’re ready.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1 sm:pt-2">
              <button
                onClick={() => navigate('/signup')}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#5243c2] hover:bg-[#4b3bb3] text-white font-medium text-[15px] shadow-md shadow-[#5243c2]/25 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                Create your free space <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/search')}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white dark:bg-[#161922] border border-slate-200 dark:border-slate-700 hover:border-slate-300 text-slate-800 dark:text-slate-100 font-medium text-[15px] shadow-xs transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <Compass className="w-4 h-4 text-slate-500" />
                Explore public notes
              </button>
            </div>

            {/* Social Proof */}
            <div className="flex items-center gap-3.5 pt-3">
              <div className="flex -space-x-2">
                {[
                  { l: 'A', bg: 'bg-[#e6e3fc] text-[#4b3bb3]' },
                  { l: 'M', bg: 'bg-[#dff5ea] text-[#1f7a53]' },
                  { l: 'J', bg: 'bg-[#fdf2d4] text-[#9b6a00]' },
                  { l: '+', bg: 'bg-[#e2f5ec] text-[#1f7a53]' },
                ].map((a, idx) => (
                  <span
                    key={idx}
                    className={`w-7 h-7 rounded-full border-2 border-[#faf9f5] dark:border-[#0f1117] flex items-center justify-center text-[11px] font-bold ${a.bg}`}
                  >
                    {a.l}
                  </span>
                ))}
              </div>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                A shared library made by students, for students
              </span>
            </div>
          </div>

          {/* Right Column: Floating, tilted interactive mockup card */}
          <div className="stage lg:col-span-6 relative flex items-center justify-center py-6">
            {/* Soft mint radial glow behind card */}
            <div className="absolute w-80 h-80 sm:w-[420px] sm:h-[420px] rounded-full bg-[#dcf3e7]/70 dark:bg-[#1f7a53]/15 blur-3xl pointer-events-none" />

            <div className="tilt relative w-full max-w-md">
              {/* Top-right floating pill */}
              <div className="absolute -top-6 right-2 sm:-right-8 z-20 flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-[#1b1f2a] border border-slate-200/80 dark:border-slate-700 shadow-xl shadow-slate-900/5 rotate-3">
                <span className="w-9 h-9 rounded-xl bg-[#e3f5ec] dark:bg-[#122d22] flex items-center justify-center text-[#1f7a53] dark:text-[#6ee7b7]">
                  <Layers className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">Neatly organized</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Folders within folders</p>
                </div>
              </div>

              {/* Main Card */}
              <div className="rounded-3xl bg-white dark:bg-[#161922] border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-slate-900/8 overflow-hidden p-6 space-y-4">
                <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-slate-400">My Library</p>
                  <h3 className="font-serif text-2xl font-semibold text-slate-900 dark:text-white mt-0.5">
                    My study space
                  </h3>
                </div>

                <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Example library</p>

                {/* DSA & Algorithms folder row */}
                <button
                  onClick={() => navigate('/signup')}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-[#5243c2]/40 bg-slate-50/50 dark:bg-[#1b1f2a] transition-all text-left group"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-[#ece9fc] dark:bg-[#2a2450] flex items-center justify-center text-[#5243c2] dark:text-[#a89fff]">
                      <Folder className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#5243c2] transition-colors">
                        DSA &amp; Algorithms
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">3 notes · 2 links</p>
                    </div>
                  </div>
                  <Globe className="w-4 h-4 text-slate-400" />
                </button>

                {/* CAP Theorem note row */}
                <button
                  onClick={() => navigate('/search')}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-[#1f7a53]/40 bg-white dark:bg-[#1b1f2a] shadow-xs transition-all text-left group"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-[#e3f5ec] dark:bg-[#122d22] flex items-center justify-center text-[#1f7a53] dark:text-[#6ee7b7]">
                      <FileText className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#1f7a53] transition-colors">
                        CAP Theorem Cheat Sheet
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Updated just now</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#b47b00] dark:text-[#fcd34d]">
                    <Star className="w-3.5 h-3.5 fill-current" /> 64
                  </span>
                </button>

                {/* Visualgo Graph Visualizer link row */}
                <button
                  onClick={() => navigate('/search')}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-[#b47b00]/40 bg-white dark:bg-[#1b1f2a] shadow-xs transition-all text-left group"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-[#fdf3d7] dark:bg-[#2d2410] flex items-center justify-center text-[#b47b00] dark:text-[#fcd34d]">
                      <LinkIcon className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#b47b00] transition-colors">
                        Visualgo Graph Visualizer
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Study link</p>
                    </div>
                  </div>
                  <Bookmark className="w-4 h-4 text-[#5243c2]" />
                </button>

                {/* Card Footer */}
                <div className="pt-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
                  <span>Your space, your rules</span>
                  <span className="inline-flex items-center gap-1 text-[#1f7a53] dark:text-[#6ee7b7]">
                    <Globe className="w-3 h-3" /> Share when ready
                  </span>
                </div>
              </div>

              {/* Bottom-left floating pill */}
              <div className="absolute -bottom-6 left-2 sm:-left-10 z-20 flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-[#1b1f2a] border border-slate-200/80 dark:border-slate-700 shadow-xl shadow-slate-900/5 -rotate-1">
                <span className="w-9 h-9 rounded-xl bg-[#fdf3d7] dark:bg-[#2d2410] flex items-center justify-center text-[#b47b00] dark:text-[#fcd34d]">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">Study together</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Discover helpful notes</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Feature Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <div className="border-t border-slate-200/80 dark:border-slate-800 pt-14 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="reveal flex items-start gap-4">
            <span className="w-11 h-11 rounded-2xl bg-[#e3f5ec] dark:bg-[#122d22] flex items-center justify-center text-[#1f7a53] dark:text-[#6ee7b7] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-white">
                Keep it yours, or share
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Everything starts private by default. Publish notes and study links to the community only when you choose.
              </p>
            </div>
          </div>

          <div className="reveal flex items-start gap-4">
            <span className="w-11 h-11 rounded-2xl bg-[#fdf3d7] dark:bg-[#2d2410] flex items-center justify-center text-[#b47b00] dark:text-[#fcd34d] shrink-0">
              <Compass className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-white">Find your next aha</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Search your library and public community notes by keyword with ⌘K, or search your own library by meaning with AI.
              </p>
            </div>
          </div>

          <div className="reveal flex items-start gap-4">
            <span className="w-11 h-11 rounded-2xl bg-[#ece9fc] dark:bg-[#2a2450] flex items-center justify-center text-[#5243c2] dark:text-[#a89fff] shrink-0">
              <Zap className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-white">Built for exam week</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Pin high-yield sheets to your dashboard, preview PDFs and diagrams without leaving your tab, and find answers in seconds.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
