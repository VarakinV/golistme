'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Loader2, Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

type CropConfig = {
  open: boolean;
  file: File | null;
  title: string;
  description?: string;
  aspect: number;
  outputWidth: number;
  outputHeight: number;
  outputType: 'image/jpeg' | 'image/png';
  fileNamePrefix: string;
  onCancel: () => void;
  onUploaded: (url: string) => void;
};

export function ImageCropDialog({
  open,
  file,
  title,
  description,
  aspect,
  outputWidth,
  outputHeight,
  outputType,
  fileNamePrefix,
  onCancel,
  onUploaded,
}: CropConfig) {
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ w: 0, h: 0 });
  const [baseScale, setBaseScale] = useState(1);
  const [minZoom, setMinZoom] = useState(0.1);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [positioned, setPositioned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cropError, setCropError] = useState('');

  useEffect(() => {
    if (!open || !file) return;
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const img = new window.Image();
    setImage(null);
    setPositioned(false);
    setCropError('');
    img.onload = () => {
      setImage(img);
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () =>
      setCropError('Could not load this image. Try another file.');
    img.src = url;

    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    };
  }, [open, file]);

  useLayoutEffect(() => {
    if (!open || !containerEl) return;
    const el = containerEl;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setView((current) =>
        current.w === w && current.h === h ? current : { w, h }
      );
    };
    measure();
    const frame = requestAnimationFrame(measure);
    const timeout = window.setTimeout(measure, 120);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, [open, containerEl]);

  useLayoutEffect(() => {
    if (!open || !view.w || !view.h || !natural.w || !natural.h) return;
    const cover = Math.max(view.w / natural.w, view.h / natural.h);
    const contain = Math.min(view.w / natural.w, view.h / natural.h);
    setBaseScale(cover);
    setMinZoom(Math.max(0.05, Math.min(1, contain / cover)));
    setZoom(1);
    setOffset({
      x: (view.w - natural.w * cover) / 2,
      y: (view.h - natural.h * cover) / 2,
    });
    setPositioned(true);
  }, [open, view, natural]);

  useEffect(() => {
    if (!open) {
      setImage(null);
      setNatural({ w: 0, h: 0 });
      setZoom(1);
      setMinZoom(0.1);
      setOffset({ x: 0, y: 0 });
      setPositioned(false);
      setSaving(false);
      setCropError('');
    }
  }, [open]);

  function clampAxis(value: number, scaled: number, frame: number) {
    const visible = Math.max(24, Math.min(scaled, frame) * 0.35);
    return Math.min(frame - visible, Math.max(-scaled + visible, value));
  }

  function clampOffset(x: number, y: number, scale: number) {
    const scaledW = natural.w * scale;
    const scaledH = natural.h * scale;
    return {
      x: clampAxis(x, scaledW, view.w),
      y: clampAxis(y, scaledH, view.h),
    };
  }

  function applyZoom(nextZoom: number) {
    const clampedZoom = Math.min(3, Math.max(minZoom, nextZoom));
    const oldScale = baseScale * zoom;
    const newScale = baseScale * clampedZoom;
    if (!oldScale || !newScale) {
      setZoom(clampedZoom);
      return;
    }
    const centerX = (view.w / 2 - offset.x) / oldScale;
    const centerY = (view.h / 2 - offset.y) / oldScale;
    const next = clampOffset(
      view.w / 2 - centerX * newScale,
      view.h / 2 - centerY * newScale,
      newScale
    );
    setZoom(clampedZoom);
    setOffset(next);
  }

  function resetPosition() {
    if (!view.w || !natural.w) return;
    const cover = Math.max(view.w / natural.w, view.h / natural.h);
    const contain = Math.min(view.w / natural.w, view.h / natural.h);
    setBaseScale(cover);
    setMinZoom(Math.max(0.05, Math.min(1, contain / cover)));
    setZoom(1);
    setOffset({
      x: (view.w - natural.w * cover) / 2,
      y: (view.h - natural.h * cover) / 2,
    });
  }

  async function handleSave() {
    const el = containerEl;
    const viewW = el?.clientWidth || view.w;
    const viewH = el?.clientHeight || view.h;
    if (!image || !positioned || !viewW || !viewH || !natural.w) {
      setCropError('The image is still loading. Try again in a moment.');
      return;
    }

    setCropError('');
    setSaving(true);
    try {
      const scale =
        (baseScale || Math.max(viewW / natural.w, viewH / natural.h)) * zoom;
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the image.');

      if (outputType === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outputWidth, outputHeight);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const factorX = outputWidth / viewW;
      const factorY = outputHeight / viewH;
      ctx.drawImage(
        image,
        0,
        0,
        natural.w,
        natural.h,
        offset.x * factorX,
        offset.y * factorY,
        natural.w * scale * factorX,
        natural.h * scale * factorY
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputType, 0.92)
      );
      if (!blob) throw new Error('Could not create the image file.');

      const ext = outputType === 'image/png' ? 'png' : 'jpg';
      const fileName = `${fileNamePrefix}-${Date.now()}.${ext}`;
      const presigned = await fetch('/api/upload/presigned-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, fileType: outputType }),
      });
      if (!presigned.ok) {
        const data = await presigned.json().catch(() => ({}));
        throw new Error(data.error || 'Could not prepare the upload.');
      }
      const { uploadUrl, fileUrl } = await presigned.json();
      const uploaded = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': outputType },
        body: blob,
      });
      if (!uploaded.ok) throw new Error('The image upload failed.');

      onUploaded(fileUrl);
    } catch (error) {
      const message =
        (error as Error).message || 'Could not save the image.';
      setCropError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const previewReady = Boolean(
    image &&
      positioned &&
      view.w > 0 &&
      view.h > 0 &&
      natural.w > 0 &&
      natural.h > 0
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onCancel()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ||
              'Drag the image to position it, then zoom until it fits the frame.'}
          </DialogDescription>
        </DialogHeader>

        <div
          ref={setContainerEl}
          className="relative mx-auto w-full max-w-[460px] touch-none overflow-hidden rounded-lg border border-border bg-[#e8e8e8]"
          style={{ aspectRatio: String(aspect) }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            dragRef.current = {
              startX: event.clientX,
              startY: event.clientY,
              originX: offset.x,
              originY: offset.y,
            };
          }}
          onPointerMove={(event) => {
            if (!dragRef.current) return;
            const next = clampOffset(
              dragRef.current.originX + event.clientX - dragRef.current.startX,
              dragRef.current.originY + event.clientY - dragRef.current.startY,
              baseScale * zoom
            );
            setOffset(next);
          }}
          onPointerUp={(event) => {
            dragRef.current = null;
            event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          {cropError ? (
            <div className="flex h-full items-center justify-center px-4 text-center text-sm text-destructive">
              {cropError}
            </div>
          ) : previewReady ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image!.src}
              alt="Crop preview"
              draggable={false}
              className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
              style={{
                width: natural.w,
                height: natural.h,
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${baseScale * zoom})`,
                transformOrigin: 'top left',
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading image...
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" />
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => applyZoom(zoom - 0.1)}
            disabled={saving || zoom <= minZoom + 0.001}
            title="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <input
            type="range"
            min={minZoom}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(event) => applyZoom(Number(event.target.value))}
            disabled={saving}
            className="h-2 w-full flex-1 cursor-pointer accent-navy-700"
            aria-label="Zoom"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => applyZoom(zoom + 0.1)}
            disabled={saving || zoom >= 3}
            title="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={resetPosition}
            disabled={saving}
            title="Reset position"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        {cropError && (
          <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {cropError}
          </p>
        )}

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving || !previewReady}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
              </>
            ) : (
              'Use image'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
