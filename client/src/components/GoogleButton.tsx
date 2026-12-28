import { useEffect, useRef } from "react";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function GoogleButton({ onCredential }: { onCredential: (c: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  useEffect(() => { callback.current = onCredential; });

  useEffect(() => {
    if (!clientId) return;
    const render = () => {
      const g = (window as any).google;
      if (!g || !box.current) return;
      g.accounts.id.initialize({ client_id: clientId, callback: (r: { credential: string }) => callback.current(r.credential) });
      g.accounts.id.renderButton(box.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 300 });
    };
    if ((window as any).google) return render();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = render;
    document.head.appendChild(script);
  }, []);

  return <div ref={box} className="flex justify-center" />;
}
