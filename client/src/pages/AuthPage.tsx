import GoogleButton from "../components/GoogleButton";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AiNotice from "../components/AiNotice";

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { user, authenticate } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  if (user) return <Navigate to="/home" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // Prevent default form reload
    setError("");
    setBusy(true);
    try {
      setNotice((await authenticate(mode, form)) || "");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const fields = mode === "signup"
    ? (["name", "email", "password"] as const)
    : (["email", "password"] as const);

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 rounded-3xl border bg-[var(--card)] p-8 shadow-xl">
      <h1 className="text-2xl font-bold">{mode === "login" ? "Log in to StudyVault" : "Create your StudyVault account"}</h1>
      {fields.map((f) => (
        <input
          key={f}
          type={f === "name" ? "text" : f}
          placeholder={f[0].toUpperCase() + f.slice(1)}
          required
          minLength={mode === "signup" ? (f === "password" ? 8 : f === "name" ? 2 : undefined) : undefined}
          maxLength={f === "password" ? 72 : undefined}
          value={form[f]}
          onChange={(e) => setForm({ ...form, [f]: e.target.value })}
          className="rounded border p-2"
        />
      ))}
      {mode === "signup" && <p className="text-xs text-[var(--muted)]">Password: at least 8 characters</p>}
      {error && <p className="text-red-600">{error}</p>}
      {notice && <p className="text-green-600">{notice}</p>}
      <button disabled={busy} className="rounded bg-blue-600 p-2 text-white disabled:opacity-50">
        {busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}
      </button>
      {mode === "login" && <Link to="/forgot-password" className="text-right text-sm text-blue-600">Forgot password?</Link>}
      <GoogleButton onCredential={(credential) => authenticate("google", { credential }).catch((err) => setError(err.message))} />
      <Link to={mode === "login" ? "/signup" : "/login"} className="text-blue-600">
        {mode === "login" ? "Create a new account" : "Already have an account? Log in"}
      </Link>
      {mode === "signup" && <AiNotice />}
    </form>
  );
}