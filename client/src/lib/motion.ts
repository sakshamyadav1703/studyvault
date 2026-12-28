import { useEffect } from "react";

// Sets --scroll and --mx/--my on <html>, and reveals .reveal elements
export function useMotion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const scroll = () => root.style.setProperty("--scroll", String(Math.min(scrollY, 600)));
    const move = (e: PointerEvent) => {
      root.style.setProperty("--mx", String(e.clientX / innerWidth - 0.5));
      root.style.setProperty("--my", String(e.clientY / innerHeight - 0.5));
    };
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.remove("hide"); seen.unobserve(e.target); }
    }));
    document.querySelectorAll(".reveal").forEach((el) => { el.classList.add("hide"); seen.observe(el); });
    scroll();
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("pointermove", move);
    return () => {
      removeEventListener("scroll", scroll);
      removeEventListener("pointermove", move);
      seen.disconnect();
    };
  }, []);
}
