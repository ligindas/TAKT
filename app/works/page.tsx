import { Inside, Intro } from "../../components/Inside";
import { Arrow } from "../../components/Symbols";
import { projects } from "../../data/projects";
import Link from "next/link";
export const metadata = {
  title: "Работы",
  description:
    "Истории создания сайта кофейни «Шум зёрен» и сервиса «Грузопоток».",
};
export default function Works() {
  return (
    <Inside id="works">
      <Intro
        id="works"
        title={
          <>
            Избранные
            <br />
            работы
          </>
        }
        lead="Два разных сценария. В одном человек выбирает кофе, в другом — компанию для следующего звонка."
      />
      {projects.map((p, i) => (
        <div className={"feature work-" + p.theme} key={p.slug}>
          <a className="poster" href={p.site} aria-label={p.name}>
            <img src={p.image} alt={p.summary} />
            {i === 1 && <img src={p.cover} alt="" />}
          </a>
          <div>
            <h2>{p.name}</h2>
            <div>
              <span className="micro">{p.summary}</span>
              <p>{p.details[0][1]}</p>
              <div className="workActions">
                <a className="more" href={p.site}>
                  Открыть сайт <Arrow />
                </a>
                <Link className="more" href={"/" + p.slug + "/"}>
                  О проекте <Arrow />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ))}
    </Inside>
  );
}
