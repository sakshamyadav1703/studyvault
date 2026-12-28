export type Item = {
  id: string; type: "note" | "link" | "file"; title: string;
  description?: string | null; content?: string | null; link_url?: string | null;
  visibility?: "private" | "public"; star_count?: number; owner_name?: string; tags?: string[];
};
// Pinned and recent are saved in this browser only
const owner = () => (localStorage.getItem("token") ?? "").slice(-24);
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
