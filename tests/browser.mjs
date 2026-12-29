import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 650 },
  });
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  for (const p of [page, phone]) {
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(13000);
  }
  const url = process.env.GAME_URL || "http://localhost:5173";
  await page.goto(url);
  await page.waitForFunction(
    () => document.querySelector("#code")?.textContent.length === 6,
  );
  await page.waitForTimeout(1000);
  assert.equal(await page.textContent("#quality"), "Auto 540p");
  await page.screenshot({ path: "/tmp/lobby.jpg" });
  for (const height of [720, 540, 432, 540]) {
    await page.click("#quality");
    await page.waitForFunction(
      (h) => document.querySelector("body>canvas").height === h,
      height,
    );
  }
  assert.equal(await page.textContent("#quality"), "Auto 540p");
  await page.waitForFunction(
    () => document.querySelector("#audio").dataset.music === "true",
  );
  const code = await page.innerText("#code");
  await phone.goto(url + "/controller?room=" + code);
  await phone.waitForFunction(() =>
    document.querySelector("#link")?.textContent.includes("Lobi"),
  );
  await phone.waitForSelector("#stick");
  await page.waitForFunction(
    () => document.querySelector("#connection").textContent === "HP siap",
  );
  assert.equal(await phone.locator("#sensor").count(), 0);
  await phone.tap("#audio");
  await page.waitForFunction(
    () => document.querySelector("#audio").textContent === "Suara OFF",
  );
  await phone.tap("#audio");
  await page.waitForFunction(
    () => document.querySelector("#audio").dataset.music === "true",
  );
  await phone.tap("#start");
  await page.waitForSelector("#hud", { state: "visible" });
  assert.equal(await page.isVisible("#lesson"), false);
  await phone.tap("#roar");
  await page.waitForFunction(() =>
    document.querySelector("#bonus").textContent.includes("dtk"),
  );
  await phone.waitForFunction(() => document.querySelector("#roar").disabled);
  console.log("Aum HP OK");
  await phone.screenshot({ path: "/tmp/pad.jpg" });
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.waitForTimeout(200);
  await phone.screenshot({ path: "/tmp/pad-wide.jpg" });
  const stick = await phone.locator("#stick").boundingBox();
  await phone.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
  await phone.mouse.down();
  await phone.mouse.move(stick.x + stick.width / 2, stick.y + 10);

  await page.waitForFunction(
    () => parseInt(document.querySelector("#speed").textContent) > 25,
  );
  await page.screenshot({ path: "/tmp/drive.jpg" });
  await phone.mouse.up();
  assert.equal(
    await phone.locator("#knob").evaluate((k) => k.style.transform),
    "",
  );
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.tap("#pause");
  await page.waitForSelector("#resume");
  console.log("Pairing, start, gas, pause OK");
  await page.click("#resume");
  await page.waitForTimeout(500);
  console.log(await page.locator("main").innerText());
  await page.waitForSelector("#hud", { state: "visible" });
  await phone.reload();
  await page.waitForSelector("#resume");
  await phone.waitForFunction(() =>
    document.querySelector("#link")?.textContent.includes("Jeda"),
  );
  await phone.waitForSelector("#stick");
  await page.waitForTimeout(750);
  await page.click("#resume");
  await page.waitForTimeout(500);
  console.log(await page.locator("main").innerText());
  await page.waitForSelector("#hud", { state: "visible" });
  await page.keyboard.press("Escape");
  await page.click("#quit");
  assert.ok(await page.innerText(".titlePrize"));
  await page.click("#retry");
  await page.waitForSelector("#hud", { state: "visible" });
  assert.equal(await page.innerText("#score"), "0");
  console.log("Reconnect, results, retry OK");
  await phone.close();
  await page.clock.install();
  await page.goto(url);
  await page.click("#learn");
  assert.ok(await page.isVisible("#lesson"));
  await page.click("#go");
  await page.waitForSelector("#hud", { state: "visible" });
  assert.equal(await page.isVisible("#lesson"), false);
  await page.clock.fastForward(121000);
  await page.waitForSelector("#retry");
  console.log("Deadline via virtual clock OK");
  await page.close();
  const tv = await browser.newPage();
  const pad = await browser.newPage({ hasTouch: true });
  await tv.addInitScript(() =>
    Object.defineProperty(window, "AudioContext", { value: undefined }),
  );
  await tv.goto(url);
  await tv.waitForFunction(
    () => document.querySelector("#code")?.textContent.length === 6,
  );
  await pad.goto(url + "/controller?room=" + (await tv.innerText("#code")));
  await pad.tap("#start");
  await pad.waitForFunction(
    () => document.querySelector("#audio").dataset.music === "true",
  );
  console.log("Music on phone when host audio unavailable OK");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
