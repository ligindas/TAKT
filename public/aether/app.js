const en = document.documentElement.lang === "en";
const word = en
  ? {
      photo: "Photo",
      added: "Photo added to the gallery.",
      error: "The picture could not load. Try again.",
      cleared: "Gallery cleared.",
    }
  : {
      photo: "Кадр",
      added: "Кадр добавлен в галерею.",
      error: "Кадр не загрузился. Повторите попытку.",
      cleared: "Галерея очищена.",
    };

const art = new URL("./art/", import.meta.url).href;
const flight = document.querySelector(".flight");
const stage = flight.querySelector(".flight-pin");
const print = new Image();
print.alt = "";
print.className = "shot-print";
print.hidden = true;
stage.append(print);
const mast = document.querySelector(".mast");
const field = flight.querySelector(".flight-field");
const canvas = flight.querySelector("canvas");
const still = flight.querySelector(".flight-still");
const frames = flight.querySelector(".flight-sequence");
const world = flight.querySelector(".flight-world");
const tools = flight.querySelector(".flight-tools");
const finderOverlay = flight.querySelector(".flight-viewfinder");
const availableActions = flight.querySelector(".flight-actions");
const inspect = flight.querySelector(".flight-inspect");
const manualButtons = [...inspect.querySelectorAll("[data-view]")];
const turn = inspect.querySelector(".turn");
const scale = inspect.querySelector(".scale");
const launch = tools.querySelector(".launch");
const leave = inspect.querySelector(".flight-exit");
// An already cached page can predate the optional reset button.
const reset = inspect.querySelector(".flight-reset");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const cueLayer = flight.querySelector(".flight-cues");
// Older cached HTML or CSS must keep the original scene and finder usable.
const cueReady =
  cueLayer &&
  getComputedStyle(cueLayer).getPropertyValue("--aether-cue-sheet").trim() ===
    "1";
const cues = cueReady
  ? [
      [
        cueLayer.querySelector('[data-flight-cue="rim"]'),
        0.317,
        0.349,
        0.418,
        0.478,
      ],
      [
        cueLayer.querySelector('[data-flight-cue="view"]'),
        0.572,
        0.618,
        0.752,
        0.817,
      ],
    ].filter(([line]) => line)
  : [];
const poses = [
  { yaw: 0.57, zoom: 1, center: [0, 0.13, -0.58] },
  { yaw: 1.1, zoom: 1.09, center: [0.29, 0.04, -1.05] },
  { yaw: 0.64, zoom: 2.6, center: [1.55, 0.29, 0.125] },
];
const near = new Map();
let renderer = null,
  loading = false,
  didFail = false,
  visible = true,
  destroyed = false;
let p = 0,
  target = 0,
  queued = 0,
  manual = false,
  manualIndex = 0,
  selectedScene = "trail";
let frameTicket = 0,
  lastFrame = "",
  first = true;
const clamp = (x) => Math.min(1, Math.max(0, x));
let lastLayout = null;
const runway = document.querySelector(".approach");
const chapters = [...document.querySelectorAll("#gallery, #features, #development, #download, .support")];
const approach = [[0,0],[.22,.303],[.28,.355],[.491,.412],[.62,.601],[.656,.624],[.872,.747],[.94,.889],[1,1]];
function opticalPosition(raw) {
  const idx=approach.findIndex(([end])=>raw<=end);
  if(idx===0)return 0;
  const [a,u]=approach[idx-1], [b,v]=approach[idx];
  return u+(v-u)*(raw-a)/(b-a);
}
function returnPosition(){
  const h=stage.clientHeight;
  const [g,f,d,l,end]=chapters.map(e=>e.getBoundingClientRect().top);
  const y=[g-h,g,f,d,l,end];
  let step=1;
  for(let i=0;i<5;i++){
    if(y[i]>=0)break;
    step=i+1+clamp(-y[i]/Math.max(1,y[i+1]-y[i]));
  }
  return step;
}
function measureFlight() {
  const box = flight.getBoundingClientRect();
  return {
    width: innerWidth,
    height: innerHeight,
    progressPx: -box.top,
    travel: Math.max(1, runway?.offsetHeight ?? flight.offsetHeight - stage.offsetHeight),
    end: box.bottom,
    mastEnd: mast.getBoundingClientRect().bottom,
    finderAvailable: !finderOverlay.hidden && !finderOverlay.inert,
  };
}
function pathState() {
  let layout = measureFlight();
  const old = lastLayout;
  let resized = false;
  if (
    old &&
    !reduced.matches &&
    (layout.width !== old.width || layout.height !== old.height) &&
    Math.abs(layout.travel - old.travel) > 1 &&
    Math.abs(layout.progressPx - old.progressPx) <= 8 &&
    old.progressPx > 0 &&
    (old.progressPx <= old.travel + 1 ||
      (old.end > old.mastEnd + 52 && old.finderAvailable))
  ) {
    // The same document pixel means a different place in a shorter viewport.
    // Keep the optical position, or the end of the flight if its finder was
    // still available. Respect a scroll or deep-link navigation that already
    // moved the document instead of forcing the previous position back.
    const start = scrollY - layout.progressPx;
    const at = clamp(old.progressPx / old.travel);
    scrollTo({ top: start + layout.travel * at, behavior: "instant" });
    layout = measureFlight();
    resized = true;
  }
  lastLayout = layout;
  const raw=clamp(layout.progressPx/layout.travel);
  const progress=raw===1 && runway ? returnPosition() : opticalPosition(raw);
  return {progress,resized};
}
const portraitArt = matchMedia("(max-aspect-ratio: 4/5)");
const sourceFor = scene => art+scene+(portraitArt.matches ? "-portrait" : "")+".webp";
const sceneAsset = () => sourceFor(selectedScene);

function placeControls(layer, box, show) {
  layer.hidden = !show;
  // Its pinned frame can still be partly on screen after the flight. Retain
  // the actual action until its panel approaches the mast, then remove the
  // whole layer from paint, pointer interaction and keyboard navigation.
  const behindMast =
    show &&
    box.getBoundingClientRect().top <
      (lastLayout?.mastEnd ?? mast.getBoundingClientRect().bottom) + 4;
  layer.toggleAttribute("data-occluded", behindMast);
  layer.inert = !show || behindMast;
  if (
    layer === finderOverlay &&
    lastLayout?.width === innerWidth &&
    lastLayout.height === innerHeight
  )
    lastLayout.finderAvailable = !layer.inert;
}
function soften(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
function paintFlightType(progress, hasPicture) {
  if (!cues.length) return;
  flight.dataset.flightProgress = progress.toFixed(5);
  const stillInFlight =
    visible && (!lastLayout || lastLayout.progressPx < lastLayout.travel);
  const canShow = hasPicture && stillInFlight && !manual && !reduced.matches;
  let shown = false;
  for (const [line, start, read, leave, end] of cues) {
    const active = canShow && progress > start && progress < end;
    if (line.hidden === active) line.hidden = !active;
    if (!active) continue;
    shown = true;
    line.dataset.cuePhase =
      progress < read ? "enter" : progress < leave ? "read" : "leave";
    line.style.setProperty(
      "--cue-in",
      soften((progress - start) / (read - start)).toFixed(4),
    );
    line.style.setProperty(
      "--cue-out",
      soften((progress - leave) / (end - leave)).toFixed(4),
    );
  }
  if (cueLayer.hidden === shown) cueLayer.hidden = !shown;
}
function presented(progress, showingWorld) {
  if(runway) {
    print.hidden = manual || reduced.matches || !print.hasAttribute("src") || progress<=1.075 || progress>=1.68;
    if (!print.hidden) {
      const t=soften((progress-1.075)/.605);
      print.style.transform="perspective(1200px) translate3d("+t*19+"%,"+(-10*t)+"%,"+(-1800*t)+"px) rotateZ("+(-6*t)+"deg)";
      print.style.opacity=String(soften(t*9)*soften((1-t)*3));
    }
    flight.style.setProperty("--tilt", (clamp((progress-2)/2)*2-1).toFixed(3));
    flight.dataset.returning=String(progress>1.02);
  }
  const section = manual
    ? "manual"
    : progress < 0.24
      ? "title"
      : progress < 0.883
        ? "past-title"
        : progress>1.075 ? "return" : "viewfinder";
  if (flight.dataset.story !== section) flight.dataset.story = section;
  const textExit = manual ? 1 : clamp((progress - 0.06) / 0.22);
  flight.style.setProperty("--camera-copy", textExit.toFixed(3));
  flight.dataset.world = String(showingWorld && !manual);
  world.hidden = !showingWorld || manual;
  paintFlightType(
    progress,
    showingWorld || !frames.hidden || flight.dataset.render === "webgl",
  );
  placeControls(finderOverlay, availableActions, section === "viewfinder");
  const stayVisible = !manual && progress < 0.14;
  tools.hidden = !stayVisible;
}
function fallbackFrame(progress) {
  const mobile = field.clientWidth <= field.clientHeight;
  const prefix = mobile ? "phone" : "wide";
  if (reduced.matches && !manual) {
    frames.hidden = true;
    return;
  }
  if(progress>1.16 && !manual){
    presented(progress,false);
    const plate=progress<2.6?"camera":progress<4.2?"side":"front";
    const source=art+"optics-"+plate+".webp";
    if(lastFrame!==source){
      ++frameTicket;
      lastFrame=source;
      frames.src=source;
    }
    frames.hidden=false;
    return;
  }
  if (progress >= 0.735 && !manual) {
    presented(progress, true);
    return;
  }
  const index = Math.min(18, Math.round((progress / 0.728) * 18));
  const file = manual
    ? art + "optics-" + ["front", "side", "camera"][manualIndex] + ".webp"
    : art +
      "flight/" +
      prefix +
      "-" +
      (selectedScene === "lake" && index >= 4 ? "lake-" : "") +
      index.toString().padStart(2, "0") +
      ".webp";
  if (lastFrame === file) return;
  lastFrame = file;
  const ticket = ++frameTicket;
  let task = near.get(file);
  if (!task) {
    const image = new Image();
    image.src = file;
    task = image.decode().then(
      () => image.src,
      () => null,
    );
    if (near.size >= 7) near.delete(near.keys().next().value);
    near.set(file, task);
  }
  void task.then((src) => {
    if (ticket !== frameTicket || !src || renderer || destroyed) return;
    frames.src = src;
    frames.hidden = false;
    paintFlightType(p, true);
  });
}
function manualPose() {
  turn.disabled = scale.disabled = !renderer;
  if (reset) reset.hidden = !renderer;
  const authored = poses[manualIndex];
  const yaw = authored.yaw + (Number(turn.value) * Math.PI) / 180;
  const zoom = (authored.zoom * Number(scale.value)) / 100;
  const pose = { ...authored, yaw, zoom };
  turn.setAttribute("aria-valuetext", turn.value + "°");
  scale.setAttribute("aria-valuetext", scale.value + "%");
  if (renderer) renderer.manual(pose);
  else fallbackFrame(p);
}
function tick(snap = false) {
  const state = pathState();
  target = reduced.matches ? 0 : state.progress;
  if (manual && target>.2) return exitManual();
  if (manual) placeControls(inspect, inspect, true);
  // Anchor jumps update layout before the next animated frame arrives.
  if (state.progress >= 1 && cueLayer && !cueLayer.hidden)
    paintFlightType(p, false);
  if (!visible) {
    paintFlightType(target, false);
    placeControls(finderOverlay, availableActions, false);
    return;
  }
  if (renderer && !manual && !reduced.matches) {
    if (flight.dataset.story === "viewfinder")
      placeControls(finderOverlay, availableActions, true);
    renderer.camera(target, snap || state.resized);
  } else if (!renderer || reduced.matches) {
    p = target;
    presented(p, p >= 0.735 && !reduced.matches);
    if (!renderer && (didFail || (loading && p > 0.015))) fallbackFrame(p);
  }
}
function queue() {
  if (queued) return;
  queued = requestAnimationFrame(() => {
    queued = 0;
    tick();
  });
}
function unable() {
  const last = renderer;
  renderer = null;
  didFail = true;
  last?.dispose();
  flight.dataset.render = "frames";
  lastFrame = "";
  if (manual) manualPose();
  tick(true);
}
async function load(force = false) {
  if (
    loading ||
    renderer ||
    destroyed ||
    (!force && (reduced.matches || didFail))
  )
    return;
  loading = true;
  try {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) {
      unable();
      return;
    }
    const { mountFlight } = await import("./flight-scene.js?v=6");
    if (destroyed || (!force && reduced.matches)) return;
    renderer = mountFlight(
      canvas,
      gl,
      field,
      (state) => {
        p = state.p;
        flight.dataset.render = "webgl";
        frames.hidden = true;
        presented(p, state.world);
        if (first) {
          first = false;
          flight.dataset.firstFrame = "ready";
        }
      },
      unable,
    );
    renderer.landscape(sceneAsset());
    renderer.camera(target, true);
    renderer.visibility(visible);
    if (manual) manualPose();
  } catch {
    unable();
  } finally {
    loading = false;
  }
}
function fitMode() {
  flight.classList.toggle("running", !reduced.matches);
  if (!reduced.matches) void load();
  else if (!manual) {
    renderer?.visibility(false);
    flight.dataset.render = "poster";
  }
  if (renderer) renderer.visibility(visible && (!reduced.matches || manual));
  tick(true);
}
function enterManual() {
  manual = true;
  placeControls(inspect, inspect, true);
  tools.hidden = true;
  manualPose();
  presented(p, false);
  if (!renderer && !didFail) void load(true);
  if (renderer) renderer.visibility(visible);
  (turn.disabled ? manualButtons[manualIndex] : turn).focus({
    preventScroll: true,
  });
}
function exitManual() {
  manual = false;
  placeControls(inspect, inspect, false);
  lastFrame = "";
  frames.hidden = true;
  renderer?.manual(null);
  if (renderer && reduced.matches) {
    renderer.visibility(false);
    flight.dataset.render = "poster";
  }
  tick(true);
  presented(target, target >= 0.735 && !reduced.matches);
  const focus = tools.hidden ? mast.querySelector(".identity") : launch;
  focus?.focus({ preventScroll: true });
}
function resetManual() {
  turn.value = "0";
  scale.value = "100";
  lastFrame = "";
  manualPose();
}
launch.addEventListener("click", enterManual);
leave.addEventListener("click", exitManual);
reset?.addEventListener("click", resetManual);
for (const button of manualButtons) {
  button.addEventListener("click", () => {
    if (!manual) return;
    manualIndex = Number(button.dataset.view);
    manualButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b === button)),
    );
    resetManual();
  });
}
turn.addEventListener("input", manualPose);
scale.addEventListener("input", manualPose);
let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!manual || e.button !== 0) return;
  drag = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    angle: Number(turn.value),
    active: false,
  };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.active) {
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
      drag = null;
      return;
    }
    if (Math.abs(dx) < 9) return;
    drag.active = true;
    canvas.setPointerCapture(e.pointerId);
  }
  turn.value = String(
    Math.max(-62, Math.min(62, Math.round(drag.angle + dx * 0.38))),
  );
  manualPose();
});
for (const evt of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(evt, () => {
    drag = null;
  });
const observer = new IntersectionObserver(([event]) => {
  visible = event.isIntersecting;
  renderer?.visibility(visible && (!reduced.matches || manual));
  if (visible) {
    tick(true);
    if (!renderer && !didFail) void load();
  }
});
observer.observe(stage);
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue, { passive: true });
reduced.addEventListener("change", fitMode);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    tick(true);
    queue();
  }
});
let restorations=0;
canvas.addEventListener("webglcontextrestored", () => {
  if (restorations++ >= 1) return;
  didFail = false;
  void load(manual);
});
addEventListener("pageshow", () => tick(true));
addEventListener("pagehide", (e) => {
  if (e.persisted) return;
  destroyed = true;
  observer.disconnect();
  renderer?.dispose();
});
fitMode();

// No webcam, permissions, upload or session identifier: sample shots are cropped locally.
const gallery = document.querySelector(".samples");
const panel = document.querySelector(".finder-controls");
const finder = document.querySelector(".finder");
const image = finder.querySelector("img");
const picker = [...panel.querySelectorAll("[data-scene]")];
const filmButtons = [...availableActions.querySelectorAll("[data-film-scene]")];
const filmShutter = availableActions.querySelector(".flight-shutter");
const filmStatus = availableActions.querySelector(".flight-status");
const latest = availableActions.querySelector(".flight-last");
const shutter = panel.querySelector(".shutter");
const strip = gallery.querySelector(".photo-strip");
const empty = gallery.querySelector(".gallery-empty");
const clear = gallery.querySelector(".clear");
const details = gallery.querySelector("dialog");
const feedback = gallery.querySelector("[role=status]");
let selected = picker[0];
let action = 0,
  counter = 0;
panel.hidden = false;
gallery.hidden = false;

async function chooseScene(button) {
  const ticket = ++action,
    scene = button.dataset.scene;
  if (!["trail", "lake"].includes(scene)) return;
  const src = sourceFor(scene);
  shutter.disabled = true;
  filmShutter.disabled = true;
  feedback.textContent = "";
  try {
    const next = new Image();
    next.crossOrigin = "anonymous";
    next.src = src;
    await next.decode();
    if (ticket !== action) return;
    for (const img of [image,world]){
      const source=img.closest("picture")?.querySelector("source");
      if(source)source.srcset=art+scene+"-portrait.webp";
      img.src=art+scene+".webp";
    }
    image.alt = button.textContent;
    selected = button;
    selectedScene = scene;

    renderer?.landscape(src);
    filmButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filmScene === scene)),
    );
    lastFrame = "";
    if (!renderer && (didFail || (loading && p > 0.015))) fallbackFrame(p);
    picker.forEach((item) =>
      item.setAttribute("aria-pressed", String(item === selected)),
    );
  } catch {
    if (ticket === action) feedback.textContent = filmStatus.textContent = word.error;
  } finally {
    if (ticket === action) {
      shutter.disabled = false;
      filmShutter.disabled = false;
    }
  }
}
portraitArt.addEventListener("change",()=>void chooseScene(selected));
for (const button of picker)
  button.addEventListener("click", () => void chooseScene(button));
for (const button of filmButtons)
  button.addEventListener("click", () => {
    const item = picker.find(
      (option) => option.dataset.scene === button.dataset.filmScene,
    );
    if (item) void chooseScene(item);
  });

async function takeShot(fromFilm = false) {
  if (shutter.disabled) return;
  counter++;
  const shotNo = counter,
    which = selected;
  try {
    await image.decode();
    if (counter !== shotNo || selected !== which) return;
    const frame = document.createElement("canvas");
    const visible = fromFilm ? field : finder;
    const visibleAspect = visible.clientWidth / visible.clientHeight;
    if (!Number.isFinite(visibleAspect) || visibleAspect <= 0)
      throw new Error("Unavailable viewfinder dimensions");
    // Keep portrait proportions without allowing tall displays to allocate an
    // arbitrarily large capture. Reduce width, not the shape of the result.
    frame.width = Math.max(1, Math.min(image.naturalWidth, 1920, Math.round(Math.min(2048,image.naturalHeight) * visibleAspect)));
    frame.height = Math.max(1, Math.round(frame.width / visibleAspect));
    const w = Math.min(image.naturalWidth, image.naturalHeight * visibleAspect);
    const h = Math.min(image.naturalHeight, image.naturalWidth / visibleAspect);
    frame
      .getContext("2d")
      .drawImage(
        image,
        (image.naturalWidth - w) / 2,
        (image.naturalHeight - h) * (fromFilm ? 0.5 : 0.49),
        w,
        h,
        0,
        0,
        frame.width,
        frame.height,
      );
    const source = frame.toDataURL("image/webp", 0.93);
    const label =
      word.photo +
      " " +
      String(shotNo).padStart(2, "0") +
      " · " +
      which.textContent;
    const thumbnail = new Image();
    thumbnail.src = source;
    thumbnail.alt = "";
    thumbnail.width = frame.width;
    thumbnail.height = frame.height;
    const card = document.createElement("button");
    const text = document.createElement("span");
    text.textContent = label;
    card.type = "button";
    card.append(thumbnail, text);
    card.addEventListener("click", () => {
      details.querySelector("img").src = source;
      details.querySelector("p").textContent = label;
      details.showModal();
    });
    strip.prepend(card);
    while (strip.children.length > 6) strip.lastElementChild.remove();
    clear.hidden = false;
    empty.hidden = true;
    if (!reduced.matches) {
      finder.classList.remove("expose");
      requestAnimationFrame(() => finder.classList.add("expose"));
    }
    print.src = source;
    latest.src = source;
    latest.alt = label;
    latest.hidden = false;
    feedback.textContent = word.added + " " + label;
    filmStatus.textContent = feedback.textContent;
  } catch {
    if (counter === shotNo) feedback.textContent = word.error;
  }
}
shutter.addEventListener("click", () => void takeShot(false));
filmShutter.addEventListener("click", () => void takeShot(true));
clear.addEventListener("click", () => {
  counter++;
  strip.replaceChildren();
  print.hidden = true;
  print.removeAttribute("src");
  latest.hidden = true;
  latest.removeAttribute("src");
  filmStatus.textContent="";
  clear.hidden = true;
  empty.hidden = false;
  feedback.textContent = word.cleared;
  shutter.focus({ preventScroll: true });
});
details.addEventListener("close", () =>
  details.querySelector("img").removeAttribute("src"),
);
