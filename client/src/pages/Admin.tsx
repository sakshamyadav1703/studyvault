import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import AdminNewFolder from "../components/AdminNewFolder";
import { ArrowLeft, Plus, RefreshCw, Search, Shield, X } from "lucide-react";
import { api } from "../lib/api";

const PAGE_SIZE = 50;

type Data = {
  page?: number;
  limit?: number;
  totals: Record<"users" | "activeToday" | "activeWeek" | "newWeek" | "items" | "publicItems", number>;
  users: { id: string; name: string; email: string; verified: boolean; created_at: string; last_seen_at: string | null; folders: number; items: number }[];
  activity: { created_at: string; who: string; action: string }[];
  items: { id: string; title: string; type: string; created_at: string; owner: string }[];
  feedback: { id: number; message: string; email: string; created_at: string }[];
  folders?: { id: string; name: string; visibility: string }[];
  logs?: { id: number; admin_name: string; action: string; target: string; created_at: string }[];
};

type RenameTarget = { path: string; key: "name" | "title"; value: string; label: string };
type DeleteTarget = { path: string; what: string };

const when = (d: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never";

const labels = {
  users: "Total users",
  activeToday: "Active in 24 hours",
  activeWeek: "Active in 7 days",
  newWeek: "New this week",
  items: "Total items",
  publicItems: "Public items",
};

const box = "rounded-2xl border bg-[var(--card)] p-4";
const pillBtn = "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition";
const inputCls = "w-full rounded-xl border bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[#5243c2]";

export default function Admin() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"users" | "content" | "activity" | "feedback" | "logs">("users");
  const [page, setPage] = useState(1);

  // filters
  const [userQuery, setUserQuery] = useState("");
  const [itemQuery, setItemQuery] = useState("");
  const [itemType, setItemType] = useState<"all" | "note" | "link" | "file">("all");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityType, setActivityType] = useState<"all" | "signup" | "item" | "star">("all");

  // inline modals
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [addingItem, setAddingItem] = useState(false);

  // add-item form
  const [newType, setNewType] = useState<"note" | "link" | "file">("note");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newFolderId, setNewFolderId] = useState("");
  const [newFiles, setNewFiles] = useState<File[]>([]);

  async function load(targetPage = page) {
    setLoading(true);
    setError("");
    try {
      const res = await api(`/admin?page=${targetPage}&limit=${PAGE_SIZE}`);
      setData(res);
      setPage(targetPage);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api(`/admin?page=1&limit=${PAGE_SIZE}`)
      .then((res) => { if (active) setData(res); })
      .catch((e) => { if (active) setError((e as Error).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function change(path: string, method: "PATCH" | "DELETE", body?: object) {
    setBusy(true);
    setError("");
    try {
      await api(`/admin/${path}`, { method, body: body && JSON.stringify(body) });
      await load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    if (!renameTarget) return;
    const next = renameTarget.value.trim();
    if (!next) return;
    const ok = await change(renameTarget.path, "PATCH", { [renameTarget.key]: next });
    if (ok) setRenameTarget(null);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const ok = await change(deleteTarget.path, "DELETE");
    if (ok) setDeleteTarget(null);
  }

  function resetAddForm() {
    setNewType("note");
    setNewTitle("");
    setNewDesc("");
    setNewContent("");
    setNewLinkUrl("");
    setNewFolderId("");
    setNewFiles([]);
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const payload =
      newType === "note"
        ? {
            type: "note",
            title: newTitle.trim(),
            description: newDesc.trim() || undefined,
            content: newContent,
            folderId: newFolderId || undefined,
          }
        : {
            type: "link",
            title: newTitle.trim(),
            description: newDesc.trim() || undefined,
            linkUrl: newLinkUrl.trim(),
            folderId: newFolderId || undefined,
          };
    try {
      if (newType === "file") {
        // one at a time, so one bad file does not stop the others
        const failed: File[] = [];
        let reason = "";
        for (const file of newFiles) {
          const form = new FormData();
          form.append("title", newFiles.length === 1 ? newTitle.trim() : "");
          if (newDesc.trim()) form.append("description", newDesc.trim());
          if (newFolderId) form.append("folderId", newFolderId);
          form.append("file", file);
          try { await api("/admin/files", { method: "POST", body: form }); }
          catch (err) { failed.push(file); reason = (err as Error).message; }
        }
        if (failed.length) {
          setNewFiles(failed); // saving again retries only these
          await load();
          setError(`Not uploaded: ${failed.map((f) => f.name).join(", ")} (${reason})`);
          return;
        }
      } else {
        await api("/admin/items", { method: "POST", body: JSON.stringify(payload) });
      }
      setAddingItem(false);
      resetAddForm();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return <p className="mx-auto max-w-5xl px-4 py-12 text-sm text-[var(--muted)]">Loading admin panel…</p>;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className={`${box} space-y-4 p-8`}>
          <Shield className="mx-auto h-8 w-8 text-[var(--muted)]" />
          <h1 className="font-serif text-2xl">{error || "Page not found"}</h1>
          <p className="text-sm text-[var(--muted)]">This page is only available to the verified site admin.</p>
          <Link to="/profile" className={`${pillBtn} bg-[#5243c2] text-white`}>
            <ArrowLeft size={14} /> Back to profile
          </Link>
        </div>
      </div>
    );
  }

  const users = data.users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(userQuery.toLowerCase()));
  const items = data.items.filter((i) => {
    const matchesQuery = `${i.title} ${i.owner} ${i.type}`.toLowerCase().includes(itemQuery.toLowerCase());
    const matchesType = itemType === "all" || i.type === itemType;
    return matchesQuery && matchesType;
  });
  const activity = data.activity.filter((a) => {
    const matchesQuery = `${a.who} ${a.action}`.toLowerCase().includes(activityQuery.toLowerCase());
    const matchesType =
      activityType === "all" ||
      (activityType === "signup" && a.action === "signed up") ||
      (activityType === "item" && a.action.startsWith("added ")) ||
      (activityType === "star" && a.action.startsWith("starred "));
    return matchesQuery && matchesType;
  });
  const folders = data.folders ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-3xl">
            <Shield size={24} className="text-[#5243c2]" /> Admin
          </h1>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Users, public content, activity, and feedback. Private item titles stay hidden.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => load(page)} disabled={loading} className={`${pillBtn} border bg-[var(--card)]`}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <Link to="/profile" className={`${pillBtn} border bg-[var(--card)]`}>
            <ArrowLeft size={14} /> Profile
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error"><X size={14} /></button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <div key={k} className={box}>
            <b className="block text-2xl">{data.totals[k]}</b>
            <span className="text-xs text-[var(--muted)]">{labels[k]}</span>
          </div>
        ))}
      </div>

      <AdminNewFolder />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full flex-nowrap gap-2 overflow-x-auto pb-1">
          {(["users", "content", "activity", "feedback", "logs"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-sm capitalize transition ${tab === t ? "bg-[#5243c2] text-white" : "border bg-[var(--card)]"}`}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "content" && (
          <button
            onClick={() => {
              resetAddForm();
              setAddingItem(true);
            }}
            className={`${pillBtn} bg-[#5243c2] text-white`}
          >
            <Plus size={14} /> Add public item
          </button>
        )}
      </div>

      {tab === "users" && (
        <div className="space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search name or email"
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className={`${box} overflow-x-auto`}>
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead>
                <tr className="text-xs uppercase text-[var(--muted)]">
                  {["Name", "Email", "Joined", "Last seen", "Folders", "Items", "Actions"].map((h) => (
                    <th key={h} className="p-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!users.length && (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-[var(--muted)]">No matching users.</td>
                  </tr>
                )}
                {users.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="p-2 font-medium">{u.name}</td>
                    <td className="p-2">
                      {u.email}
                      {!u.verified && <span className="ml-1 text-xs text-amber-600">(unverified)</span>}
                    </td>
                    <td className="p-2">{when(u.created_at)}</td>
                    <td className="p-2">{when(u.last_seen_at)}</td>
                    <td className="p-2">{u.folders}</td>
                    <td className="p-2">{u.items}</td>
                    <td className="space-x-3 p-2">
                      <button
                        onClick={() => setRenameTarget({ path: `users/${u.id}`, key: "name", value: u.name, label: `Rename ${u.email}` })}
                        className="text-[#5243c2] hover:underline"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => setDeleteTarget({ path: `users/${u.id}`, what: `${u.email} and all their content` })}
                        className="text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "content" && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
                placeholder="Search title or owner"
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              aria-label="Filter item type"
              value={itemType}
              onChange={(e) => setItemType(e.target.value as typeof itemType)}
              className="rounded-xl border bg-[var(--card)] px-3.5 py-2 text-sm"
            >
              <option value="all">All types</option>
              <option value="note">Notes</option>
              <option value="link">Links</option>
              <option value="file">Files</option>
            </select>
          </div>
          <ul className={`${box} divide-y text-sm`}>
            {!items.length && <li className="py-4 text-center text-[var(--muted)]">No matching public items.</li>}
            {items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0 break-words">
                  <b>{i.title}</b>
                  <span className="block text-xs text-[var(--muted)]">{i.type} • {i.owner} • {when(i.created_at)}</span>
                </span>
                <span className="space-x-3 whitespace-nowrap">
                  <button
                    onClick={() => setRenameTarget({ path: `items/${i.id}`, key: "title", value: i.title, label: "Rename public item" })}
                    className="text-[#5243c2] hover:underline"
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => change(`items/${i.id}`, "PATCH", { visibility: "private" })}
                    disabled={busy}
                    className="hover:underline"
                  >
                    Make private
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ path: `items/${i.id}`, what: `"${i.title}"` })}
                    className="text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "activity" && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder="Search user or action"
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              aria-label="Filter activity type"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as typeof activityType)}
              className="rounded-xl border bg-[var(--card)] px-3.5 py-2 text-sm"
            >
              <option value="all">All activity</option>
              <option value="signup">Sign ups</option>
              <option value="item">Items added</option>
              <option value="star">Stars</option>
            </select>
          </div>
          <ul className={`${box} divide-y text-sm`}>
            {!activity.length && <li className="py-4 text-center text-[var(--muted)]">No matching activity.</li>}
            {activity.map((a, i) => (
              <li key={i} className="py-2.5">
                <b>{a.who}</b> {a.action}
                <span className="block text-xs text-[var(--muted)]">{when(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "feedback" && (
        <div className="space-y-3">
          {!data.feedback.length && <p className={`${box} text-center text-sm text-[var(--muted)]`}>No feedback yet.</p>}
          {data.feedback.map((f) => (
            <article key={f.id} className={box}>
              <p className="whitespace-pre-wrap break-words text-sm">{f.message}</p>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                <span>{f.email || "Anonymous"} • {when(f.created_at)}</span>
                <button
                  onClick={() => setDeleteTarget({ path: `feedback/${f.id}`, what: "this feedback" })}
                  className="text-sm text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "logs" && (
        <ul className={`${box} divide-y text-sm`}>
          {!(data.logs?.length) && <li className="py-4 text-center text-[var(--muted)]">No admin actions logged yet.</li>}
          {data.logs?.map((l) => (
            <li key={l.id} className="py-2.5">
              <b>{l.admin_name}</b> {l.action}{l.target ? `: ${l.target}` : ""}
              <span className="block text-xs text-[var(--muted)]">{when(l.created_at)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between pt-2 text-sm">
        <span className="text-xs text-[var(--muted)]">Page {page}</span>
        <div className="flex gap-2">
          <button
            onClick={() => load(page - 1)}
            disabled={loading || page <= 1}
            className={`${pillBtn} border bg-[var(--card)] disabled:opacity-40`}
          >
            Previous
          </button>
          <button
            onClick={() => load(page + 1)}
            disabled={loading || (tab === "users" ? data.users.length : tab === "content" ? data.items.length : tab === "activity" ? data.activity.length : tab === "feedback" ? data.feedback.length : (data.logs?.length ?? 0)) < PAGE_SIZE}
            className={`${pillBtn} border bg-[var(--card)] disabled:opacity-40`}
          >
            Next
          </button>
        </div>
      </div>

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
          <form onSubmit={handleRenameSubmit} className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border bg-[var(--card)] p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl">{renameTarget.label}</h2>
              <button type="button" onClick={() => setRenameTarget(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <input
              autoFocus
              value={renameTarget.value}
              maxLength={renameTarget.key === "name" ? 60 : 150}
              onChange={(e) => setRenameTarget({ ...renameTarget, value: e.target.value })}
              className={inputCls}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className={`${pillBtn} border`}>Cancel</button>
              <button type="submit" disabled={busy || !renameTarget.value.trim()} className={`${pillBtn} bg-[#5243c2] text-white disabled:opacity-60`}>
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border bg-[var(--card)] p-6 shadow-xl">
            <h2 className="font-serif text-xl">Confirm delete</h2>
            <p className="text-sm text-[var(--muted)]">
              Delete <b className="text-[var(--fg)]">{deleteTarget.what}</b>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className={`${pillBtn} border`}>Cancel</button>
              <button type="button" disabled={busy} onClick={handleDeleteConfirm} className={`${pillBtn} bg-rose-600 text-white disabled:opacity-60`}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Public Item Modal */}
      {addingItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
          <form onSubmit={handleAddItem} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border bg-[var(--card)] p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl">Add public item</h2>
              <button type="button" onClick={() => setAddingItem(false)} aria-label="Close"><X size={16} /></button>
            </div>

            <div className="flex gap-2">
              {(["note", "link", "file"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewType(t)}
                  className={`rounded-full px-4 py-1.5 text-sm capitalize ${newType === t ? "bg-[#5243c2] text-white" : "border"}`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Title</label>
                <input required={newType !== "file"} disabled={newType === "file" && newFiles.length > 1} maxLength={150} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className={inputCls} placeholder="e.g., DBMS Cheat Sheet" />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Description (optional)</label>
                <input maxLength={500} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className={inputCls} placeholder="Short summary" />
              </div>

              {newType === "file" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Files (any type, up to 10, max 10 MB each)</label>
                  <input required={!newFiles.length} type="file" multiple onChange={(e) => setNewFiles(Array.from(e.target.files ?? []).slice(0, 10))} className={inputCls} />
                  {newFiles.length > 0 && <p className="mt-1 break-all text-xs text-[var(--muted)]">Selected: {newFiles.map((f) => f.name).join(", ")}</p>}
                  {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                </div>
              ) : newType === "note" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Content</label>
                  <textarea required rows={5} maxLength={20000} value={newContent} onChange={(e) => setNewContent(e.target.value)} className={inputCls} placeholder="Write the note content…" />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Link URL</label>
                  <input required type="url" value={newLinkUrl} onChange={(e) => setNewLinkUrl(e.target.value)} className={inputCls} placeholder="https://example.com" />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Folder</label>
                <select value={newFolderId} onChange={(e) => setNewFolderId(e.target.value)} className={inputCls}>
                  <option value="">Community (auto-create if missing)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name} ({f.visibility})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddingItem(false)} className={`${pillBtn} border`}>Cancel</button>
              <button type="submit" disabled={busy} className={`${pillBtn} bg-[#5243c2] text-white disabled:opacity-60`}>
                {busy ? "Adding…" : "Add item"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
