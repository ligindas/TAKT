const { chromium, webkit, firefox } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.URL || "http://127.0.0.1:4189/";
const engine = process.argv[2] || "chrome";
(async () => {
  const b = await (
    engine === "chrome" ? chromium : engine === "webkit" ? webkit : firefox
  ).launch();
  const errors = [];
  try {
    for (const width of [375, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: width === 375 ? 812 : 900 },
        reducedMotion: "reduce",
      });
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 200));
      });
      p.setDefaultTimeout(7500);
      const check = async () => {
        await p.evaluate(() => document.fonts.ready);
        assert.equal(
          await p.evaluate(() => document.body.scrollWidth),
          width,
          p.url(),
        );
      };
      await p.goto(url);
      await check();
      assert.equal(await p.locator(".live").count(), 0);
      assert.equal(
        await p.locator("header .telegram").getAttribute("href"),
        "https://t.me/Danil_Kolbasinco",
      );
      assert.equal(
        await p.getByText("GitHub").getAttribute("href"),
        "https://github.com/ligindas",
      );
      if (width === 375) {
        await p.click("#menu");
        await p.click('nav a[href="/products/"]');
        await p.waitForURL(url + "products/");
        await p.goto(url);
        await check();
      }
      assert.equal(await p.locator(".product h3").innerText(), "Cipher");
      for (const slug of ["cipher", "aureon", "aether", "dropssh"]) {
        assert.equal(
          await p.locator(".productLink").getAttribute("href"),
          "/" + slug + "/",
        );
        await p.locator(".stage img").evaluate((i) => i.decode());
        await p.click(".arrows button:last-child");
      }
      await p.getByRole("button", { name: "Aureon" }).click();
      assert.equal(await p.locator(".product h3").innerText(), "Aureon");
      assert.equal(
        await p.locator(".stage img").getAttribute("src"),
        "/aureon/art/icon.svg",
      );
      for (const el of await p.locator("summary").all()) {
        await el.click();
        const href = await p
          .locator("details[open] .telegram")
          .getAttribute("href");
        assert.ok(decodeURIComponent(href).includes(await el.innerText()));
      }
      await p.click('.bottom a:last-of-type[href="#top"]');
      assert.equal(new URL(p.url()).hash, "#top");
      for (const slug of [
        "cipher",
        "aureon",
        "aether",
        "gruzopotok",
        "shum-zyoren",
      ]) {
        let result = await p.goto(url + slug + "/");
        assert.equal(result.status(), 200);
        await check();
        assert.equal(await p.locator("h1").count(), 1);
        await p.locator("main img").evaluateAll((images) =>
          Promise.all(
            images.map((i) => {
              i.loading = "eager";
              return i.decode();
            }),
          ),
        );
        if (width === 375 && slug === "cipher")
          await p.screenshot({
            path: "review/" + engine + "-cipher.png",
            fullPage: true,
          });
      }
      console.log(engine, width, "OK", errors);
      await p.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
