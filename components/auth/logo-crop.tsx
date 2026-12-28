'use client';
import * as React from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

/** The old sign-up's logo cropper: drag and zoom (or pinch) the picture inside a 3:1 frame, "Crop" makes the logo. */
const W = 300;
const H = 100;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type View = { zoom: number; x: number; y: number };
const START: View = { zoom: 1, x: 0, y: 0 };

/** Size of the picture in the frame: zoom 1 shows all of it. */
function drawn(image: HTMLImageElement, zoom: number) {
  const scale = Math.min(W / image.naturalWidth, H / image.naturalHeight) * zoom;
  return { w: image.naturalWidth * scale, h: image.naturalHeight * scale };
}
/** The picture can be dragged anywhere, as long as a little of it stays in the frame. */
function keepInFrame(image: HTMLImageElement, v: View): View {
  const { w, h } = drawn(image, v.zoom);
  const x = Math.max(0, (w + W) / 2 - 10), y = Math.max(0, (h + H) / 2 - 10);
  return { zoom: v.zoom, x: clamp(v.x, -x, x), y: clamp(v.y, -y, y) };
}

export function LogoCrop({ file, onCrop, onClose, onCloseFocus }: { file: File; onCrop: (dataUrl: string) => void; onClose: () => void; onCloseFocus?: () => void }) {
  const [image, setImage] = React.useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [view, setView] = React.useState<View>(START);
  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const pointers = React.useRef(new Map<number, { x: number; y: number }>()); // the fingers or mouse on the picture

  React.useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    let stale = false; // a load cut short by the clean-up (dev mode runs effects twice) must not count as a bad file
    img.onload = () => { if (!stale) setImage(img); };
    img.onerror = () => { if (!stale) setFailed(true); };
    img.src = url;
    setImage(null); setFailed(false); setView(START);
    return () => { stale = true; URL.revokeObjectURL(url); };
  }, [file]);

  /** White frame with the picture on it. */
  const paint = React.useCallback((target: HTMLCanvasElement, density: number) => {
    const ctx = target.getContext('2d');
    if (!ctx || !image) return;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.fillStyle = '#ffffff'; // the logo is saved as a JPEG: see-through parts become white, as on paper
    ctx.fillRect(0, 0, W, H);
    const { w, h } = drawn(image, view.zoom);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, (W - w) / 2 + view.x, (H - h) / 2 + view.y, w, h);
  }, [image, view]);

  // a callback ref: the dialog's content mounts after this component
  const mount = React.useCallback((node: HTMLCanvasElement | null) => { canvas.current = node; if (node) paint(node, 2); }, [paint]);

  const move = (dx: number, dy: number) => { if (image) setView((v) => keepInFrame(image, { ...v, x: v.x + dx, y: v.y + dy })); };
  /** Zooms about the middle of the frame: what is there stays there. */
  const zoomTo = (next: (zoom: number) => number) => {
    if (image) setView((v) => { const zoom = clamp(next(v.zoom), 0.5, 6); const k = zoom / v.zoom; return keepInFrame(image, { zoom, x: v.x * k, y: v.y * k }); });
  };
  const zoomBy = (step: number) => zoomTo((z) => Math.round((z + step) * 100) / 100);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const from = pointers.current.get(e.pointerId);
    if (!from) return;
    const to = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, to);
    if (other) { // two fingers: zoom by how far apart they move
      const before = Math.hypot(from.x - other.x, from.y - other.y);
      if (before > 0) zoomTo((z) => z * (Math.hypot(to.x - other.x, to.y - other.y) / before));
      return;
    }
    const k = W / e.currentTarget.getBoundingClientRect().width; // screen pixels to logo pixels
    move((to.x - from.x) * k, (to.y - from.y) * k);
  };
  const release = (e: React.PointerEvent<HTMLCanvasElement>) => { pointers.current.delete(e.pointerId); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const steps: Record<string, () => void> = { ArrowLeft: () => move(-4, 0), ArrowRight: () => move(4, 0), ArrowUp: () => move(0, -4), ArrowDown: () => move(0, 4), '+': () => zoomBy(0.1), '=': () => zoomBy(0.1), '-': () => zoomBy(-0.1) };
    if (steps[e.key]) { e.preventDefault(); steps[e.key](); }
  };
  const crop = () => {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    paint(out, 1);
    onCrop(out.toDataURL('image/jpeg', 0.92));
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent size="sm" title="Crop logo" description="Drag the picture and zoom until the logo fits the frame."
        onCloseAutoFocus={(e) => { if (onCloseFocus) { e.preventDefault(); onCloseFocus(); } }}
        footer={<><Button type="button" variant="outline" onClick={onClose}>Close</Button><Button type="button" onClick={crop} disabled={!image}>Crop</Button></>}>
        {failed ? (
          <p role="alert" className="text-sm font-medium text-danger-fg">This file could not be read as a picture. Choose a PNG, JPG or WebP file.</p>
        ) : (
          <div className="space-y-4">
            <canvas ref={mount} width={W * 2} height={H * 2} tabIndex={0} role="img" aria-label="Logo preview. Arrow keys move the picture, plus and minus zoom."
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onKeyDown={onKeyDown}
              className="mx-auto block w-[300px] max-w-full cursor-move touch-none rounded-control border-2 border-dashed border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            <div className="flex items-center gap-3">
              <ZoomOut className="size-4 text-text-secondary" aria-hidden />
              <input type="range" min={0.5} max={6} step={0.05} value={view.zoom} onChange={(e) => { const z = Number(e.target.value); zoomTo(() => z); }} aria-label="Zoom" className="flex-1 accent-primary" />
              <ZoomIn className="size-4 text-text-secondary" aria-hidden />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
