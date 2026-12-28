export type Sheet = { id: string; title: string; type: "note" | "link" | "file"; visibility: "public" | "private"; star_count: number; created_at: string; folder: string | null; tags: string[]; content: string | null; link_url: string | null; description: string | null };
export const HEAT = ["bg-stone-200/70 dark:bg-slate-800", "bg-[#d8d3f8] dark:bg-[#2f2863]", "bg-[#b0a6f0] dark:bg-[#413594]", "bg-[#7c6ee0] dark:bg-[#5243c2]", "bg-[#5243c2] dark:bg-[#8275e6]"];
export const dayKey = (back: number) => new Date(Date.now() - back * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const card = "rounded-2xl bg-[var(--card)] border";
export const pill = "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium";
export type Info = { name: string; handle: string; headline: string; bio: string; topics: string[] };
