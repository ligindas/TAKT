const assert = require("node:assert/strict"),
  fs = require("fs"),
  { chromium } = require("playwright");
const base = process.env.URL || "http://127.0.0.1:4189/";
(async () => {
  const b = await chromium.launch();
  try {
    const errors = [];
    for (const width of process.env.WIDE
      ? [390, 1440, 320, 768, 1024, 1920]
      : [390, 1440]) {
      const page = await b.newPage({
        viewport: { width, height: width < 740 ? 844 : 900 },
        reducedMotion: "reduce",
        deviceScaleFactor: width < 740 ? 0.48 : 0.29,
      });
      page.setDefaultTimeout(30000);
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()]);
      });
      const check = async (name) => {
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images].map((img) => {
              img.loading = "eager";
              return img.decode();
            }),
          );
        });
        const layout = await page.evaluate(() => [
          innerWidth,
          document.documentElement.scrollWidth,
        ]);
        if (layout[0] !== layout[1]) errors.push([name, ...layout]);
        if (process.env.SHOTS && [390, 1440].includes(width))
          await page.screenshot({
            path: process.env.SHOTS + "/" + name + width + ".png",
            fullPage: true,
          });
      };
      await page.goto(base);
      await check("home");
      for (const path of ["products", "services", "about", "works"]) {
        if (width <= 740) await page.click("#menu");
        await page.click('header nav a[href="/' + path + '/"]');
        await page.waitForURL(base + path + "/");
        await page.waitForSelector(
          'nav a[aria-current="page"][href="/' + path + '/"]',
          { state: "attached" },
        );
        await check(path);
        if (path === "services")
          assert.equal(await page.locator(".step").count(), 8);
      }
      await page.click(".workActions a:last-child", { strict: false });
      await page.waitForURL(base + "shum-zyoren/");
      await check("project");
      await page.click("header > a:first-child");
      await page.waitForURL(base);
      if (width === 390 || width === 1440) {
        await page.click(".go");
        await page.waitForURL(base + "about/#start");
        await page.waitForFunction(
          () =>
            document.querySelector("#start").getBoundingClientRect().top <
            innerHeight,
        );
      }
      console.log("pages", width, "ok");
      await page.close();
    }
    const p = await b.newPage();
    p.setDefaultTimeout(40000);
    for (const slug of ["cipher", "ligmusic", "liglens"]) {
      await p.goto(base + slug + "/");
      await p.click('header a[href="#download"]');
      const links = await p.locator("a[download]").all();
      assert(links.length > 0);
      for (const a of links) {
        const href = await a.getAttribute("href");
        const [dl] = await Promise.all([p.waitForEvent("download"), a.click()]);
        const path = await dl.path();
        assert.deepEqual(
          fs.readFileSync(path),
          fs.readFileSync("public/" + slug + "/" + href),
        );
        console.log("download", href);
      }
      if (slug === "cipher") {
        await p.click(".hero .try");
        await p.click(".reply");
        await p.fill("input", "Доброе утро!");
        await p.click("form button");
        assert.equal(await p.locator(".entry:last-child q").count(), 1);
        await p.click(".entry:last-child .heart");
        await p.click("#restart");
        assert.equal(await p.locator(".entry").count(), 3);
      }
      if (slug === "liglens") {
        await p.click(".choices .cta");
        for (let i = 0; i < 3; i++) await p.click("#action");
        assert(await p.locator("#frame").isVisible());
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(String(e).slice(0, 800));
  process.exitCode = 1;
});
