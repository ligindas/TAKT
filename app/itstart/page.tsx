import { Inside } from "../../components/Inside";
import { Contact } from "../../components/Contact";
export const metadata = {
  title: "ITSTART — онлайн-школа программирования",
  description:
    "Учим программированию на Python с нуля. Теория, задания и обратная связь.",
};
export default function Education() {
  return (
    <Inside id="about">
      <div className="school schoolIntro">
        <span className="micro">Онлайн-школа программирования</span>
        <h1>ITSTART</h1>
        <p>Будущее начинается с первой строки кода.</p>
        <Contact subject="Обучение в ITSTART" />
      </div>
      <div className="manifest">
        <h2>
          Сначала
          <br />
          попробуй<em>.</em>
        </h2>
        <div>
          <p>
            В нашей онлайн-школе можно начать с нуля. Разбираем короткий пример
            на Python, меняем его и смотрим, что получилось. Затем решаем задачу
            самостоятельно.
          </p>
          <p>
            В курсе 50 практических задач. Начинаем с вывода текста и
            вычислений, а затем переходим к строкам, условиям и циклам.
          </p>
        </div>
      </div>
      <div className="exercise">
        <span className="micro">Задание · Python</span>
        <h2>Что выведет программа?</h2>
        <pre>{'for i in range(1, 4):\n    print("★" * i)'}</pre>
        <details>
          <summary>
            Посмотреть ответ <span>↴</span>
          </summary>
          <pre>{"★\n★★\n★★★"}</pre>
          <p>
            Цикл перебирает числа 1, 2 и 3. На каждом шаге Python повторяет
            символ столько раз, сколько сейчас записано в i.
          </p>
        </details>
        <Contact subject="Занятия в ITSTART" />
      </div>
    </Inside>
  );
}
