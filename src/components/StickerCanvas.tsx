"use client";

import { useEffect, useRef, useState } from "react";

interface StickerCanvasProps {
  stickerId: string;
  imageUrl?: string;
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  const rows = 6;
  const stepH = h / (rows - 1);

  for (let i = 0; i < rows; i++) {
    ctx.save();
    ctx.translate(w / 2, i * stepH - stepH * 0.25);
    ctx.rotate(-Math.PI / 5.5);

    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 4;

    // Line 1: PREVIEW • FINALIZE A COMPRA
    ctx.font = `900 ${Math.round(w * 0.056)}px Arial Black, Arial, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.textAlign = "center";
    ctx.fillText("PREVIEW  •  FINALIZE A COMPRA", 0, 0);

    // Line 2: URL
    ctx.font = `700 ${Math.round(w * 0.034)}px Arial, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.50)";
    ctx.fillText("figurinha-gold-brasil.vercel.app", 0, Math.round(w * 0.062));

    ctx.restore();
  }
  ctx.restore();
}

export default function StickerCanvas({ stickerId, imageUrl }: StickerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!stickerId || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();

    img.onload = () => {
      // Fixed 2:3 canvas
      const W = 400;
      const H = 600;
      canvas.width = W;
      canvas.height = H;

      // object-fit: cover crop
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const canvasRatio = W / H;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgRatio > canvasRatio) {
        sw = img.naturalHeight * canvasRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / canvasRatio;
        sy = (img.naturalHeight - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
      drawWatermark(ctx, W, H);
      setLoaded(true);
    };

    img.onerror = () => setLoaded(true);
    img.src = imageUrl || `/api/sticker-preview/${encodeURIComponent(stickerId)}`;

    return () => { img.src = ""; };
  }, [stickerId]);

  return (
    <div style={{ position: "relative", width: "100%", aspectRatio: "2/3" }}>
      {/* Skeleton while loading */}
      {!loaded && (
        <div style={{
          position: "absolute", inset: 0,
          background: "linear-gradient(135deg, #1a3a1a 25%, #2a4a2a 50%, #1a3a1a 75%)",
          backgroundSize: "200% 200%",
          animation: "bar-shine 1.5s linear infinite",
          borderRadius: "inherit",
        }} />
      )}
      <canvas
        ref={canvasRef}
        style={{ width: "100%", height: "100%", display: "block" }}
        onContextMenu={e => e.preventDefault()}
        draggable={false}
      />
      {/* Transparent overlay — blocks right-click, drag and touch-hold on mobile */}
      <div
        style={{
          position: "absolute", inset: 0, zIndex: 5,
          WebkitUserSelect: "none", userSelect: "none",
        }}
        onContextMenu={e => e.preventDefault()}
        onDragStart={e => e.preventDefault()}
      />
    </div>
  );
}
