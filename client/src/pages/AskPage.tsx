import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import AiNotice from "../components/AiNotice";

type Reply = { answer: string; sources: { id: string; title: string; folderId: string | null }[] };

const SUGGESTIONS = [
  "Summarize my latest notes",
  "Key definitions to review",
  "What is normalization?",
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitQuestion(q: string) {
    if (q.trim().length < 3) return;
    setQuestion(q);
    setBusy(true);
    setError("");
    setReply(undefined);
    try {
      setReply(await api("/ask", { method: "POST", body: JSON.stringify({ question: q.trim() }) }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function ask(e: FormEvent) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:py-10">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl">
          <Sparkles size={24} className="text-[#5243c2]" /> Ask my notes
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Answers come from your notes and PDFs, with citations. Scanned PDFs can’t be read.</p>
        <div className="mt-2"><AiNotice /></div>
      </div>

      <form onSubmit={ask} className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          required
          minLength={3}
          maxLength={300}
          placeholder="Ask anything about your notes…"
          className="min-w-0 flex-1 !rounded-full border bg-[var(--card)] px-4 py-3 text-sm"
        />
        <button
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#5243c2] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#4336a3] active:scale-95 disabled:opacity-50"
        >
          {busy ? "Thinking…" : "Ask"}
        </button>
      </form>

      {!reply && !busy && (
        <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => submitQuestion(s)}
              className="shrink-0 rounded-full border bg-[var(--card)] px-3.5 py-1.5 text-xs font-medium text-[var(--muted)] transition hover:border-[#5243c2]/40 hover:text-[#5243c2] active:scale-95"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">{error}</p>}

      {busy && (
        <div className="space-y-2.5 rounded-3xl border bg-[var(--card)] p-5">
          <p className="text-xs font-medium text-[#5243c2] dark:text-[#a89fff]">Searching your notes…</p>
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-full animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
      )}

      {reply && (
        <div className="space-y-4 rounded-3xl border bg-[var(--card)] p-5 shadow-sm">
          <p className="whitespace-pre-wrap text-sm leading-relaxed sm:text-[15px]">{reply.answer}</p>
          {reply.sources.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Sources</p>
              <ol className="grid gap-2 sm:grid-cols-2">
                {reply.sources.map((s, n) => (
                  <li key={s.id}>
                    <Link
                      to={s.folderId ? `/folders/${s.folderId}` : "/library"}
                      className="flex items-center justify-between gap-2 rounded-xl border bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[#5243c2] transition hover:border-[#5243c2]/40 active:scale-[0.98] dark:text-[#a89fff]"
                    >
                      <span className="truncate">[{n + 1}] {s.title}</span>
                      <ArrowRight size={12} className="shrink-0" />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
