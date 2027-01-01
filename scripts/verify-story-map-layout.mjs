import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import sharp from "sharp";

const chrome = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const viewports = [
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
  { name: "375x667", width: 375, height: 667 },
  { name: "360x780", width: 360, height: 780 },
  { name: "844x390", width: 844, height: 390 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1440x900", width: 1440, height: 900 },
];

const backgrounds = [
  [126, 176, 196], // map canvas
  [247, 239, 221], // portrait parchment
  [208, 200, 141], // flat olive gutter
];

function near(pixel, target, tolerance = 3) {
  return (
    Math.abs(pixel[0] - target[0]) <= tolerance &&
    Math.abs(pixel[1] - target[1]) <= tolerance &&
    Math.abs(pixel[2] - target[2]) <= tolerance
  );
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Map server did not start at ${url}`);
}

async function ensureServer() {
  if (process.env.MAP_BASE_URL) return { base: process.env.MAP_BASE_URL, stop: async () => {} };
  const port = process.env.MAP_LAYOUT_PORT ?? "3461";
  const base = `http://127.0.0.1:${port}`;
  try {
    const response = await fetch(`${base}/map`);
    if (response.ok) return { base, stop: async () => {} };
  } catch {
    // Start a server for this test run.
  }
  const child = spawn("npx", ["next", "dev", "-p", port], {
    cwd: process.cwd(),
    stdio: "ignore",
    env: process.env,
  });
  await waitForServer(`${base}/map`, 60000);
  return {
    base,
    stop: async () => {
      child.kill("SIGTERM");
    },
  };
}

function backgroundHits(image, stage, controls) {
  const hits = [];
  const { data, info } = image;
  for (let y = Math.ceil(stage.top) + 2; y < stage.bottom - 2; y += 4) {
    for (let x = Math.ceil(stage.left) + 2; x < stage.right - 2; x += 4) {
      if (controls.some((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) continue;
      const index = (y * info.width + x) * info.channels;
      const pixel = [data[index], data[index + 1], data[index + 2]];
      if (!backgrounds.some((target) => near(pixel, target))) continue;
      let flat = true;
      for (const [dx, dy] of [
        [6, 0],
        [-6, 0],
        [0, 6],
        [0, -6],
        [6, 6],
        [-6, -6],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= info.width || ny >= info.height) continue;
        const neighbor = (ny * info.width + nx) * info.channels;
        if (
          Math.abs(data[neighbor] - pixel[0]) > 6 ||
          Math.abs(data[neighbor + 1] - pixel[1]) > 6 ||
          Math.abs(data[neighbor + 2] - pixel[2]) > 6
        ) {
          flat = false;
          break;
        }
      }
      if (flat) hits.push({ x, y, pixel });
      if (hits.length >= 8) return hits;
    }
  }
  return hits;
}

const server = await ensureServer();
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const failures = [];
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await page.goto(`${server.base}/map`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForSelector(".story-map-page.is-map-ready .story-map-pin", { timeout: 30000 });
    const close = page.locator(".story-map-close");
    if (await close.count()) {
      await close.click();
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(900);
    const layout = await page.evaluate(() => {
      const stage = document.querySelector(".story-map-stage")?.getBoundingClientRect();
      const pins = [...document.querySelectorAll(".story-map-pin")].map((pin) => {
        const rect = pin.getBoundingClientRect();
        return { slug: pin.dataset.slug, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      });
      const controls = [...document.querySelectorAll(".story-map-title-card, .story-map-home, .story-map-hint, .story-map-fit, .story-map-tool, .story-map-credits-map, .story-map-credits-dock, .story-map-chip, .story-map-dock-lead")].flatMap((node) => {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return [];
        const rect = node.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return [];
        return [{ name: node.className, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }];
      });
      return {
        stage: stage ? { left: stage.left, top: stage.top, right: stage.right, bottom: stage.bottom } : null,
        pins,
        controls,
        scrollHeight: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    const shot = await page.screenshot({ type: "png" });
    const raw = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    await page.close();

    if (!layout.stage) {
      failures.push(`${viewport.name}: map frame missing`);
      continue;
    }
    if (layout.pins.length !== 35) failures.push(`${viewport.name}: expected 35 pins, found ${layout.pins.length}`);
    const philippi = layout.pins.find((pin) => pin.slug === "paul-and-silas-in-prison");
    if (!philippi) failures.push(`${viewport.name}: Philippi pin missing`);
    else {
      const pad = 4;
      const padded =
        philippi.left >= layout.stage.left + pad &&
        philippi.top >= layout.stage.top + pad &&
        philippi.right <= layout.stage.right - pad &&
        philippi.bottom <= layout.stage.bottom - pad;
      if (!padded) failures.push(`${viewport.name}: Philippi pin lacks edge padding`);
      if (philippi.right - philippi.left < 44 || philippi.bottom - philippi.top < 44) {
        failures.push(`${viewport.name}: Philippi pin is smaller than 44px`);
      }
    }
    for (let i = 0; i < layout.pins.length; i += 1) {
      for (let j = i + 1; j < layout.pins.length; j += 1) {
        const a = layout.pins[i];
        const b = layout.pins[j];
        const dx = (a.left + a.right) / 2 - (b.left + b.right) / 2;
        const dy = (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2;
        if (Math.hypot(dx, dy) < 44) {
          failures.push(`${viewport.name}: ${a.slug} and ${b.slug} are closer than 44px`);
        }
      }
    }
    for (const pin of layout.pins) {
      const inside =
        pin.left >= layout.stage.left - 1 &&
        pin.right <= layout.stage.right + 1 &&
        pin.top >= layout.stage.top - 1 &&
        pin.bottom <= layout.stage.bottom + 1 &&
        pin.left >= -1 &&
        pin.top >= -1 &&
        pin.right <= viewport.width + 1 &&
        pin.bottom <= viewport.height + 1;
      if (!inside) failures.push(`${viewport.name}: ${pin.slug} is outside the visible map`);
      const covered = layout.controls.find((control) => overlaps(pin, control));
      if (covered) failures.push(`${viewport.name}: ${pin.slug} sits under ${covered.name}`);
    }
    const hits = backgroundHits(raw, layout.stage, layout.controls);
    if (hits.length > 0) {
      failures.push(`${viewport.name}: page background shows inside the map frame at ${hits[0].x},${hits[0].y}`);
    }
    if (layout.scrollHeight > viewport.height + 1 || layout.scrollWidth > viewport.width + 1) {
      failures.push(`${viewport.name}: page scrolls`);
    }
  }
} finally {
  await browser.close();
  await server.stop();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`story map layout ok for ${viewports.map((viewport) => viewport.name).join(", ")}`);
