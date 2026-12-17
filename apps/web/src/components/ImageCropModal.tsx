'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Crop, Loader2, RotateCw, Undo2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { usePreferences } from '@/context/PreferencesContext';
import { cn } from '@/lib/utils';

const VIEWPORT_SIZE = 280;

export function isCroppableImage(file: File): boolean {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
}

interface ImageCropModalProps {
  file: File | null;
  shape?: 'square' | 'circle';
  outputSize?: number;
  title?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

export function ImageCropModal({
  file,
  shape = 'square',
  outputSize = 1024,
  title,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const { t } = usePreferences();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selectedOutputSize, setSelectedOutputSize] = useState(outputSize);
  const [exporting, setExporting] = useState(false);

  const sizePresets = shape === 'circle' ? [256, 512, 1024] : [512, 1024, 1500];

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  // Create object URL whenever a new file is passed
  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setSelectedOutputSize(outputSize);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, outputSize]);

  // Close on Escape
  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, exporting, onCancel]);

  const isQuarterTurn = Math.abs(rotation % 180) === 90;
  const effW = naturalSize ? (isQuarterTurn ? naturalSize.h : naturalSize.w) : VIEWPORT_SIZE;
  const effH = naturalSize ? (isQuarterTurn ? naturalSize.w : naturalSize.h) : VIEWPORT_SIZE;
  const baseScale = naturalSize ? Math.max(VIEWPORT_SIZE / effW, VIEWPORT_SIZE / effH) : 1;
  const totalScale = baseScale * zoom;
  const liveCropPx = naturalSize ? Math.max(1, Math.round(VIEWPORT_SIZE / totalScale)) : 0;

  const formatFileSize = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  const clampOffset = (x: number, y: number, nextZoom = zoom, nextRot = rotation) => {
    if (!naturalSize) return { x: 0, y: 0 };
    const q = Math.abs(nextRot % 180) === 90;
    const ew = q ? naturalSize.h : naturalSize.w;
    const eh = q ? naturalSize.w : naturalSize.h;
    const bs = Math.max(VIEWPORT_SIZE / ew, VIEWPORT_SIZE / eh);
    const sc = bs * nextZoom;
    const maxX = Math.max(0, (ew * sc - VIEWPORT_SIZE) / 2);
    const maxY = Math.max(0, (eh * sc - VIEWPORT_SIZE) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, nextZoom));
    setZoom(clamped);
    setOffset((prev) => clampOffset(prev.x, prev.y, clamped, rotation));
  };

  const handleRotate = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot));
  };

  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + delta);
  };

  const handleApply = async () => {
    if (!file || !imgRef.current || !naturalSize || exporting) return;
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = selectedOutputSize;
      canvas.height = selectedOutputSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const usePng = file.type === 'image/png';
      if (!usePng) {
        ctx.fillStyle = '#0b080e';
        ctx.fillRect(0, 0, selectedOutputSize, selectedOutputSize);
      }

      const ratio = selectedOutputSize / VIEWPORT_SIZE;
      ctx.save();
      ctx.translate(
        selectedOutputSize / 2 + offset.x * ratio,
        selectedOutputSize / 2 + offset.y * ratio,
      );
      ctx.scale(totalScale * ratio, totalScale * ratio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(
        imgRef.current,
        -naturalSize.w / 2,
        -naturalSize.h / 2,
        naturalSize.w,
        naturalSize.h,
      );
      ctx.restore();

      const mime = usePng ? 'image/png' : 'image/jpeg';
      const ext = usePng ? '.png' : '.jpg';
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'cropped';

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to export cropped image'))),
          mime,
          0.92,
        );
      });

      const croppedFile = new File([blob], `${baseName}-cropped${ext}`, {
        type: mime,
        lastModified: Date.now(),
      });
      onConfirm(croppedFile);
    } finally {
      setExporting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {file && imageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || t('cropImage')}
          className="media-overlay-card fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => (!exporting ? onCancel() : undefined)}
            className="fixed inset-0 bg-black/78 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-[30px] border border-white/15 bg-[#120d17] p-5 text-white shadow-2xl sm:p-6"
          >
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/35">
                  <Crop className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">{title || t('cropImage')}</h2>
                  <p className="text-[11px] text-rose-100/60">{t('dragToReposition')}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={onCancel}
                aria-label={t('cancel')}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] text-rose-100 transition hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive Crop Frame */}
            <div className="flex justify-center">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
                className={cn(
                  'relative cursor-grab touch-none select-none overflow-hidden bg-[#08060c] ring-2 ring-rose-300/55 active:cursor-grabbing',
                  shape === 'circle' ? 'rounded-full' : 'rounded-2xl',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="Crop preview"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: naturalSize ? `${naturalSize.w}px` : 'auto',
                    height: naturalSize ? `${naturalSize.h}px` : 'auto',
                    maxWidth: 'none',
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${totalScale}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center',
                  }}
                />

                {/* Rule-of-thirds overlay guides */}
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/20" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/20" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/20" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/20" />
                </div>

                {/* Live Pixel Crop Dimension Pill */}
                {naturalSize ? (
                  <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold tabular-nums text-rose-100 ring-1 ring-white/20 backdrop-blur-md">
                    1:1 · {liveCropPx} × {liveCropPx} px
                  </div>
                ) : null}
              </div>
            </div>

            {/* Live Image Size & Output Resolution Summary */}
            {naturalSize ? (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 text-center">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-rose-100/50">
                    Original
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-white">
                    {naturalSize.w} × {naturalSize.h}
                  </p>
                  <p className="text-[10px] text-rose-200/55">{formatFileSize(file.size)}</p>
                </div>
                <div className="border-x border-white/10 px-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-rose-100/50">
                    Crop Area
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-rose-300">
                    {liveCropPx} × {liveCropPx}
                  </p>
                  <p className="text-[10px] text-rose-200/55">px (1:1)</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-rose-100/50">
                    Output
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-emerald-300">
                    {selectedOutputSize} × {selectedOutputSize}
                  </p>
                  <p className="text-[10px] text-rose-200/55">
                    {file.type === 'image/png' ? 'PNG' : 'JPG'}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Zoom, Output Size Presets & Rotate Controls */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-rose-100 transition hover:bg-white/15"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>

                <input
                  type="range"
                  aria-label={t('zoomLabel')}
                  min={1}
                  max={3}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  className="rose-slider flex-1"
                />

                <button
                  type="button"
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-rose-100 transition hover:bg-white/15"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>

                <span className="w-10 text-right text-xs tabular-nums text-rose-200/80">
                  {zoom.toFixed(1)}×
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-white/15"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-rose-300" />
                    <span>{t('rotateLabel')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-rose-100/75 transition hover:bg-white/12 hover:text-white"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>{t('resetLabel')}</span>
                  </button>
                </div>

                {/* Output Size Selector */}
                <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-0.5">
                  {sizePresets.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedOutputSize(sz)}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums transition',
                        selectedOutputSize === sz
                          ? 'bg-rose-500 text-white shadow-sm'
                          : 'text-rose-100/65 hover:text-white',
                      )}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-white/10 pt-4">
              <button
                type="button"
                disabled={exporting}
                onClick={onCancel}
                className="rounded-full bg-white/[0.08] px-5 py-2 text-xs font-semibold text-rose-100 transition hover:bg-white/15"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={exporting || !naturalSize}
                onClick={() => void handleApply()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f43f5e] to-[#e11d48] px-6 py-2 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(225,29,72,0.55)] transition hover:brightness-110 disabled:opacity-50"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>{exporting ? 'Cropping...' : t('applyCrop')}</span>
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
