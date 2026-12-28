import { useState, type FormEvent } from "react";
import { MessageSquare, X } from "lucide-react";
import { api } from "../lib/api";

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    setBusy(true);
    setError("");
    try {
      setSent((await api("/feedback", { method: "POST", body })).message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-3 md:bottom-5 md:right-5">
      {open && (
        <form onSubmit={submit} className="w-[min(20rem,calc(100vw-2rem))] space-y-3 rounded-2xl border bg-[var(--card)] p-4 shadow-2xl">
          <h2 className="text-lg font-semibold">Send feedback</h2>
          {sent ? <p className="text-sm">{sent}</p> : (
            <>
              <textarea name="message" required minLength={5} maxLength={1000} rows={4} placeholder="What should we improve?" className="w-full text-sm" />
              <input name="email" type="email" placeholder="Your email (optional)" className="w-full text-sm" />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="rounded-full bg-[#5243c2] px-4 py-2 text-sm text-white transition active:scale-95 disabled:opacity-50">Send</button>
            </>
          )}
        </form>
      )}
      <button
        onClick={() => { setOpen(!open); setSent(""); }}
        aria-expanded={open}
        aria-label="Send feedback"
        className="inline-flex items-center gap-2 rounded-full bg-[#5243c2] p-3.5 text-sm text-white shadow-lg transition hover:bg-[#4336a3] active:scale-95 sm:px-4 sm:py-3"
      >
        {open ? <X size={18} /> : <MessageSquare size={18} />}
        <span className="hidden sm:inline">Feedback</span>
      </button>
    </div>
  );
}
