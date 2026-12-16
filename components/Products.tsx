"use client";
import { useState, useRef } from "react";
import { products, type Product } from "../data/products";
import { Arrow } from "./Symbols";
import styles from "./Products.module.css";
export function Stage({ item }: { item: Product }) {
  return (
    <span className="stage">
      <img loading="lazy" src={item.image} alt={item.name} />
    </span>
  );
}
export function Products() {
  const [index, setIndex] = useState(0);
  const touch = useRef<number | null>(null);
  const item = products[index];
  const href = item.url || "/" + item.slug + "/";
  function move(step: number) {
    setIndex((i) => (i + step + products.length) % products.length);
  }
  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Выберите продукт">
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${index * 100}%)` }}
        />
        {products.map((p, i) => (
          <button
            type="button"
            key={p.slug}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className={"product " + item.theme}>
        <div className="productInfo">
          <div aria-live="polite">
            <h3 key={item.slug}>{item.name}</h3>
            <p>{item.summary}</p>
          </div>
          <a className="productLink" href={href}>
            Сайт проекта <Arrow />
          </a>
          <div className="arrows">
            <button aria-label="Предыдущий продукт" onClick={() => move(-1)}>
              <Arrow direction="back" />
            </button>
            <span>
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(products.length).padStart(2, "0")}
            </span>
            <button aria-label="Следующий продукт" onClick={() => move(1)}>
              <Arrow direction="next" />
            </button>
          </div>
        </div>
        <a
          className="appear"
          href={href}
          aria-label={"Открыть " + item.name}
          onTouchStart={(e) => {
            touch.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touch.current === null) return;
            const dx = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(dx) > 60) move(dx < 0 ? 1 : -1);
            touch.current = null;
          }}
        >
          <Stage item={item} key={item.slug} />
        </a>
      </div>
    </>
  );
}
