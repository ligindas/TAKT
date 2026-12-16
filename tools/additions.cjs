const assert = require("node:assert/strict"),
  pw = require("playwright");
const base = process.env.URL || "http://127.0.0.1:4189/";
(async () => {
  const browser = await pw[process.argv[2] || "chromium"].launch();
  const errors = [];
  try {
    for (const width of process.env.WIDE
      ? [390, 1440, 320, 768, 1024, 1800]
      : [390, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: width < 600 ? 844 : 900 },
        hasTouch: width < 600,
        reducedMotion: "reduce",
        deviceScaleFactor: width > 900 ? 0.3 : 0.5,
      });
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()]);
      });
      page.setDefaultTimeout(20000);
      for (const slug of [
        "",
        "about",
        "products",
        "works",
        "freight",
        "coffee",
        "dropssh",
        "cipher",
        "services",
      ]) {
        const r = await page.goto(base + (slug ? slug + "/" : ""));
        assert.equal(r.status(), 200);
        await page.waitForLoadState("networkidle");
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images].map((img) => {
              img.loading = "eager";
              return img.decode();
            }),
          );
        });
        const dims = await page.evaluate(() => [
          innerWidth,
          document.documentElement.scrollWidth,
        ]);
        if (dims[0] !== dims[1]) errors.push([slug, ...dims]);
        if (process.env.SHOTS && [390, 1440].includes(width))
          await page.screenshot({
            path:
              process.env.SHOTS + "/new-" + (slug || "home") + width + ".png",
            fullPage: slug !== "services" && slug !== "freight",
          });
        if (![390, 1440].includes(width)) continue;
        if (!slug) {
          await page
            .getByRole("button", { name: "DropSSH", exact: true })
            .click();
          assert.equal(
            await page.getAttribute(".productLink", "href"),
            "/dropssh/",
          );
          assert.deepEqual(
            await page
              .locator(".case")
              .evaluateAll((all) => all.map((a) => a.getAttribute("href"))),
            ["/coffee/", "/freight/"],
          );
        }
        if (slug === "about") {
          assert.equal(await page.locator(".leaf h3").innerText(), "Разговор");
          await page.click(".turn button:last-child");
          assert.equal(await page.locator(".leaf h3").innerText(), "Прототип");
          await page.focus(".turn button:last-child");
          await page.keyboard.press("ArrowLeft");
          assert.equal(await page.locator(".leaf h3").innerText(), "Разговор");
          if (width < 600) {
            await page.locator(".deck").evaluate((el) => {
              for (const [type, key, x] of [
                ["touchstart", "touches", 220],
                ["touchend", "changedTouches", 50],
              ]) {
                const event = new Event(type, { bubbles: true });
                Object.defineProperty(event, key, {
                  value: [{ clientX: x, clientY: 75 }],
                });
                el.dispatchEvent(event);
              }
            });
            assert.equal(
              await page.locator(".leaf h3").innerText(),
              "Прототип",
            );
          }
        }
        if (slug === "works")
          assert.deepEqual(
            await page
              .locator(".poster")
              .evaluateAll((all) => all.map((a) => a.getAttribute("href"))),
            ["/coffee/", "/freight/"],
          );
        if (slug === "freight") {
          await page.locator(".prospect-company button").first().click();
          await page.waitForSelector('[role="dialog"]');
          await page.keyboard.press("Escape");
          await page
            .locator(width < 740 ? ".dock button" : "a[href='#crm']")
            .filter({ hasText: width < 740 ? "CRM" : "" })
            .first()
            .click();
          await page.waitForURL("**/#crm");
          await page
            .getByText("Открытые сделки", { exact: true })
            .first()
            .waitFor();
        }
        if (slug === "coffee") {
          for (let id of ["other", "bake", "coffee"]) {
            await page.click('[data-group="' + id + '"]');
            assert(await page.locator("dl#" + id).isVisible());
          }
        }
        if (slug === "dropssh")
          assert.equal(await page.locator('a[href$=".zip"]').count(), 2);
      }
      console.log("Checked", width);
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(String(e).slice(0, 800));
  process.exitCode = 1;
});
