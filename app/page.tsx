import { Motion } from "../components/Motion";
import Link from "next/link";
import { Header } from "../components/Header";
import { Arrow, Label } from "../components/Symbols";
import { Contact, Footer } from "../components/Contact";
import { Products } from "../components/Products";
import { Hero } from "../components/Hero";
import { services } from "../data/services";
import { projects } from "../data/projects";
import { profile } from "../data/profile";
export default function Home() {
  return (
    <>
      <Motion />
      <main>
        <div className="opening" id="top">
          <section className="hero">
            <Header />
            <Hero />
            <Link className="go available" href="/about/#start">
              Открыты для сотрудничества <Arrow direction="up red" />
            </Link>
          </section>
        </div>
        <section id="products">
          <Label>Наши продукты</Label>
          <Products />
          <Link className="more" href="/products/">
            Все продукты <Arrow />
          </Link>
        </section>
        <section id="works">
          <Label>Избранные работы</Label>
          <div className="works">
            {projects.map((work) => (
              <a href={work.site} className="case" key={work.slug}>
                <span
                  className={
                    "visual " + (work.theme === "packet" ? "packet" : "")
                  }
                >
                  <span className={work.theme === "cup" ? "cup" : ""}>
                    <img loading="lazy" alt="" src={work.cover} />
                  </span>
                </span>
                <span className="caption">
                  {work.name}
                  <Arrow />
                </span>
                <span className="desc">{work.summary}</span>
              </a>
            ))}
          </div>
          <Link className="more" href="/works/">
            Как мы делали эти проекты <Arrow />
          </Link>
        </section>
        <section id="services">
          <Label>Услуги</Label>
          {services.map(([title, text]) => (
            <details key={title} name="service">
              <summary>
                {title}
                <svg aria-hidden viewBox="0 0 24 24">
                  <path d="M2 12H22M12 2V22" />
                </svg>
              </summary>
              <div>
                <p>{text}</p>
                <Contact subject={title} />
              </div>
            </details>
          ))}
          <Link className="more" href="/services/">
            Подробнее об услугах <Arrow />
          </Link>
        </section>
        <section id="about">
          <div className="about">
            <img loading="lazy" src="/art/macro.webp" alt="" />
            <div>
              <h2>{profile.intro}</h2>
              {profile.bio.map((t) => (
                <p key={t}>{t}</p>
              ))}
              <Link className="more" href="/about/">
                Как мы работаем <Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <footer id="contacts">
        <div className="contact">
          <Contact large />
        </div>
        <Footer />
      </footer>
    </>
  );
}
