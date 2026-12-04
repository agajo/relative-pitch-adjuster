/**
 * share.js - share sheet, clipboard, result image, confetti
 */

import { SITE_URL, gradeCents, rankForAverage, average } from './progress.js';

const GRADE_COLORS = { perfect: '#22c55e', great: '#eab308', close: '#f97316', off: '#ef4444' };

/**
 * Share text through the OS share sheet, falling back to the clipboard.
 * @returns {Promise<'shared'|'copied'|'cancelled'|'failed'>}
 */
export async function shareText(text, title = 'Relative Pitch Adjuster') {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/**
 * Draw a square result card for social posts.
 * @param {{number:number, rounds:number[][], streak:number}} result
 * @returns {HTMLCanvasElement}
 */
export function drawResultImage({ number, rounds, streak }) {
  const size = 1080;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');

  // background
  g.fillStyle = '#0b0d17';
  g.fillRect(0, 0, size, size);
  const glow = (x, y, r, color) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(11,13,23,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  };
  glow(180, 80, 700, 'rgba(167,139,250,0.45)');
  glow(1000, 120, 600, 'rgba(34,211,238,0.30)');
  glow(540, 1150, 700, 'rgba(244,114,182,0.22)');

  const avg = Math.round(average(rounds.flat().map(Math.abs)));
  const rank = rankForAverage(avg);
  const font = (w, s) => `${w} ${s}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  g.textAlign = 'center';
  g.fillStyle = '#22d3ee';
  g.font = font(800, 34);
  g.fillText(`RELATIVE PITCH ADJUSTER · DAILY #${number}`, size / 2, 120);

  g.fillStyle = '#ffffff';
  g.font = font(400, 130);
  g.fillText(rank.emoji, size / 2, 290);

  g.fillStyle = '#f4f4f8';
  g.font = font(850, 84);
  g.fillText(rank.title, size / 2, 400);

  g.fillStyle = '#c7cad6';
  g.font = font(600, 44);
  g.fillText(`${avg}¢ average error${streak > 1 ? `  ·  🔥 ${streak}-day streak` : ''}`, size / 2, 470);

  // grid of rounded squares
  const cell = 92;
  const gap = 18;
  const cols = 3;
  const gridW = cols * cell + (cols - 1) * gap;
  const startX = (size - gridW) / 2;
  let y = 530;
  const rows = rounds.slice(0, 5);
  const rowH = Math.min(cell, (880 - y - (rows.length - 1) * 12) / Math.max(rows.length, 1));
  for (const round of rows) {
    round.forEach((err, i) => {
      g.fillStyle = GRADE_COLORS[gradeCents(err).key];
      roundRect(g, startX + i * (cell + gap), y, cell, rowH, 18);
      g.fill();
    });
    y += rowH + 12;
  }

  g.fillStyle = '#f4f4f8';
  g.font = font(800, 46);
  g.fillText('Can you tune it by ear?', size / 2, 965);
  g.fillStyle = '#9aa0b4';
  g.font = font(600, 34);
  g.fillText(SITE_URL.replace(/^https:\/\//, '').replace(/\/$/, ''), size / 2, 1020);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Share the result image as a file where supported, otherwise download it.
 * @returns {Promise<'shared'|'downloaded'|'cancelled'>}
 */
export async function shareImage(canvas, fileName, text) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}

/** A short burst of confetti. Respects reduced motion. */
export function burstConfetti(intensity = 1) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#6366f1', '#a855f7', '#22d3ee'];
  const count = Math.round(90 * intensity);
  const parts = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 6,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  const tick = (now) => {
    const t = now - start;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.42;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.globalAlpha = Math.max(0, 1 - t / 1800);
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    if (t < 1800) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
