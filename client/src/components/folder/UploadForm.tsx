import { useState, type FormEvent } from "react";
import { UploadCloud } from "lucide-react";
import { api } from "../../lib/api";
import { saveExtra } from "./saveExtra";
import { card, input, primary, Toggle, type Run, type Vis } from "./shared";

export default function UploadForm({ folderId: id, visibility: fileVis, onVisibility: setFileVis, busy, run, onError: setError }: { folderId: string; visibility: Vis; onVisibility: (v: Vis) => void; busy: boolean; run: Run; onError: (m: string) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);

  function pick(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    const ok = picked.filter((f) => f.size <= 10 * 1024 * 1024);
    const next = [...files, ...ok].slice(0, 10);
    setError(ok.length < picked.length ? "Files over 10 MB were skipped." : files.length + ok.length > 10 ? "Only 10 files at a time." : "");
    setFiles(next);
  }

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!files.length) return setError("Choose PDF or image files first.");
    const form = e.currentTarget;
    const typed = String(new FormData(form).get("title")).trim();
    const failed: File[] = [];
    let reason = "";
    // one at a time, so one bad file does not stop the others
    await run(async () => {
      for (const file of files) {
        const body = new FormData();
        const title = (files.length === 1 && typed) || file.name.replace(/\.[^.]+$/, "").replace(/[_\s]+/g, " ").trim() || "Untitled";
        body.append("title", title.slice(0, 150));
        body.append("folderId", id);
        body.append("visibility", fileVis);
        body.append("file", file);
        try { await saveExtra(await api("/files", { method: "POST", body }), form); }
        catch (err) { failed.push(file); reason = (err as Error).message; }
      }
    });
    if (failed.length) {
      setFiles(failed);
      setError(`Not uploaded: ${failed.map((f) => f.name).join(", ")} (${reason})`);
    } else { setFiles([]); form.reset(); }
  }

  return (
          <form onSubmit={upload} onReset={() => setFiles([])} className={`${card} space-y-4`}>
            <div>
              <h2 className="font-serif text-lg">Upload PDFs or Images</h2>
              <p className="text-xs text-[var(--muted)]">Up to 10 files, 10 MB each</p>
            </div>
            <input name="title" maxLength={150} placeholder="Title (blank = file name)" className={input} />
            <input name="description" maxLength={500} placeholder="Description (optional)" className={input} />
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
              className={`block cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center ${drag ? "border-[#5243c2] bg-[#edeafc]/60" : ""}`}>
              <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
              <UploadCloud size={28} className="mx-auto mb-2 text-[#5243c2]" />
              <span className="block break-all text-sm font-medium">{files.length ? files.map((f) => f.name).join(", ") : "Drop files here or click to browse"}</span>
              <span className="text-xs text-[var(--muted)]">Supports PDF, PNG, JPG</span>
            </label>
            <div className="flex items-center justify-between gap-3">
              <Toggle options={["private", "public"] as const} value={fileVis} onPick={setFileVis} />
              <button disabled={busy} className={primary}><UploadCloud size={16} />Upload</button>
            </div>
          </form>
  );
}
