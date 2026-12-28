import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Award, BookOpen, Check, CheckCheck, Copy, Edit3, ExternalLink, Flame, Folder, Globe, Lock, Moon, Plus, Settings, Shield, Sparkles, Star, X, Bell } from "lucide-react";
import ItemCard from "../components/ItemCard";
import { api } from "../lib/api";
import { getPref, setPref } from "../lib/local";

type Info = { name: string; handle: string; headline: string; bio: string; topics: string[] };
type Sheet = { id: string; title: string; type: "note" | "link" | "file"; visibility: "public" | "private"; star_count: number; created_at: string; folder: string | null; tags: string[]; content: string | null; link_url: string | null; description: string | null };
type Data = { profile: Info; items: Sheet[]; starred?: Sheet[]; activity?: { day: string; count: number }[] };

const HEAT = ["bg-stone-200/70 dark:bg-slate-800", "bg-[#d8d3f8] dark:bg-[#2f2863]", "bg-[#b0a6f0] dark:bg-[#413594]", "bg-[#7c6ee0] dark:bg-[#5243c2]", "bg-[#5243c2] dark:bg-[#8275e6]"];
const dayKey = (back: number) => new Date(Date.now() - back * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const card = "rounded-2xl bg-[var(--card)] border";
const pill = "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium";

export default function Profile() {
  const { handle } = useParams(); // /u/:handle = public view
  const own = !handle;
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Info | null>(null);
  const [tab, setTab] = useState(own ? "overview" : "public");
  const [topic, setTopic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [confirmPublish, setConfirm] = useState(() => getPref("confirmPublish", true));
  const [compact, setCompact] = useState(() => getPref("compact", false));

  const load = useCallback(() => {
    api(own ? "/profile" : `/profile/u/${encodeURIComponent(handle!)}`).then(setData).catch((e) => setError(e.message));
  }, [own, handle]);
  useEffect(load, [load]);

  if (!data) return <p className="p-8">{error || "Loading…"}</p>;
  const { profile, items, starred = [], activity = [] } = data;
  const published = items.filter((i) => i.visibility === "public");
  const counts = new Map(activity.map((a) => [a.day, a.count]));
  let streak = 0;
  for (let d = counts.has(dayKey(0)) ? 0 : 1; counts.has(dayKey(d)); d++) streak++;

  async function save(next: Info) {
    try {
      await api("/profile", { method: "PATCH", body: JSON.stringify(next) });
      setDraft(null);
      setError("");
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function addTopic(e: FormEvent) {
    e.preventDefault();
    const t = topic?.trim();
    if (t && !profile.topics.includes(t)) save({ ...profile, topics: [...profile.topics, t] });
    setTopic(null);
  }
  async function toggle(i: Sheet) {
    const visibility = i.visibility === "public" ? "private" : "public";
    if (visibility === "public" && confirmPublish && !window.confirm(`Make "${i.title}" public?`)) return;
    try {
      await api(`/items/${i.id}`, { method: "PATCH", body: JSON.stringify({ visibility }) });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function share() {
    await navigator.clipboard?.writeText(`${window.location.origin}/u/${profile.handle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const stats = [
    ["Total notes", items.length, BookOpen, "bg-[#edeafc] text-[#5243c2] dark:bg-[#2a2456]"],
    ["Stars earned", items.reduce((n, i) => n + i.star_count, 0), Star, "bg-[#fef6e0] text-[#9a6700] dark:bg-amber-950/60"],
    ["Public sheets", published.length, Globe, "bg-[#e6f7f0] text-[#157347] dark:bg-emerald-950/60"],
    ...(own ? [["Study streak", `${streak} ${streak === 1 ? "day" : "days"}`, Flame, "bg-rose-500/10 text-rose-600"] as const] : []),
  ] as const;
  const tabs = own
    ? ([["overview", "Overview", Award], ["public", `Published (${published.length})`, Globe], ["starred", `Starred (${starred.length})`, Star], ["preferences", "Preferences", Settings]] as const)
    : ([["public", `Published (${published.length})`, Globe]] as const);
  const grid = (list: Sheet[], empty: string) => list.length === 0
    ? <p className="rounded-2xl border border-dashed py-12 text-center text-sm text-[var(--muted)]">{empty}</p>
    : <div className="grid gap-4 sm:grid-cols-2">{list.map((i) => <ItemCard key={i.id} item={{ ...i, visibility: i.visibility }} />)}</div>;
  const field = "w-full border px-3 py-1.5 text-sm";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="relative overflow-hidden rounded-3xl border bg-[var(--card)] shadow-[0_8px_30px_rgba(26,26,46,0.04)]">
        <div className="relative h-28 bg-gradient-to-r from-[#ece8fb] via-[#f6f4ef] to-[#e6f7f0] sm:h-36 dark:from-[#211d3a] dark:via-[#1a1a24] dark:to-[#132922]">
          <div className="absolute right-4 top-4 flex gap-2">
            <button onClick={share} className={`${pill} border bg-[var(--card)]`}>{copied ? <CheckCheck size={14} /> : <Copy size={14} />}{copied ? "Copied link" : "Share profile"}</button>
            {own && (draft ? (
              <>
                <button onClick={() => setDraft(null)} className={`${pill} border bg-[var(--card)]`}><X size={14} />Cancel</button>
                <button onClick={() => save(draft)} className={`${pill} bg-[#5243c2] text-white`}><Check size={14} />Save</button>
              </>
            ) : (
              <button onClick={() => setDraft(profile)} className={`${pill} bg-[#5243c2] text-white`}><Edit3 size={14} />Edit profile</button>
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
      {error && <p className="mt-3 text-red-600">{error}</p>}

      <div className="mt-5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {stats.map(([label, value, Icon, accent]) => (
          <article key={label} className={`${card} flex items-center gap-3.5 p-4`}>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${accent}`}><Icon size={20} /></span>
            <span><b className="block text-xl">{value}</b><span className="text-xs text-[var(--muted)]">{label}</span></span>
          </article>
        ))}
      </div>

      <div className="mt-8 flex gap-1.5 overflow-x-auto border-b pb-2">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === id ? "bg-[#5243c2] text-white" : "text-[var(--muted)]"}`}><Icon size={16} />{label}</button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "overview" && (
          <div className="space-y-6">
            <div className={`${card} p-5 sm:p-6`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg">Study Activity</h2>
                  <p className="text-xs text-[var(--muted)]">Notes, links, and files added over the last 14 weeks</p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">Less{HEAT.map((c) => <span key={c} className={`h-3 w-3 rounded-[3px] ${c}`} />)}More</div>
              </div>
              <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: 98 }, (_, i) => {
                  const day = dayKey(97 - i);
                  const n = counts.get(day) ?? 0;
                  return <div key={day} title={`${day}: ${n} added`} className={`h-4 w-4 rounded-[4px] transition hover:scale-110 sm:h-5 sm:w-5 ${HEAT[Math.min(n, 4)]}`} />;
                })}
              </div>
            </div>
            <div className={`${card} p-5 sm:p-6`}>
              <h2 className="mb-1 font-serif text-lg">Study Sheets</h2>
              <p className="mb-4 text-xs text-[var(--muted)]">Toggle visibility anytime — everything starts private by default.</p>
              {items.length === 0 && <p className="text-sm text-[var(--muted)]">Nothing here yet.</p>}
              <div className="divide-y">
                {items.map((i) => (
                  <div key={i.id} className="group flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium group-hover:text-[#5243c2]">{i.title}</span>
                        {i.tags[0] && <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] text-[var(--muted)]">{i.tags[0]}</span>}
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted)]"><span className="inline-flex items-center gap-1"><Folder size={12} />{i.folder}</span>• Added {new Date(i.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fef6e0] px-2.5 py-1 text-xs font-medium text-[#9a6700]"><Star size={12} className="fill-current" />{i.star_count}</span>
                      <button onClick={() => toggle(i)} className={`${pill} border ${i.visibility === "public" ? "border-[#bce8d4] bg-[#e6f7f0] text-[#157347]" : "text-[var(--muted)]"}`}>{i.visibility === "public" ? <><Globe size={12} />Public</> : <><Lock size={12} />Private</>}</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === "public" && grid(published, "No public notes yet.")}
        {tab === "starred" && grid(starred, "You have not starred anything yet. Try Explore.")}
        {tab === "preferences" && (
          <div className={`${card} divide-y`}>
            {([
              ["Confirm before publishing", "Ask before making a note or file public from this page.", Shield, confirmPublish, () => { setPref("confirmPublish", !confirmPublish); setConfirm(!confirmPublish); }],
              ["Weekly study digest email", "Coming soon.", Bell, false, undefined],
              ["Compact cards", "Fit more study materials on screen during exam revision.", Moon, compact, () => { setPref("compact", !compact); setCompact(!compact); }],
            ] as const).map(([title, desc, Icon, on, flip]) => (
              <div key={title} className="flex items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="rounded-xl bg-[var(--bg)] p-2 text-[#5243c2]"><Icon size={16} /></span>
                  <div><p className="text-sm font-medium">{title}</p><p className="mt-0.5 text-xs text-[var(--muted)]">{desc}</p></div>
                </div>
                <button onClick={flip} disabled={!flip} aria-label={title} aria-pressed={on} className={`h-6 w-11 shrink-0 rounded-full p-0.5 disabled:opacity-40 ${on ? "bg-[#5243c2]" : "bg-slate-400/50"}`}>
                  <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {!own && <a href="/search" className="mt-6 inline-flex items-center gap-1 text-sm text-[#5243c2]">Explore more materials <ExternalLink size={12} /></a>}
    </div>
  );
}
