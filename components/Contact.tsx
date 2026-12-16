"use client";
import { useState } from "react";
import { socials } from "../data/socials";
import { Arrow, Mark } from "./Symbols";
export function Contact({
  subject,
  large = false,
}: {
  subject?: string;
  large?: boolean;
}) {
  const text = subject
    ? "Здравствуйте! Хочу обсудить проект. Меня интересует направление «" +
      subject +
      "»."
    : "Здравствуйте! Хочу обсудить проект.";
  const className = large ? "telegram big" : "telegram";
  const content = (
    <>
      {large
        ? "Telegram"
        : subject
          ? "Обсудить в Telegram"
          : "Написать в Telegram"}{" "}
      <Arrow direction="up red" />
    </>
  );
  return (
    <a
      className={className}
      href={
        "https://t.me/" +
        socials.telegram +
        (subject ? "?text=" + encodeURIComponent(text) : "")
      }
    >
      {content}
    </a>
  );
}
export function Footer() {
  const [copy, setCopy] = useState("Email");
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(socials.email);
      setCopy("Скопировано");
      setTimeout(() => setCopy("Email"), 2000);
    } catch {
      setCopy(socials.email);
    }
  }
  return (
    <div className="bottom">
      <Mark />
      <span>
        {socials.github && <a href={socials.github}>GitHub</a>}
        {socials.email && (
          <button aria-live="polite" onClick={copyEmail}>
            {copy}
          </button>
        )}
      </span>
      <a href="#top">
        Наверх <Arrow direction="vertical" />
      </a>
    </div>
  );
}
