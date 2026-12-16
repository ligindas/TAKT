const assert = require("node:assert/strict");
const pw = require("playwright");
const engine = process.argv[2] || "chromium";
const base = process.env.URL || "http://127.0.0.1:4189/";
(async () => {
  const browser = await pw[engine].launch();
  try {
    const sizes = process.env.WIDE
      ? [
          [320, 568],
          [375, 812],
          [390, 844],
          [430, 932],
          [720, 900],
          [768, 1024],
          [1024, 768],
          [1280, 720],
          [1440, 900],
          [1920, 1080],
        ]
      : [
          [390, 844],
          [1440, 900],
        ];
    const errors = [];
    for (const [width, height] of sizes) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
        deviceScaleFactor: process.env.SMALL ? (width > 760 ? 0.3 : 0.54) : 1,
      });
      page.setDefaultTimeout(15000);
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()]);
      });
      for (const slug of ["cipher", "ligmusic", "liglens"]) {
        const root = base + slug + "/";
        const result = await page.goto(root);
        assert.equal(result.status(), 200);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images].map((img) => {
              img.loading = "eager";
              return img.decode();
            }),
          );
        });
        assert.equal(await page.locator("h1").count(), 1);
        const problems = await page.evaluate(() => {
          const bad = [];
          if (document.documentElement.scrollWidth > innerWidth)
            bad.push("overflow");
          for (const a of document.links)
            if (
              a.hash
                ? !document.querySelector(a.hash)
                : !a.pathname.includes("/downloads/")
            )
              bad.push(a.href);
          for (const el of document.querySelectorAll(
            "h1,h2,p,button,a,.b,.tag,.play,.player",
          )) {
            const box = el.getBoundingClientRect();
            if (
              (box.left < -2 && el.tagName !== "H1") ||
              box.right > innerWidth + 3
            )
              bad.push([el.className || el.tagName, box.left, box.right]);
          }
          return bad;
        });
        if (problems.length) errors.push([width, slug, problems]);
        if (process.env.SHOTS)
          await page.screenshot({
            path: process.env.SHOTS + "/" + slug + "-" + width + ".png",
            fullPage: true,
          });
        if (![390, 1440].includes(width)) continue;
        if (slug === "cipher") {
          await page.click(".pill");
          await page.click(".down");
          await page.click(".love");
          assert.equal(
            await page.getAttribute(".love", "aria-pressed"),
            "false",
          );
          await page.click(".love");
          assert.equal(
            await page.getAttribute(".love", "aria-pressed"),
            "true",
          );
        }
        if (slug === "liglens") {
          for (const i of [1, 2, 0]) {
            await page.click(".shot");
            await page.waitForFunction(
              (i) =>
                document
                  .querySelectorAll(".frames img")
                  [i].classList.contains("active"),
              i,
            );
          }
          await page.click(".hero .cta");
        }
        if (slug === "ligmusic") {
          assert.equal(
            await page.locator("audio").evaluate((a) => a.paused),
            true,
          );
          for (const button of [".play", ".next", ".track[data-song=rain]"]) {
            await page.click(button);
            const i = [".play", ".next", ".track[data-song=rain]"].indexOf(
              button,
            );
            await page.waitForFunction((i) => {
              const a = document.querySelector("audio");
              return (
                !a.paused &&
                a.currentTime > 0.08 &&
                a.currentSrc.endsWith(["violet.wav", "neon.wav", "rain.wav"][i])
              );
            }, i);
            assert.equal(
              await page.locator(".track").nth(i).getAttribute("aria-pressed"),
              "true",
            );
            await page.click(".play");
            await page.waitForFunction(
              () => document.querySelector("audio").paused,
            );
          }
        }
        await page.click("footer a");
        await page.waitForFunction(() => scrollY < 2);
      }
      console.log(engine, width, "done");
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
