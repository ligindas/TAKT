"use client";
import { useState, useRef } from "react";
import { Arrow } from "./Symbols";
const shapes = [
  <g key="talk">
    <path d="M16 33Q16 17 33 17H104Q120 17 120 33V66Q120 82 104 82H70L42 106V82H33Q16 82 16 66Z" />
    <circle cx="45" cy="50" r="3" />
    <circle cx="68" cy="50" r="3" />
    <circle cx="91" cy="50" r="3" />
  </g>,
  <g key="make">
    <rect x="14" y="13" width="82" height="66" rx="9" />
    <rect x="43" y="40" width="82" height="66" rx="9" />
    <circle cx="85" cy="74" r="18" />
  </g>,
  <path key="build" d="M42 27L9 60L42 93M97 27L130 60L97 93M80 12L58 108" />,
  <path key="ship" d="M15 102L118 15M48 15H118V85M15 64L43 40M52 105L80 81" />,
];
export function Process({ steps }: { steps: string[][] }) {
  const [index, set] = useState(0),
    start = useRef<[number, number] | null>(null);
  const [direction, turn] = useState(1);
  function go(d: number) {
    turn(d);
    set((i) => (i + steps.length + d) % steps.length);
  }
  return (
    <div
      className="process"
      role="region"
      aria-label="Как мы работаем"
      aria-roledescription="Карусель"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          go(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="processTitle">
        <h2>
          Как мы
          <br />
          работаем<em>.</em>
        </h2>
        <div className="turn">
          <button aria-label="Предыдущий этап" onClick={() => go(-1)}>
            <Arrow direction="back" />
          </button>
          <span>
            0{index + 1} / 0{steps.length}
          </span>
          <button aria-label="Следующий этап" onClick={() => go(1)}>
            <Arrow direction="next" />
          </button>
        </div>
      </div>
      <div
        className="deck"
        aria-live="polite"
        aria-atomic="true"
        onTouchStart={(e) => {
          const t = e.touches[0];
          start.current = [t.clientX, t.clientY];
        }}
        onTouchCancel={() => (start.current = null)}
        onTouchEnd={(e) => {
          if (!start.current) return;
          const t = e.changedTouches[0],
            dx = t.clientX - start.current[0],
            dy = t.clientY - start.current[1];
          start.current = null;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3)
            go(dx < 0 ? 1 : -1);
        }}
      >
        <div
          key={index}
          className={
            "leaf step" + index + (direction > 0 ? " forward" : " backward")
          }
        >
          <div>
            <span>0{index + 1}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 140 120"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {shapes[index]}
            </svg>
          </div>
          <h3>{steps[index][0]}</h3>
          <p>{steps[index][1]}</p>
        </div>
      </div>
    </div>
  );
}
