"use client";

import { useCallback, useEffect, useRef } from "react";

interface Pendulum {
  angle: number; // radians, positive = bottom swings to the left (CSS clockwise)
  velocity: number;
}

const MAX_ANGLE = 0.6;
const DAMPING = 1.15;

/**
 * Small pendulum simulation for things that hang. Each element registered with
 * `bind(i)` rotates around its own CSS transform-origin. The loop only runs
 * while something is moving, and never when the visitor prefers reduced motion.
 */
export function useSwing(count: number) {
  const elements = useRef<(HTMLElement | null)[]>([]);
  const bodies = useRef<Pendulum[]>([]);
  const frame = useRef(0);
  const last = useRef(0);

  if (bodies.current.length !== count) {
    bodies.current = Array.from({ length: count }, () => ({ angle: 0, velocity: 0 }));
  }

  const tick = useCallback((now: number) => {
    const dt = Math.min((now - last.current) / 1000, 1 / 30);
    last.current = now;
    let moving = false;

    bodies.current.forEach((body, i) => {
      // Slightly different "strap lengths", so neighbours drift out of step.
      const stiffness = 26 + ((i * 7) % 5) * 3;
      body.velocity += (-stiffness * Math.sin(body.angle) - DAMPING * body.velocity) * dt;
      body.angle += body.velocity * dt;
      if (Math.abs(body.angle) > MAX_ANGLE) {
        body.angle = Math.sign(body.angle) * MAX_ANGLE;
        body.velocity *= -0.3;
      }
      if (Math.abs(body.angle) < 0.0008 && Math.abs(body.velocity) < 0.004) {
        body.angle = 0;
        body.velocity = 0;
      } else {
        moving = true;
      }
      const el = elements.current[i];
      if (el) el.style.transform = body.angle ? `rotate(${body.angle}rad)` : "";
    });

    frame.current = moving ? requestAnimationFrame(tick) : 0;
  }, []);

  const wake = useCallback(() => {
    if (frame.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bodies.current.forEach((b) => {
        b.angle = 0;
        b.velocity = 0;
      });
      return;
    }
    last.current = performance.now();
    frame.current = requestAnimationFrame(tick);
  }, [tick]);

  /** Nudge one item. Positive pushes its bottom to the left. */
  const push = useCallback(
    (i: number, impulse: number) => {
      const body = bodies.current[i];
      if (!body) return;
      body.velocity = Math.max(-5, Math.min(5, body.velocity + impulse));
      wake();
    },
    [wake]
  );

  const pushAll = useCallback(
    (impulse: number) => {
      bodies.current.forEach((_, i) => push(i, impulse * (0.8 + ((i * 3) % 4) * 0.12)));
    },
    [push]
  );

  const bind = useCallback(
    (i: number) => (el: HTMLElement | null) => {
      elements.current[i] = el;
    },
    []
  );

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    []
  );

  return { bind, push, pushAll };
}
