import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../lib/api";

type User = { id: number; name?: string; email: string };
type AuthType = {
  user: User | null;
  loading: boolean;
  authenticate: (mode: "login" | "signup" | "google" | "verify", body: object) => Promise<string | void>;
  logout: () => void;
};

const AuthContext = createContext<AuthType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem("token"));

  // Restore the user from token on page refresh
  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    api("/auth/me")
      .then((data) => setUser(data.user ?? data))
      .catch((e) => { if (e.status === 401) localStorage.removeItem("token"); })
      .finally(() => setLoading(false));
  }, []);

  async function authenticate(mode: "login" | "signup" | "google" | "verify", body: object) {
    const data = await api(`/auth/${mode}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!data.token) return data.message as string; // signup: waiting for email
    localStorage.setItem("token", data.token);
    const me = await api("/auth/me");
    setUser(me.user ?? me);
  }

  function logout() {
    localStorage.removeItem("token");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, authenticate, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}