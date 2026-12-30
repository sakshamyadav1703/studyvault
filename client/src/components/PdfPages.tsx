import { useEffect, useRef, useState } from "react";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

// Draws the PDF on canvases, so we know which page is on screen (an iframe can't tell us)
export default function PdfPages({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Loading pages…");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let closed = false;
    let stop = () => {};
    const el = box.current!;
    el.replaceChildren();
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ url });
      stop = () => void task.destroy();
      const pdf = await task.promise;
      const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
      if (closed) return stop();

      // one empty box per page; only pages near the screen get drawn, to save memory
      const slots = Array.from({ length: pdf.numPages }, (_, i) => {
        const slot = document.createElement("div");
        slot.dataset.page = String(i + 1);
        slot.className = "mb-2 w-full bg-white";
        slot.style.aspectRatio = `${first.width} / ${first.height}`;
        el.append(slot);
        return slot;
      });
      setTotal(pdf.numPages);
      setStatus("");

      const scroller = el.closest<HTMLElement>(".overflow-auto")!;
      const near = new Set<Element>();
      let queue = Promise.resolve();
      async function draw(slot: HTMLElement) {
        if (closed || !near.has(slot) || slot.firstChild) return;
        const pdfPage = await pdf.getPage(Number(slot.dataset.page));
        const size = pdfPage.getViewport({ scale: 1 });
        slot.style.aspectRatio = `${size.width} / ${size.height}`;
        const viewport = pdfPage.getViewport({ scale: (slot.clientWidth / size.width) * Math.min(window.devicePixelRatio, 2) });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.className = "w-full";
        await pdfPage.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
        if (near.has(slot)) slot.replaceChildren(canvas);
      }
      const seen = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            near.add(target);
            queue = queue.then(() => draw(target as HTMLElement)).catch(() => {});
          } else {
            near.delete(target);
            target.replaceChildren();
          }
        }
      }, { root: scroller, rootMargin: "800px 0px" });
      slots.forEach((slot) => seen.observe(slot));

      // the current page is the last one that starts above the middle of the screen
      function update() {
        const { top, height } = scroller.getBoundingClientRect();
        const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        const passed = slots.filter((s) => s.getBoundingClientRect().top <= top + height / 2).length;
        setPage(atEnd && scroller.scrollTop > 0 ? slots.length : Math.max(passed, 1));
      }
      scroller.addEventListener("scroll", update, { passive: true });
      update();
      stop = () => {
        seen.disconnect();
        scroller.removeEventListener("scroll", update);
        void task.destroy();
      };
    })().catch(() => !closed && setStatus("Could not show this PDF. Use Download instead."));
    return () => {
      closed = true;
      stop();
    };
  }, [url]);

  return (
    <div>
      <div ref={box} />
      {total > 0 && (
        <div className="pointer-events-none sticky bottom-0 z-10 flex justify-center py-1">
          <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white">
            Page {page} of {total}
          </span>
        </div>
      )}
      {status && <p className="py-3 text-center text-sm text-[var(--muted)]">{status}</p>}
    </div>
  );
}
