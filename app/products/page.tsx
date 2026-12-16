import { School } from "../../components/School";
import { Inside, Intro } from "../../components/Inside";
import { products } from "../../data/products";
import { Arrow } from "../../components/Symbols";
export const metadata = {
  title: "Продукты",
  description:
    "Откройте демочат Cipher, послушайте LigMusic и познакомьтесь с прототипом LigLens.",
};
const items = [
  [
    "Офлайн · Mac и браузер",
    "Скачайте нативную офлайн-сборку для Mac или откройте демо в браузере. Сообщения видны только на вашем устройстве.",
  ],
  [
    "Mac · 0.2.0",
    "Добавляйте локальные файлы и находки с Audius в общую очередь. На сайте можно послушать три трека из плеера.",
  ],
  [
    "Прототип · iOS",
    "Посмотрите, как устроены поиск очков, проверка заряда и галерея. Доступны интерактивное демо и сборка для симулятора iOS.",
  ],
  [
    "Mac · 1.2",
    "Выберите папку назначения один раз. В панели под стрелкой видно, как идёт передача и чем она закончилась.",
  ],
];
export default function ProductsIndex() {
  return (
    <Inside id="products">
      <Intro
        id="products"
        lead="Для общения, музыки, съёмки от первого лица и повседневной работы на Mac."
      />
      {products.map((p, i) => (
        <div key={p.slug} className={"spread " + p.slug}>
          <a
            href={"/" + p.slug + "/"}
            className="still"
            aria-label={"Открыть " + p.name}
          >
            <img
              src={
                p.slug === "dropssh" ? p.image : "/" + p.slug + "/art/hero.webp"
              }
              alt=""
            />
          </a>
          <div>
            <span className="micro">{items[i][0]}</span>
            <h2>{p.name}</h2>
            <p>{p.summary}</p>
            <p>{items[i][1]}</p>
            <a className="more" href={"/" + p.slug + "/"}>
              Сайт продукта <Arrow />
            </a>
          </div>
        </div>
      ))}
      <School />
    </Inside>
  );
}
