const frames = [...document.querySelectorAll(".frames img")];
const shutter = document.querySelector(".shot");
const frame = document.querySelector(".frames");
const focusMark = document.querySelector(".mark");
const statusText = document.querySelector('[role="status"]');
let current = 0;

// Follow the camera in the cover crop, including portrait screens.
function positionMark() {
  const { clientWidth: w, clientHeight: h } = frame;
  const scale = Math.max(w / 1586, h / 992);
  const portrait = matchMedia("(max-width:760px)").matches;
  const x = scale * 1002 + (w - 1586 * scale) * (portrait ? 0.54 : 0.5);
  const y = scale * 191 + (h - 992 * scale) * (portrait ? 0.5 : 0.38);
  focusMark.style.left = x + "px";
  focusMark.style.top = y + "px";
  focusMark.style.visibility =
    x > w - focusMark.clientWidth / 2 || y < focusMark.clientHeight / 2
      ? "hidden"
      : "visible";
}
new ResizeObserver(positionMark).observe(frame);
positionMark();
shutter.addEventListener("click", async () => {
  if (shutter.getAttribute("aria-busy") === "true") return;
  shutter.setAttribute("aria-busy", "true");
  const next = (current + 1) % frames.length;
  try {
    await frames[next].decode();
    frames[current].classList.remove("active");
    frames[current].setAttribute("aria-hidden", "true");
    frames[next].classList.add("active");
    frames[next].removeAttribute("aria-hidden");
    focusMark.classList.toggle("hidden", next !== 0);
    current = next;
    shutter.querySelector("span").textContent = "0" + (current + 1) + "　/　03";
    statusText.textContent = frames[current].alt;
  } catch {
    statusText.textContent = "Не удалось загрузить кадр. Попробуйте ещё раз.";
  } finally {
    shutter.removeAttribute("aria-busy");
  }
});
