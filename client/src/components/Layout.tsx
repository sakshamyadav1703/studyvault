import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  // Cmd/Ctrl + K opens library search
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        navigate("/library");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <>
      <header className="topbar">
        <Link to="/" className="logo">📖 StudyVault<span>.</span></Link>
        <nav>
          {user && <NavLink to="/" end>Home</NavLink>}
          {user && <NavLink to="/library">My Library</NavLink>}
          <NavLink to="/search">Explore</NavLink>
        </nav>
        <div className="actions">
          <button onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? "☀️" : "🌙"}</button>
          {user ? (
            <button onClick={logout}>Log out</button>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup" className="pill">Get started</Link>
            </>
          )}
        </div>
      </header>
      <main key={pathname} className="page"><Outlet /></main>
    </>
  );
}
