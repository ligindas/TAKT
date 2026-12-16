import Link from "next/link";
import { Arrow } from "./Symbols";
export function School() {
  return (
    <Link href="/itstart/" className="school">
      <span className="micro">Онлайн-школа</span>
      <strong>ITSTART</strong>
      <span>
        Учимся программировать на практике.
        <br /> От первой строки до своих программ.
      </span>
      <span className="more">
        Познакомиться со школой <Arrow />
      </span>
    </Link>
  );
}
