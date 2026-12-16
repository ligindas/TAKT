"use client";
import { useEffect, useRef } from "react";
export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let dispose: (() => void) | undefined;
    let active = true;
    function sync() {
      if (reduce.matches) {
        dispose?.();
        dispose = undefined;
        return;
      }
      const nav = navigator as Navigator & {
        connection?: { saveData?: boolean };
        deviceMemory?: number;
      };
      if (
        nav.connection?.saveData ||
        (nav.deviceMemory ?? 8) < 4 ||
        !window.WebGL2RenderingContext
      )
        return;
      import("./chrome")
        .then(({ mount }) => {
          if (active && !reduce.matches && !dispose) dispose = mount(target);
        })
        .catch(() => target.parentElement?.classList.remove("live"));
    }
    sync();
    reduce.addEventListener("change", sync);
    return () => {
      active = false;
      reduce.removeEventListener("change", sync);
      dispose?.();
    };
  }, []);
  return (
    <h1>
      <picture>
        <source media="(max-aspect-ratio:4/5)" srcSet="/art/portrait.webp" />
        <img fetchPriority="high" src="/art/hero.webp" alt="ТАКТ" />
      </picture>
      <canvas ref={canvas} aria-hidden="true" />
    </h1>
  );
}
