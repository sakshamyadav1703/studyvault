import { useEffect, useRef, useState } from "react";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

// Phone browsers can't show a PDF inside a page, so draw each page on a canvas
export default function PdfPages({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Loading pages…");

  useEffect(() => {
    let closed = false;
    const el = box.current!;
    el.replaceChildren();
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ url });
      try {
        const pdf = await task.promise;
        // a limit keeps long PDFs from running a phone out of memory
        const count = Math.min(pdf.numPages, 30);
        for (let n = 1; n <= count && !closed; n++) {
          const page = await pdf.getPage(n);
          const scale = (el.clientWidth / page.getViewport({ scale: 1 }).width) * Math.min(window.devicePixelRatio, 2);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = "mb-2 w-full bg-white";
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
          if (!closed) el.append(canvas);
        }
        if (!closed) setStatus(pdf.numPages > count ? `Showing ${count} of ${pdf.numPages} pages. Download to read the rest.` : "");
      } finally {
        await task.destroy();
      }
    })().catch(() => !closed && setStatus("Could not show this PDF. Use Download instead."));
    return () => { closed = true; };
  }, [url]);

  return (
    <div>
      <div ref={box} />
      {status && <p className="py-3 text-center text-sm text-[var(--muted)]">{status}</p>}
    </div>
  );
}
