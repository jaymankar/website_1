import React, { useEffect, useRef } from 'react';

interface CelebrationFireworksProps {
  active: boolean;
  prefersReducedMotion: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
}

const COLORS = ['#F5C967', '#E8A2B0', '#F6C29E', '#A8C29F', '#FFF6DC', '#D97B8D'];

/**
 * Lightweight, zero-dependency canvas rendering gentle golden & blush starburst
 * fireworks behind the cake celebration. Respects prefers-reduced-motion and
 * cleans up RAF cleanly on unmount.
 */
export const CelebrationFireworks: React.FC<CelebrationFireworksProps> = ({
  active,
  prefersReducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let sparks: Spark[] = [];
    let nextBurstAt = 120;
    let elapsed = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const side = Math.random();
      const cx = side < 0.45 ? w * (0.14 + Math.random() * 0.2) : side > 0.55 ? w * (0.66 + Math.random() * 0.2) : w * (0.35 + Math.random() * 0.3);
      const cy = h * (0.14 + Math.random() * 0.24);
      const count = 26 + Math.floor(Math.random() * 14);
      const baseColor = COLORS[Math.floor(Math.random() * COLORS.length)];

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = 1.1 + Math.random() * 2.2;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 48 + Math.random() * 34,
          radius: 1.8 + Math.random() * 2.1,
          color: Math.random() > 0.3 ? baseColor : '#FFF9E8',
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (elapsed >= nextBurstAt) {
        spawnBurst();
        nextBurstAt = elapsed + 1100 + Math.random() * 1200;
      }

      const alive: Spark[] = [];
      for (const s of sparks) {
        s.life += dt / 16.6;
        if (s.life >= s.maxLife) continue;
        s.vx *= 0.98;
        s.vy = s.vy * 0.98 + 0.035;
        s.x += s.vx;
        s.y += s.vy;
        const alpha = Math.max(0, 1 - s.life / s.maxLife);

        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (0.45 + alpha * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        alive.push(s);
      }
      sparks = alive;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, prefersReducedMotion]);

  if (!active || prefersReducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[1]"
      aria-hidden="true"
    />
  );
};
