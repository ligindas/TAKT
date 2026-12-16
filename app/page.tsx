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
      <main>
        <section className="hero" id="top">
          <Header />
          <Hero />
          <Link className="go available" href="/about/#start">
            Открыты для сотрудничества <Arrow direction="up red" />
          </Link>
        </section>
        <section id="products">
          <Label n="01">Наши продукты</Label>
          <Products />
          <Link className="more" href="/products/">
            Все продукты <Arrow />
          </Link>
        </section>
        <section id="works">
          <Label n="02">Избранные работы</Label>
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
          <Label n="03">Услуги</Label>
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
          <Label n="04">Команда</Label>
          <div className="about">
            <img loading="lazy" src="/art/macro.webp" alt="" />
            <div>
              <h3>{profile.intro}</h3>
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
        <Label n="05">Контакты</Label>
        <div className="contact">
          <p>Начнём с разговора?</p>
          <Contact large />
        </div>
        <Footer />
      </footer>
    </>
  );
}
