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
      if (hits.length >= 24) return hits;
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
    const readLayout = () => page.evaluate(() => {
      const stage = document.querySelector(".story-map-stage")?.getBoundingClientRect();
      const visible = (node) => {
        const style = getComputedStyle(node);
        const wrap = node.closest(".story-map-pin-wrap, .story-map-cluster-wrap");
        const wrapStyle = wrap ? getComputedStyle(wrap) : style;
        return style.opacity !== "0" && wrapStyle.opacity !== "0" && style.pointerEvents !== "none" && wrapStyle.pointerEvents !== "none";
      };
      const map = document.querySelector(".story-map-canvas")?.storyMap;
      const mapBox = document.querySelector(".story-map-canvas")?.getBoundingClientRect();
      const pins = [...document.querySelectorAll(".story-map-pin, .story-map-cluster")].filter(visible).map((pin) => {
        const rect = pin.getBoundingClientRect();
        const badge = pin.querySelector(".story-map-cluster-count")?.getBoundingClientRect();
        let anchorDrift = null;
        if (pin.classList.contains("story-map-cluster") && map && mapBox && pin.dataset.anchorLat && pin.dataset.anchorLng) {
          const anchor = map.latLngToContainerPoint([Number(pin.dataset.anchorLat), Number(pin.dataset.anchorLng)]);
          const size = map.getSize();
          const half = Math.max(rect.width, rect.height) / 2 + 4;
          const visibleAnchor = {
            x: Math.min(size.x - half, Math.max(half, anchor.x)),
            y: Math.min(size.y - half, Math.max(half, anchor.y)),
          };
          const cx = (rect.left + rect.right) / 2 - mapBox.left;
          const cy = (rect.top + rect.bottom) / 2 - mapBox.top;
          anchorDrift = Math.hypot(cx - visibleAnchor.x, cy - visibleAnchor.y);
        }
        let pinDrift = null;
        if (!pin.classList.contains("story-map-cluster") && pin.dataset.slug !== "esther-the-brave-queen" && map && mapBox && pin.dataset.lat && pin.dataset.lng) {
          const truth = map.latLngToContainerPoint([Number(pin.dataset.lat), Number(pin.dataset.lng)]);
          const cx = (rect.left + rect.right) / 2 - mapBox.left;
          const cy = (rect.top + rect.bottom) / 2 - mapBox.top;
          pinDrift = Math.hypot(cx - truth.x, cy - truth.y);
        }
        return {
          slug: pin.dataset.slug || pin.getAttribute("aria-label") || "cluster",
          pinDrift,
          cluster: pin.classList.contains("story-map-cluster"),
          count: pin.classList.contains("story-map-cluster")
            ? Number((pin.getAttribute("aria-label") || "0").split(" ")[0])
            : 1,
          label: pin.getAttribute("aria-label") || "",
          badgeHeight: badge ? badge.height : 0,
          region: pin.dataset.region || "",
          members: (pin.dataset.cluster || "").split("|").filter(Boolean),
          anchorDrift,
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        };
      });
      const pinRegions = Object.fromEntries(
        [...document.querySelectorAll(".story-map-pin")].map((pin) => [pin.dataset.slug, pin.dataset.region || ""]),
      );
      const dock = document.querySelector(".story-map-dock");
      const dockShown = dock && getComputedStyle(dock).display !== "none";
      const chips = [...document.querySelectorAll(".story-map-chip")].flatMap((chip) => {
        const rect = chip.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return [];
        const fullyVisible =
          rect.top >= 0 &&
          rect.left >= 0 &&
          rect.bottom <= window.innerHeight &&
          rect.right <= window.innerWidth;
        return [{ fullyVisible }];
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
        pinRegions,
        controls,
        dockShown,
        visibleChips: chips.filter((chip) => chip.fullyVisible).length,
        scrollHeight: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    const checkLayout = async (label) => {
      const layout = await readLayout();
      const shot = await page.screenshot({ type: "png" });
      const raw = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (!layout.stage) {
        failures.push(`${label}: map frame missing`);
        return;
      }
      if (layout.pins.length < 1) failures.push(`${label}: no visible story targets`);
      for (const pin of layout.pins) {
        if (pin.right - pin.left < 44 || pin.bottom - pin.top < 44) {
          failures.push(`${label}: ${pin.slug} is smaller than 44px`);
        }
      }
      for (let i = 0; i < layout.pins.length; i += 1) {
        for (let j = i + 1; j < layout.pins.length; j += 1) {
          if (overlaps(layout.pins[i], layout.pins[j])) {
            failures.push(`${label}: ${layout.pins[i].slug} overlaps ${layout.pins[j].slug}`);
          }
        }
      }
      const philippi = layout.pins.find((pin) => pin.slug === "paul-and-silas-in-prison");
      if (philippi) {
        const pad = 4;
        const padded =
          philippi.left >= layout.stage.left + pad &&
          philippi.top >= layout.stage.top + pad &&
          philippi.right <= layout.stage.right - pad &&
          philippi.bottom <= layout.stage.bottom - pad;
        if (!padded) failures.push(`${label}: Philippi pin lacks edge padding`);
      }
      const esther = layout.pins.find((pin) => pin.slug === "esther-the-brave-queen");
      if (esther) {
        const pad = 4;
        const padded =
          esther.left >= layout.stage.left + pad &&
          esther.top >= layout.stage.top + pad &&
          esther.right <= layout.stage.right - pad &&
          esther.bottom <= layout.stage.bottom - pad;
        if (!padded) failures.push(`${label}: Esther signpost lacks edge padding`);
      }
      for (const pin of layout.pins) {
        const inside =
          pin.left >= layout.stage.left - 1 &&
          pin.right <= layout.stage.right + 1 &&
          pin.top >= layout.stage.top - 1 &&
          pin.bottom <= layout.stage.bottom + 1;
        if (!inside) failures.push(`${label}: ${pin.slug} is outside the visible map`);
        const covered = layout.controls.find((control) => overlaps(pin, control));
        if (covered) failures.push(`${label}: ${pin.slug} sits under ${covered.name}`);
      }
      const framed = viewport.width < 768 || (viewport.width > viewport.height && viewport.height <= 500);
      const frame = framed
        ? layout.stage
        : { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
      const hits = backgroundHits(raw, frame, layout.controls);
      const clusteredHits = hits.filter((hit) =>
        hits.some((other) => other !== hit && Math.hypot(other.x - hit.x, other.y - hit.y) <= 20),
      );
      if (clusteredHits.length >= 3) {
        failures.push(`${label}: page background shows inside the map frame at ${clusteredHits[0].x},${clusteredHits[0].y}`);
      }
      if (layout.scrollHeight > viewport.height + 1 || layout.scrollWidth > viewport.width + 1) {
        failures.push(`${label}: page scrolls`);
      }
    };

    await checkLayout(`${viewport.name} default`);
    const opening = await readLayout();
    const accounted = opening.pins.reduce((sum, pin) => sum + pin.count, 0);
    if (accounted !== 35) {
      failures.push(`${viewport.name} default: visible pins and cluster counts sum to ${accounted}, not 35`);
    }
    const minCluster = viewport.width >= 768 && !(viewport.width > viewport.height && viewport.height <= 500) ? 56 : 48;
    for (const pin of opening.pins) {
      if (!pin.cluster) continue;
      if (pin.right - pin.left < minCluster || pin.bottom - pin.top < minCluster) {
        failures.push(`${viewport.name} default: ${pin.label} is smaller than ${minCluster}px`);
      }
      if (pin.badgeHeight < 20) {
        failures.push(`${viewport.name} default: ${pin.label} count badge is smaller than 20px`);
      }
      if (!/^\d+ stories in .+/.test(pin.label)) {
        failures.push(`${viewport.name} default: cluster name "${pin.label}" is not readable`);
      }
      const memberRegions = new Set(pin.members.map((slug) => opening.pinRegions[slug]).filter(Boolean));
      if (memberRegions.size === 0 || (pin.region && [...memberRegions].some((region) => !pin.region.split("+").includes(region)))) {
        failures.push(`${viewport.name} default: ${pin.label} mixes regions ${[...memberRegions].join(", ")}`);
      }
      if (memberRegions.size > 1 && !/&/.test(pin.label)) {
        failures.push(`${viewport.name} default: mixed cluster "${pin.label}" does not name both regions`);
      }
      if (pin.anchorDrift == null) {
        failures.push(`${viewport.name} default: ${pin.label} is missing a region anchor`);
      } else if (pin.anchorDrift > 64) {
        failures.push(`${viewport.name} default: ${pin.label} is ${Math.round(pin.anchorDrift)}px from its region anchor`);
      }
      if (!pin.region) {
        failures.push(`${viewport.name} default: ${pin.label} is missing a region`);
      }
    }
    if (!opening.pins.some((pin) => pin.slug === "esther-the-brave-queen")) {
      failures.push(`${viewport.name} default: Esther signpost is missing`);
    }
    for (const pin of opening.pins) {
      if (pin.cluster || pin.slug === "esther-the-brave-queen") continue;
      if (pin.pinDrift == null) {
        failures.push(`${viewport.name} default: ${pin.slug} is missing its true position`);
      } else if (pin.pinDrift > 24) {
        failures.push(`${viewport.name} default: ${pin.slug} is ${Math.round(pin.pinDrift)}px from its true position`);
      }
    }
    if (opening.dockShown && opening.visibleChips < 3) {
      failures.push(`${viewport.name} default: only ${opening.visibleChips} chips are fully visible`);
    }
    const noahVisible = opening.pins.some((pin) => pin.slug === "noah-and-gods-big-promise");
    const clusterMembers = await page.locator(".story-map-cluster").evaluateAll((nodes) =>
      nodes.flatMap((node) => (node.getAttribute("data-cluster") || "").split("|").filter(Boolean)),
    );
    if (!noahVisible && !clusterMembers.includes("noah-and-gods-big-promise")) {
      failures.push(`${viewport.name} default: Noah is missing from the visible map`);
    }
    if (clusterMembers.includes("esther-the-brave-queen")) {
      failures.push(`${viewport.name} default: Esther signpost was clustered`);
    }
    if (opening.stage) {
      for (const pin of opening.pins) {
        const inside =
          pin.left >= opening.stage.left - 1 &&
          pin.right <= opening.stage.right + 1 &&
          pin.top >= opening.stage.top - 1 &&
          pin.bottom <= opening.stage.bottom + 1;
        if (!inside) failures.push(`${viewport.name} default: ${pin.slug} is outside the visible map`);
        const covered = opening.controls.find((control) => overlaps(pin, control));
        if (covered) failures.push(`${viewport.name} default: ${pin.slug} sits under ${covered.name}`);
      }
    }
    const clusterCount = async () => page.locator(".story-map-cluster").count();
    const visiblePinCount = async () =>
      page.locator(".story-map-pin").evaluateAll((nodes) =>
        nodes.filter((node) => {
          const wrap = node.closest(".story-map-pin-wrap");
          return wrap && getComputedStyle(wrap).opacity !== "0";
        }).length,
      );
    if ((await clusterCount()) === 0) {
      failures.push(`${viewport.name}: expected a Holy Land cluster on the default view`);
    } else {
      const pinsBefore = await visiblePinCount();
      const pathsBefore = await page.locator(".leaflet-overlay-pane path").count();
      for (let step = 0; step < 5; step += 1) {
        const labels = await page.locator(".story-map-cluster").evaluateAll((nodes) =>
          nodes.map((node) => ({
            label: node.getAttribute("aria-label") || "",
            count: Number((node.getAttribute("aria-label") || "0").split(" ")[0]),
          })),
        );
        if (labels.length === 0) break;
        labels.sort((a, b) => b.count - a.count);
        await page.locator(`.story-map-cluster[aria-label="${labels[0].label}"]`).click();
        await page.waitForTimeout(1100);
        if ((await visiblePinCount()) > pinsBefore && (await clusterCount()) === 0) break;
        if ((await page.locator(".leaflet-overlay-pane path").count()) > pathsBefore) break;
      }
      const pinsAfter = await visiblePinCount();
      if (pinsAfter <= pinsBefore) {
        failures.push(`${viewport.name}: clicking a cluster did not reveal story pins`);
      }
      await checkLayout(`${viewport.name} expanded`);
      const expanded = await readLayout();
      for (const pin of expanded.pins) {
        if (!pin.cluster) continue;
        const memberRegions = new Set(pin.members.map((slug) => expanded.pinRegions[slug]).filter(Boolean));
        if (memberRegions.size === 0 || (pin.region && [...memberRegions].some((region) => !pin.region.split("+").includes(region)))) {
          failures.push(`${viewport.name} expanded: ${pin.label} mixes regions ${[...memberRegions].join(", ")}`);
        }
      }
    }
    await page.close();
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
