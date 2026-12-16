import type { ReactNode } from "react";
import { Header } from "./Header";
import { Contact, Footer } from "./Contact";
import { profile } from "../data/profile";
export function Inside({ id, children }: { id: string; children: ReactNode }) {
  return (
    <>
      <Header active={id} />
      <main id="top" className={"inside " + id + "Index"}>
        {children}
      </main>
      <footer className="outro" id="start">
        <p className="available">Открыты для сотрудничества</p>
        <h2>Начнём с разговора?</h2>
        <p>
          Напишите, для кого вы делаете проект и что хотите изменить. Вместе
          определим первый шаг.
        </p>
        <Contact large />
        <Footer />
      </footer>
    </>
  );
}
export function Intro({
  id,
  lead,
  art,
  title,
}: {
  id: string;
  lead: string;
  art?: string;
  title?: ReactNode;
}) {
  const number = profile.navigation.findIndex(([slug]) => slug === id);
  const label = profile.navigation[number][1];
  return (
    <div className={"intro" + (art ? " sculpture" : "")}>
      <div>
        <div className="micro">
          0{number + 1}　 /　 {title ? label : "ТАКТ"}
        </div>
        <h1>
          {title || label}
          <em>.</em>
        </h1>
        <p>{lead}</p>
      </div>
      {art && <img src={"/art/" + art + ".webp"} alt="" fetchPriority="high" />}
    </div>
  );
}
