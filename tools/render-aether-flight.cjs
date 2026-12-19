/*
 * Local Aether fallback renderer. Unlike the acceptance recordings, these
 * static assets are sampled from the original camera path at explicit times.
 * Run from the repository root with local Playwright and a browser executable.
 */
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const sharp = require("sharp");
const { chromium } = require("playwright");
const root = path.resolve("public");
const out = path.join(root, "aether/art/flight");
const template = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aether flight asset renderer</title>
<style>body{margin:0}.plate{position:fixed;inset:0}.plate canvas{width:100%;height:100%;display:block}</style>
<div class="plate"><canvas></canvas></div>
<script type="module">
import {mountFlight} from '/aether/flight-scene.js';
const field=document.querySelector('.plate'),canvas=field.firstElementChild;
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
if(!gl)throw Error('WebGL 2 is required to bake the fallback');
let seq=0,model=mountFlight(canvas,gl,field,state=>{window.frameState={...state,seq:++seq};},
  ()=>{throw Error('Lost renderer');},{raster:true});
window.plate={set:p=>model.camera(p,true),scene:url=>model.landscape(url)};
model.camera(0,true);
</script>`;
const mime = {
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
};
const server = http.createServer((req, res) => {
  const uri = new URL(req.url, "http://127.0.0.1").pathname;
  if (uri === "/") {
    res.setHeader("content-type", "text/html;charset=utf-8");
    res.end(template);
    return;
  }
  const file = path.resolve(root, "." + uri);
  if (!file.startsWith(root + "/") || !fs.existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "content-type",
    mime[path.extname(file)] || "application/octet-stream",
  );
  fs.createReadStream(file).pipe(res);
});
server.listen(0, "127.0.0.1", async () => {
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    });
    fs.mkdirSync(out, { recursive: true });
    const url = "http://127.0.0.1:" + server.address().port;
    // Overscan horizontally so cover preserves the same vertical focal length
    // across each aspect family. Use dedicated artwork for portrait screens.
    for (const [prefix, width, height, storageWidth] of [
      ["wide", 1640, 840, 1500],
      ["phone", 680, 1200, 664],
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(url);
      await page.waitForFunction(
        () => window.plate && window.frameState?.samples,
      );
      let posterBuffer;
      for (const scene of ["trail", "lake"]) {
        const source = "/aether/art/" + scene + (prefix === "phone" ? "-portrait" : "") + ".webp";
        await page.evaluate(src => window.plate.scene(src), source);
        await page.waitForFunction(src => window.frameState?.source?.endsWith(src), source);
        for (let i = scene === "lake" ? 4 : 0; i < 19; i++) {
          const progress = (0.728 * i) / 18;
          const previous = await page.evaluate((p) => {
            const before = window.frameState.seq;
            window.plate.set(p);
            return before;
          }, progress);
          await page.waitForFunction(
            ({ p, before }) =>
              window.frameState?.seq > before &&
              Math.abs(window.frameState.p - p) < 0.00001,
            { p: progress, before: previous },
          );
          const png = await page
            .locator("canvas")
            .evaluate((canvas) => canvas.toDataURL("image/png").split(",")[1]);
          const frame = Buffer.from(png, "base64");
          const name =
            prefix +
            "-" +
            (scene === "lake" ? "lake-" : "") +
            String(i).padStart(2, "0") +
            ".webp";
          await sharp(frame)
            .resize(storageWidth)
            .webp({ quality: 84, effort: 5 })
            .toFile(path.join(out, name));
          if (i === 0 && scene === "trail") posterBuffer = frame;
        }
      }
      await sharp(posterBuffer)
        .webp({ quality: 89, effort: 5 })
        .toFile(path.join(out, "start-" + prefix + ".webp"));
      if (errors.length) throw Error(errors.join("\n"));
      await page.close();
      console.log(prefix, "19 base frames, 15 lake frames, hero poster");
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
