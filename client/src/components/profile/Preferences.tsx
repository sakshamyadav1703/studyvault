import { useState } from "react";
import { Moon, Shield } from "lucide-react";
import { getPref, setPref } from "../../lib/local";
import { api } from "../../lib/api";

export default function Preferences({ confirmPublish, setConfirm }: { confirmPublish: boolean; setConfirm: (v: boolean) => void }) {
  const [compact, setCompact] = useState(() => getPref("compact", false));

  async function deleteAccount() {
    const email = window.prompt("This permanently deletes your account, notes and files. Type your email to confirm.");
    if (!email) return;
    try {
      await api("/profile", { method: "DELETE", body: JSON.stringify({ email }) });
      localStorage.removeItem("token");
      window.location.assign("/");
    } catch (e) {
      window.alert((e as Error).message);
    }
  }

  return (
          <div className="divide-y rounded-2xl border bg-[var(--card)]">
            {([
              ["Confirm before publishing", "Ask before making a note or file public from this page.", Shield, confirmPublish, () => { setPref("confirmPublish", !confirmPublish); setConfirm(!confirmPublish); }],
              ["Compact cards", "Fit more study materials on screen during exam revision.", Moon, compact, () => { setPref("compact", !compact); setCompact(!compact); }],
            ] as const).map(([title, desc, Icon, on, flip]) => (
              <div key={title} className="flex items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span className="rounded-xl bg-[var(--bg)] p-2 text-[#5243c2]"><Icon size={16} /></span>
                  <div><p className="text-sm font-medium">{title}</p><p className="mt-0.5 text-xs text-[var(--muted)]">{desc}</p></div>
                </div>
                <button onClick={flip} disabled={!flip} aria-label={title} aria-pressed={on} className={`h-6 w-11 shrink-0 rounded-full p-0.5 disabled:opacity-40 ${on ? "bg-[#5243c2]" : "bg-slate-400/50"}`}>
                  <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
                </button>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 p-5">
              <div><p className="text-sm font-medium">Delete account</p><p className="mt-0.5 text-xs text-[var(--muted)]">Removes everything you uploaded. This cannot be undone.</p></div>
              <button onClick={deleteAccount} className="shrink-0 rounded-full border border-red-600 px-4 py-2 text-sm text-red-600">Delete</button>
            </div>
          </div>
  );
}
