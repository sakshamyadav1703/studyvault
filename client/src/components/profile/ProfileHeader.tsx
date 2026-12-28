import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Shield, Check, CheckCheck, Copy, Edit3, Plus, Sparkles, X } from "lucide-react";
import { pill, type Info } from "./shared";

export default function ProfileHeader({ profile, own, isAdmin, streak, onSave: save }: { profile: Info; own: boolean; isAdmin?: boolean; streak: number; onSave: (next: Info) => Promise<boolean> }) {
  const [draft, setDraft] = useState<Info | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const field = "w-full border px-3 py-1.5 text-sm";

  function addTopic(e: FormEvent) {
    e.preventDefault();
    const t = topic?.trim();
    if (t && !profile.topics.includes(t)) save({ ...profile, topics: [...profile.topics, t] });
    setTopic(null);
  }
  async function share() {
    await navigator.clipboard?.writeText(`${window.location.origin}/u/${profile.handle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
      <div className="relative overflow-hidden rounded-3xl border bg-[var(--card)] shadow-[0_8px_30px_rgba(26,26,46,0.04)]">
        <div className="relative h-28 bg-gradient-to-r from-[#ece8fb] via-[#f6f4ef] to-[#e6f7f0] sm:h-36 dark:from-[#211d3a] dark:via-[#1a1a24] dark:to-[#132922]">
          <div className="absolute right-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
            <button onClick={share} className={`${pill} border bg-[var(--card)] transition active:scale-95`}>{copied ? <CheckCheck size={14} /> : <Copy size={14} />}<span className="hidden sm:inline">{copied ? "Copied link" : "Share profile"}</span></button>
            {own && isAdmin && <Link to="/admin" className={`${pill} border bg-[var(--card)] transition active:scale-95`}><Shield size={14} />Admin</Link>}
            {own && (draft ? (
              <>
                <button onClick={() => setDraft(null)} className={`${pill} border bg-[var(--card)] transition active:scale-95`}><X size={14} />Cancel</button>
                <button onClick={async () => { if (await save(draft)) setDraft(null); }} className={`${pill} bg-[#5243c2] text-white transition active:scale-95`}><Check size={14} />Save</button>
              </>
            ) : (
              <button onClick={() => setDraft(profile)} className={`${pill} bg-[#5243c2] text-white transition active:scale-95`}><Edit3 size={14} /><span className="hidden sm:inline">Edit profile</span><span className="sm:hidden">Edit</span></button>
            ))}
          </div>
        </div>
        <div className="px-6 pb-7 sm:px-8">
          <div className="relative z-10 -mt-12 mb-5 flex flex-col gap-5 sm:-mt-14 sm:flex-row sm:items-end">
            <div className="flex h-24 w-24 select-none items-center justify-center rounded-2xl bg-[#5243c2] font-serif text-3xl italic text-white shadow-lg ring-4 ring-[var(--card)] sm:h-28 sm:w-28 sm:text-4xl">{profile.name.charAt(0).toUpperCase()}</div>
            <div className="min-w-0 flex-1 pt-1">
              {draft ? (
                <div className="max-w-md space-y-2">
                  <input aria-label="Name" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} />
                  <input aria-label="Role" value={draft.headline} maxLength={80} placeholder="Your focus or degree" onChange={(e) => setDraft({ ...draft, headline: e.target.value })} className={field} />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-serif text-2xl tracking-tight sm:text-3xl">{profile.name}</h1>
                    {streak > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f7f0] px-2.5 py-0.5 text-[11px] font-medium text-[#157347]"><Sparkles size={12} />Active Learner</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-[var(--muted)]">@{profile.handle}{profile.headline && ` • ${profile.headline}`}</p>
                </>
              )}
            </div>
          </div>
          {draft
            ? <textarea aria-label="Bio" rows={2} maxLength={300} value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} className="mb-5 w-full max-w-2xl border px-3.5 py-2.5 text-sm" />
            : <p className="mb-5 max-w-2xl text-sm leading-relaxed sm:text-[15px]">{profile.bio || (own && "Add a short bio with Edit profile.")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {profile.topics.map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full border bg-[var(--bg)] px-3 py-1 text-xs font-medium">
                {t}
                {own && !draft && <button onClick={() => save({ ...profile, topics: profile.topics.filter((x) => x !== t) })} aria-label={`Remove ${t}`} className="opacity-40 hover:text-rose-500 hover:opacity-100"><X size={12} /></button>}
              </span>
            ))}
            {own && !draft && (topic === null ? (
              <button onClick={() => setTopic("")} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#5243c2]/40 px-2.5 py-1 text-xs text-[#5243c2]"><Plus size={12} />Add topic</button>
            ) : (
              <form onSubmit={addTopic}><input autoFocus value={topic} maxLength={30} placeholder="Add topic…" onChange={(e) => setTopic(e.target.value)} onBlur={() => setTopic(null)} className="w-28 !rounded-full border border-[#5243c2] px-3 py-1 text-xs" /></form>
            ))}
          </div>
        </div>
      </div>
  );
}
