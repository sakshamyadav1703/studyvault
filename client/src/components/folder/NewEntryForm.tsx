import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { api } from "../../lib/api";
import { saveExtra } from "./saveExtra";
import { card, input, primary, Toggle, type Run, type Vis } from "./shared";

export default function NewEntryForm({ folderId: id, visibility: noteVis, onVisibility: setNoteVis, busy, run }: { folderId: string; visibility: Vis; onVisibility: (v: Vis) => void; busy: boolean; run: Run }) {
  const [mode, setMode] = useState<"note" | "link">("note");

  async function addEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const value = String(data.get("value"));
    const body = { folderId: id, type: mode, title: data.get("title"), visibility: noteVis, ...(mode === "note" ? { content: value } : { linkUrl: value }) };
    if (await run(async () => saveExtra(await api("/items", { method: "POST", body: JSON.stringify(body) }), form))) form.reset();
  }

  return (
          <form onSubmit={addEntry} className={`${card} space-y-4`}>
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg">Add Note or Link</h2>
              <Toggle options={["note", "link"] as const} value={mode} onPick={setMode} />
            </div>
            <input name="title" required maxLength={150} placeholder={mode === "note" ? "Note title" : "Resource title"} className={input} />
            <input name="description" maxLength={500} placeholder="Description (optional)" className={input} />
            <input name="tags" maxLength={200} placeholder="Tags: exam-prep, dbms" className={input} />
            {mode === "note"
              ? <textarea key="note" name="value" rows={4} maxLength={20000} placeholder="Write your study note…" className={input} />
              : <input key="link" name="value" type="url" required placeholder="https://…" className={input} />}
            <div className="flex items-center justify-between gap-3">
              <Toggle options={["private", "public"] as const} value={noteVis} onPick={setNoteVis} />
              <button disabled={busy} className={primary}><Plus size={16} />Save {mode}</button>
            </div>
          </form>
  );
}
