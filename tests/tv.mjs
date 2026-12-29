import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 3840, height: 2160 },
  });
  await page.route("**/probe", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await page.goto("http://localhost:5173/probe");
  const result = await page.evaluate(async () => {
    const { view } = await import("/src/view.ts"),
      { Sim } = await import("/src/sim.ts");
    const sim = new Sim(),
      v = view(sim),
      r = v.renderer;
    const read = () => ({
      buffer: [r.domElement.width, r.domElement.height],
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      ...r.info.memory,
      programs: r.info.programs.length,
    });
    const rounds = [];
    for (let i = 0; i < 3; i++) {
      sim.restart();
      v.draw(true, 1 / 30);
      const stats = [];
      for (let j = 0; j < 240; j++) {
        sim.time = j / 60;
        sim.step({ x: 0, gas: true, boost: false, brake: false });
        if (j % 30 === 0) {
          v.draw(false, 0.5);
          stats.push(read());
        }
      }
      rounds.push({
        ...read(),
        maxCalls: Math.max(...stats.map((x) => x.calls)),
        score: sim.score.total,
      });
    }
    return rounds;
  });
  console.table(result);
  assert.deepEqual(result[1], result[2]);
  assert.equal(result[2].score, 800);
  if (!process.argv.includes("--baseline")) {
    assert.deepEqual(result[2].buffer, [960, 540]);
    assert.ok(result[2].maxCalls <= 40);
  }
} finally {
  await browser.close();
}
