import { api } from "../../lib/api";

export async function saveExtra(res: { item: { id: string } }, form: HTMLFormElement) {
  const data = new FormData(form);
  const description = String(data.get("description") ?? "").trim();
  const tags = String(data.get("tags") ?? "").split(",").map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 8);
  const fail = (e: Error) => window.alert(`Saved, but description or tags failed: ${e.message}`);
  if (description) await api(`/items/${res.item.id}`, { method: "PATCH", body: JSON.stringify({ description }) }).catch(fail);
  if (tags.length) await api(`/items/${res.item.id}/tags`, { method: "PUT", body: JSON.stringify({ tags }) }).catch(fail);
}
