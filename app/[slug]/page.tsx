import { Motion } from "../../components/Motion";
import Link from "next/link";
import { Header } from "../../components/Header";
import { projects } from "../../data/projects";
import { Arrow } from "../../components/Symbols";
import { Contact } from "../../components/Contact";
import { notFound } from "next/navigation";
const entries = projects;
export function generateStaticParams() {
  return entries.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function current({ params }: Props) {
  const { slug } = await params;
  return entries.find((e) => e.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const entry = await current(props);
  return {
    title: entry.name,
    description: entry.summary,
    openGraph: {
      title: entry.name,
      description: entry.summary,
      images: [entry.image],
    },
  };
}
export default async function Detail(props: Props) {
  const entry = await current(props);

  const next = entries[(entries.indexOf(entry) + 1) % entries.length];
  return (
    <>
      <Motion />
      <Header active="works" />
      <main id="top" className={"story " + entry.theme + "Page"}>
        <div className="storyNav">
          <Link href="/works/">
            <Arrow direction="back" /> Работы
          </Link>
          <Contact />
        </div>
        <div className="storyLead">
          <div>
            <h1>{entry.name}</h1>
            <p>{entry.summary}</p>
            <a className="more" href={entry.site}>
              {entry.slug === "gruzopotok" ? "Открыть демо" : "Открыть сайт"}{" "}
              <Arrow />
            </a>
            {entry.slug === "gruzopotok" && (
              <a
                className="more sourceLink"
                href="https://github.com/DrMogger/SearchForCDEK"
              >
                GitHub <Arrow />
              </a>
            )}
          </div>
          <img className="screen" alt={entry.name} src={entry.image} />
        </div>
        <article>
          {entry.details.map(([title, text]) => (
            <div key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          ))}
        </article>
        <div className="storyNav">
          <Link href="/#top">ТАКТ</Link>
          <a href={"/" + next.slug + "/"}>
            {next.name} <Arrow direction="next" />
          </a>
        </div>
      </main>
    </>
  );
}
