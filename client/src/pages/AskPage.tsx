import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";

type Reply = { answer: string; sources: { id: string; title: string; folderId: string }[] };

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setReply(undefined);
    try {
      setReply(await api("/ask", { method: "POST", body: JSON.stringify({ question }) }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-serif text-3xl">Ask my notes</h1>
      <p className="mb-4 text-sm text-[var(--muted)]">Answers come from your notes. PDF contents are not read yet.</p>
      <form onSubmit={ask} className="flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} required minLength={3} maxLength={300} placeholder="What is normalisation?" className="flex-1 !rounded-full border px-4 py-2" />
        <button disabled={busy} className="rounded-full bg-[#5243c2] px-5 text-white disabled:opacity-50">{busy ? "Thinking…" : "Ask"}</button>
      </form>
      {error && <p className="mt-4 text-red-600">{error}</p>}
      {reply && (
        <div className="mt-6 rounded-3xl border bg-[var(--card)] p-5">
          <p className="whitespace-pre-wrap">{reply.answer}</p>
          <ol className="mt-4 text-sm text-[#5243c2]">
            {reply.sources.map((s, n) => <li key={s.id}>[{n + 1}] <Link to={`/folders/${s.folderId}`}>{s.title}</Link></li>)}
          </ol>
        </div>
      )}
    </div>
  );
}
