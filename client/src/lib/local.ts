export type Item = { folder_id?: string | null;
  id: string; type: "note" | "link" | "file"; title: string;
  description?: string | null; content?: string | null; link_url?: string | null;
  visibility?: "private" | "public"; star_count?: number; owner_name?: string; mine?: boolean; tags?: string[];
};
// Pinned and recent are saved in this browser only
// Key by userId so pinned items persist across logins
const owner = () => {
  try {
    const part = (localStorage.getItem("token") ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(part)).userId);
  } catch { return "guest"; }
};
export const read = (key: string): Item[] => {
  try { return JSON.parse(localStorage.getItem(`${key}:${owner()}`) ?? "[]"); } catch { return []; }
};
const write = (key: string, v: Item[]) => localStorage.setItem(`${key}:${owner()}`, JSON.stringify(v));
export const isPinned = (id: string) => read("pinned").some((i) => i.id === id);
export function togglePin(item: Item) {
  const had = isPinned(item.id);
  const rest = read("pinned").filter((i) => i.id !== item.id);
  write("pinned", had ? rest : [item, ...rest]);
  return !had;
}
export const addRecent = (item: Item) => write("recent", [item, ...read("recent").filter((i) => i.id !== item.id)].slice(0, 6));
export function forget(id: string) {
  for (const key of ["pinned", "recent"]) write(key, read(key).filter((i) => i.id !== id));
}

export const readSearches = (): string[] => {
  try { return JSON.parse(localStorage.getItem(`searches:${owner()}`) ?? "[]"); } catch { return []; }
};
export function addSearch(q: string) {
  const term = q.trim();
  if (term.length < 2) return;
  const rest = readSearches().filter((s) => s.toLowerCase() !== term.toLowerCase());
  localStorage.setItem(`searches:${owner()}`, JSON.stringify([term, ...rest].slice(0, 6)));
}
export const clearSearches = () => localStorage.removeItem(`searches:${owner()}`);

export const getPref = (key: string, fallback: boolean) => (localStorage.getItem(`pref:${key}`) ?? String(fallback)) === "true";
export function setPref(key: string, on: boolean) {
  localStorage.setItem(`pref:${key}`, String(on));
  if (key === "compact") document.documentElement.classList.toggle("compact", on);
}
