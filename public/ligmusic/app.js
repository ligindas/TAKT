const audio = document.querySelector("audio");
const tracks = [...document.querySelectorAll(".track")];
const play = document.querySelector(".play");
const title = document.querySelector(".now");
const time = document.querySelector(".clock");
const message = document.querySelector('[role="status"]');
let current = 0;

function timestamp(seconds) {
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}
function tick() {
  const duration = tracks[current].querySelector(".time").textContent.slice(1);
  time.textContent = timestamp(audio.currentTime) + " / " + duration;
}
function update() {
  const playing = !audio.paused && !audio.ended;
  title.textContent = tracks[current].querySelector(".title").textContent;
  play.classList.toggle("playing", playing);
  play.querySelector(".action").textContent = playing
    ? "Пауза"
    : audio.currentTime > 0 && !audio.ended
      ? "Продолжить"
      : "Слушать фрагмент";
  tracks.forEach((track, i) => {
    const active = playing && i === current;
    track.classList.toggle("playing", active);
    track.setAttribute("aria-pressed", String(active));
  });
  tick();
}
async function toggle(index) {
  message.textContent = "";
  if (index === current && !audio.paused) {
    audio.pause();
    return;
  }
  if (index !== current || audio.error) {
    current = index;
    audio.src = "art/" + tracks[current].dataset.song + ".wav";
  }
  try {
    await audio.play();
  } catch (e) {
    if (e.name !== "AbortError")
      message.textContent = "Не удалось воспроизвести трек. Попробуй ещё раз.";
    update();
  }
}
play.addEventListener("click", () => toggle(current));
document
  .querySelector(".next")
  .addEventListener("click", () => toggle((current + 1) % tracks.length));
tracks.forEach((track, i) => track.addEventListener("click", () => toggle(i)));
for (const event of ["play", "pause", "ended", "loadedmetadata", "error"])
  audio.addEventListener(event, update);
audio.addEventListener("timeupdate", tick);
update();
