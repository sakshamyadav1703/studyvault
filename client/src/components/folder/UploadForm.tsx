import { useState, type FormEvent } from "react";
import { UploadCloud } from "lucide-react";
import { api } from "../../lib/api";
import { saveExtra } from "./saveExtra";
import { card, input, primary, Toggle, type Run, type Vis } from "./shared";

export default function UploadForm({ folderId: id, visibility: fileVis, onVisibility: setFileVis, busy, run, onError: setError }: { folderId: string; visibility: Vis; onVisibility: (v: Vis) => void; busy: boolean; run: Run; onError: (m: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);

  function pick(f?: File) {
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) return setError("File exceeds the 10 MB limit.");
    setError("");
    setFile(f);
  }

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setError("Choose a PDF or image file first.");
    const form = e.currentTarget;
    const body = new FormData();
    const title = String(new FormData(form).get("title")).trim() || file.name.replace(/\.[^.]+$/, "");
    body.append("title", title.slice(0, 150));
    body.append("folderId", id);
    body.append("visibility", fileVis);
    body.append("file", file);
    if (await run(async () => saveExtra(await api("/files", { method: "POST", body }), form))) { setFile(null); form.reset(); }
  }

  return (
          <form onSubmit={upload} onReset={() => setFile(null)} className={`${card} space-y-4`}>
            <div>
              <h2 className="font-serif text-lg">Upload PDF or Image</h2>
              <p className="text-xs text-[var(--muted)]">Drag and drop a study file (max 10 MB)</p>
            </div>
            <input name="title" maxLength={150} placeholder="File title (optional)" className={input} />
            <input name="description" maxLength={500} placeholder="Description (optional)" className={input} />
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
              className={`block cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center ${drag ? "border-[#5243c2] bg-[#edeafc]/60" : ""}`}>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              <UploadCloud size={28} className="mx-auto mb-2 text-[#5243c2]" />
              <span className="block break-all text-sm font-medium">{file ? file.name : "Drop file here or click to browse"}</span>
              <span className="text-xs text-[var(--muted)]">Supports PDF, PNG, JPG</span>
            </label>
            <div className="flex items-center justify-between gap-3">
              <Toggle options={["private", "public"] as const} value={fileVis} onPick={setFileVis} />
              <button disabled={busy} className={primary}><UploadCloud size={16} />Upload</button>
            </div>
          </form>
  );
}
