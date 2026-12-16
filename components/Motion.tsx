"use client";
import { useEffect } from "react";

// One scroll sample per frame, shared by the hero and the artwork on the page.
export function Motion() {
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const opening = document.querySelector<HTMLElement>(".opening");
    const logo = opening?.querySelector("h1");
    const art = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".product, .visual, .poster, .still, .about, .sculpture, .storyLead",
      ),
    ).map((box) => ({
      box,
      subject: box.querySelector<HTMLElement>(
        ".appear, :scope > span, :scope > img:first-of-type",
      ),
    }));
    const reveals = document.querySelectorAll<HTMLElement>(
      ".head h2, .productInfo, .feature > div, .manifest > *, .spread > div, .step, .about > div, .processTitle, .story article > div, .outro h2, .big, #services details",
    );
    let raf = 0;
    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const paint = () => {
      raf = 0;
      const height = window.innerHeight;
      const progress = clamp(window.scrollY / height);
      const positions = art.map(({ box }) => box.getBoundingClientRect());
      if (logo && opening) {
        logo.style.transform =
          progress === 0 ? "" : `scale(${1 + progress * 0.5})`;
        logo.style.opacity = String(1 - clamp((progress - 0.22) / 0.73));
      }
      positions.forEach(({ top, bottom, height: h }, i) => {
        const { box, subject } = art[i];
        if (!subject || bottom < -100 || top > height + 100) return;
        const t = clamp((height - top) / (height + h));
        const approach = Math.pow(1 - clamp(t * 2.15), 2);
        if (box.classList.contains("product")) {
          subject.style.transform = `perspective(1450px) rotateY(${-14 * approach}deg) rotateX(${9 * approach}deg) scale(${1 - 0.14 * approach})`;
        } else if (box.classList.contains("sculpture")) {
          subject.style.transform = `translate3d(0,${progress * 14}%,0) rotate(${progress * 16}deg) scale(${1 + progress * 0.14})`;
        } else if (box.matches(".still,.poster")) {
          subject.style.scale = String(1 + 0.12 * approach);
        } else {
          subject.style.transform = `translate3d(0,${(0.5 - t) * 12}%,0) scale(${1 - 0.1 * approach})`;
        }
      });
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) {
            target.removeAttribute("data-wait");
            observer.unobserve(target);
          }
      },
      { rootMargin: "0px 0px -3% 0px" },
    );
    const reset = () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      cancelAnimationFrame(raf);
      raf = 0;
      observer.disconnect();
      reveals.forEach((el) => el.removeAttribute("data-wait"));
      for (const el of [logo, ...art.map((a) => a.subject)]) {
        if (el) {
          el.style.transform = "";
          el.style.opacity = "";
          el.style.scale = "";
        }
      }
    };
    const sync = () => {
      reset();
      if (preference.matches) return;
      const pending = [...reveals].filter(
        (el) => el.getBoundingClientRect().top >= window.innerHeight,
      );
      for (const el of pending) {
        el.setAttribute("data-wait", "");
        observer.observe(el);
      }
      paint();
      window.addEventListener("scroll", request, { passive: true });
      window.addEventListener("resize", request);
    };
    sync();
    preference.addEventListener("change", sync);
    return () => {
      reset();
      preference.removeEventListener("change", sync);
    };
  }, []);
  return null;
}
