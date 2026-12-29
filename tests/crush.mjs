import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 400 },
  });
  await page.route("**/crush-demo", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<body style='margin:0'></body>",
    }),
  );
  await page.goto("http://localhost:5173/crush-demo");
  await page.evaluate(async () => {
    const { sedan } = await import("/src/sedan.ts");
    const { default: unused, ...T } =
      await import("/node_modules/three/build/three.module.js");
    const r = new T.WebGLRenderer({ antialias: true }),
      scene = new T.Scene();
    r.setSize(1200, 400);
    document.body.append(r.domElement);
    scene.background = new T.Color(0x211334);
    const cam = new T.OrthographicCamera(-8, 8, 2.67, -2.67, 0.1, 100);
    cam.position.set(0, 5, 16);
    cam.lookAt(0, 0.65, 0);
    const sun = new T.DirectionalLight(0xffefff, 2.1);
    sun.position.set(3, 7, 5);
    scene.add(sun, new T.HemisphereLight(0xffffff, 0xe1bbff, 1.9));
    for (let i = 0; i < 3; i++) {
      const c = sedan(0);
      c.deform(i, 1);
      c.mesh.position.x = 5.25 * (i - 1);
      c.mesh.rotation.y = -0.49;
      scene.add(c.mesh);
    }
    r.render(scene, cam);
  });
  await page.screenshot({ path: "preview/lindasan.png" });
} finally {
  await browser.close();
}
