"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { Contact } from "./Contact";
import { Mark } from "./Symbols";
import { profile } from "../data/profile";
export function Header({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header
      className={open ? "shown" : ""}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <Link href="/" aria-label="ТАКТ, главная" onClick={() => setOpen(false)}>
        <Mark />
      </Link>
      <Contact />
      <button
        id="menu"
        ref={toggle}
        aria-label={open ? "Закрыть меню" : "Меню"}
        aria-expanded={open}
        aria-controls="links"
        onClick={() => setOpen(!open)}
      >
        <i />
      </button>
      <nav id="links">
        {profile.navigation.map(([id, label]) => (
          <Link
            href={"/" + id + "/"}
            aria-current={active === id ? "page" : undefined}
            key={id}
            onClick={() => setOpen(false)}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
