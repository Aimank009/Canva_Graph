"use client";

import React, { useEffect, useRef, useState } from "react";

export default function LiveChart() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const priceRef = useRef<number>(185.01);
  const historyRef = useRef<{ t: number; v: number }[]>([]);
  const hoverRef = useRef<{
    t: number;
    gyIndex: number;
  } | null>(null);
  const selectedRef = useRef<{ t: number; gyIndex: number } | null>(null);

  const [, forceUpdate] = useState({});

  const DURATION = 120;
  const UPDATE_MS = 500;
  const GRID_SEC = 10;
  const PRICE_STEP = 0.06;
  const CELL_SIZE = 60;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Update price independently - doesn't trigger re-renders
    const gen = setInterval(() => {
      const t = Date.now() / 1000;
      const np = priceRef.current + (Math.random() - 0.5) * 0.05;
      priceRef.current = np;
      historyRef.current = [
        ...historyRef.current.filter((d) => t - d.t < DURATION * 2),
        { t, v: np },
      ];
    }, UPDATE_MS);

    let frame;
    const draw = () => {
      const now = Date.now() / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const centerX = w / 2;
      const pxPerSec = CELL_SIZE / GRID_SEC;
      const price = priceRef.current;

      ctx.fillStyle = "#0a0e27";
      ctx.fillRect(0, 0, w, h);

      const offsetX = (now % GRID_SEC) * pxPerSec;
      const visible = historyRef.current.filter((d) => now - d.t < DURATION);
      const prices = visible.map((d) => d.v);
      const minPrice = Math.min(...prices, price - 0.3);
      const maxPrice = Math.max(...prices, price + 0.3);
      const range = maxPrice - minPrice;

      // Draw grid
      ctx.strokeStyle = "rgba(100, 120, 150, 0.2)";
      ctx.lineWidth = 1;
      const gridW = CELL_SIZE;
      const gridH = CELL_SIZE;

      // Vertical grid lines (time)
      for (let i = -Math.ceil(w / gridW) - 1; i < Math.ceil(w / gridW) + 2; i++) {
        const x = centerX + i * gridW - offsetX;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Horizontal grid lines (price)
      const pxPerPrice = gridH / PRICE_STEP;
      const basePrice = Math.floor(price / PRICE_STEP) * PRICE_STEP;
      for (let i = -50; i <= 50; i++) {
        const priceLevel = basePrice + i * PRICE_STEP;
        const y = h / 2 - (priceLevel - price) * pxPerPrice;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Price labels on left
      ctx.fillStyle = "#888";
      ctx.font = "12px monospace";
      ctx.textAlign = "right";
      for (let i = -25; i <= 25; i++) {
        const priceLevel = basePrice + i * PRICE_STEP;
        const y = h / 2 - (priceLevel - price) * pxPerPrice;
        if (y > 0 && y < h) {
          ctx.fillText(priceLevel.toFixed(2), 60, y + 4);
        }
      }

      // Draw price line
      if (visible.length > 1) {
        ctx.beginPath();
        visible.forEach((d, i) => {
          const x = centerX - (now - d.t) * pxPerSec;
          const y = h / 2 - (d.v - price) * pxPerPrice;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = "#00ff24";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#00ff24";
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Yellow NOW line
      ctx.strokeStyle = "#ffff00";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, h);
      ctx.stroke();

      ctx.fillStyle = "#ffff00";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillText("NOW", centerX, 20);

      // Current price dot
      ctx.beginPath();
      ctx.arc(centerX, h / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#00ff24";
      ctx.fill();

      // Price badge
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(centerX + 15, h / 2 - 12, 80, 24);
      ctx.fillStyle = "#00ff24";
      ctx.font = "12px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`$${price.toFixed(2)}`, centerX + 20, h / 2 + 3);

      // Time labels on top
      ctx.fillStyle = "#888";
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      for (let i = -Math.ceil(w / gridW) - 1; i < Math.ceil(w / gridW) + 2; i++) {
        const x = centerX + i * gridW - offsetX;
        const timeOffset = i * GRID_SEC;
        const secondsFromNow = Math.round(timeOffset - (now % GRID_SEC));
        const label =
          secondsFromNow === 0
            ? "0s"
            : secondsFromNow > 0
            ? `+${secondsFromNow}s`
            : `${secondsFromNow}s`;
        ctx.fillText(label, x, 15);
      }

      // Draw selected cell (green)
      const selected = selectedRef.current;
      if (selected) {
        const selCenterX = centerX + (selected.t - now) * pxPerSec;
        const selLeft = selCenterX - gridW / 2;
        const basePriceSel = Math.floor(price / PRICE_STEP) * PRICE_STEP;
        const baseYSel = h / 2 - (basePriceSel - price) * pxPerPrice;
        const selTop = baseYSel + selected.gyIndex * gridH;

        if (selLeft + gridW >= 0 && selLeft <= w && selTop + gridH >= 0 && selTop <= h) {
          ctx.fillStyle = "rgba(0,200,0,0.15)";
          ctx.fillRect(selLeft, selTop, gridW, gridH);
          ctx.strokeStyle = "rgba(0,200,0,0.9)";
          ctx.lineWidth = 2;
          ctx.strokeRect(selLeft, selTop, gridW, gridH);
        }
      }

      // Draw hover cell (yellow)
      const hover = hoverRef.current;
      if (hover) {
        const hoverCenterX = centerX + (hover.t - now) * pxPerSec;
        const hoverLeft = hoverCenterX - gridW / 2;
        const basePriceHover = Math.floor(price / PRICE_STEP) * PRICE_STEP;
        const baseYHover = h / 2 - (basePriceHover - price) * pxPerPrice;
        const hoverTop = baseYHover + hover.gyIndex * gridH;

        if (hoverLeft + gridW >= 0 && hoverLeft <= w && hoverTop + gridH >= 0 && hoverTop <= h) {
          ctx.strokeStyle = "rgba(255,200,0,0.9)";
          ctx.lineWidth = 2;
          ctx.strokeRect(hoverLeft, hoverTop, gridW, gridH);

          ctx.fillStyle = "rgba(0,0,0,0.7)";
          ctx.fillRect(hoverLeft + gridW + 8, hoverTop - 36, 150, 40);
          ctx.fillStyle = "#fff";
          ctx.font = "12px monospace";
          ctx.textAlign = "left";
          const timeOffsetDisplay = ((hover.t - now) / 1).toFixed(1);
          const priceLevel = basePriceHover + hover.gyIndex * PRICE_STEP;
          ctx.fillText(`Time: ${timeOffsetDisplay}s`, hoverLeft + gridW + 12, hoverTop - 18);
          ctx.fillText(`Price: $${priceLevel.toFixed(2)}`, hoverLeft + gridW + 12, hoverTop - 4);
        }
      }

      requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(gen);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const w = canvas.width;
    const h = canvas.height;
    const centerX = w / 2;
    const pxPerSec = CELL_SIZE / GRID_SEC;
    const now = Date.now() / 1000;
    const offsetX = (now % GRID_SEC) * pxPerSec;
    const price = priceRef.current;

    const gridW = CELL_SIZE;
    const gridH = CELL_SIZE;

    const xOrigin = centerX - offsetX;
    const gxIndex = Math.floor((x - xOrigin) / gridW);
    const gx = xOrigin + gxIndex * gridW;

    const basePrice = Math.floor(price / PRICE_STEP) * PRICE_STEP;
    const pxPerPrice = gridH / PRICE_STEP;
    const gyIndex = Math.floor((y - (h / 2 - (basePrice - price) * pxPerPrice)) / gridH);
    const gy = h / 2 - (basePrice - price) * pxPerPrice + gyIndex * gridH;

    if (x < gx || x > gx + gridW || y < gy || y > gy + gridH) {
      hoverRef.current = null;
      return;
    }

    const timeOffsetSecNum = ((gx + gridW / 2 - centerX) / pxPerSec);
    hoverRef.current = { t: now + timeOffsetSecNum, gyIndex };
  };

  const handleMouseLeave = () => {
    hoverRef.current = null;
  };

  const handleClick = (e: React.MouseEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const w = canvas.width;
    const h = canvas.height;
    const centerX = w / 2;
    const pxPerSec = CELL_SIZE / GRID_SEC;
    const now = Date.now() / 1000;
    const offsetX = (now % GRID_SEC) * pxPerSec;
    const price = priceRef.current;

    const gridW = CELL_SIZE;
    const gridH = CELL_SIZE;

    const xOrigin = centerX - offsetX;
    const gxIndex = Math.floor((x - xOrigin) / gridW);
    const gx = xOrigin + gxIndex * gridW;

    const basePrice = Math.floor(price / PRICE_STEP) * PRICE_STEP;
    const pxPerPrice = gridH / PRICE_STEP;
    const gyIndex = Math.floor((y - (h / 2 - (basePrice - price) * pxPerPrice)) / gridH);
    const gy = h / 2 - (basePrice - price) * pxPerPrice + gyIndex * gridH;

    if (x < gx || x > gx + gridW || y < gy || y > gy + gridH) return;

    const timeOffsetSecNum = ((gx + gridW / 2 - centerX) / pxPerSec);
    selectedRef.current = { t: now + timeOffsetSecNum, gyIndex };
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      style={{
        width: "100%",
        height: "100vh",
        display: "block",
        background: "#0a0e27",
      }}
    />
  );
}