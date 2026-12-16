import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { pacificYear } from "@/lib/pacific-year";

/**
 * Absolute instants around midnight Pacific, and the year America/Los_Angeles
 * should show. The npm test script sets TZ=America/Los_Angeles, so a plain
 * getFullYear() passes the in-process cases below. The spawned check forces
 * TZ=UTC, which is the clock Vercel uses, and fails if the footer year follows
 * the server zone instead of Pacific time.
 */
const boundary: Array<[string, number]> = [
  ["2026-12-31T23:59:59.000Z", 2026],
  ["2027-01-01T00:00:00.000Z", 2026],
  ["2027-01-01T03:00:00.000Z", 2026],
  ["2027-01-01T07:59:59.000Z", 2026],
  ["2027-01-01T08:00:00.000Z", 2027],
  ["2027-01-01T08:00:01.000Z", 2027],
  ["2028-01-01T07:59:59.000Z", 2027],
  ["2028-01-01T08:00:00.000Z", 2028],
];

test("pacificYear follows America/Los_Angeles across later new years too", () => {
  for (const [iso, year] of boundary) {
    assert.equal(pacificYear(new Date(iso)), year, iso);
  }
  assert.equal(pacificYear(new Date("2026-07-04T19:00:00.000Z")), 2026);
  assert.equal(pacificYear(new Date("2027-07-04T19:00:00.000Z")), 2027);
});

test("pacificYear stays on Pacific time while UTC is already the next year", () => {
  const script = `
    import assert from "node:assert/strict";
    import { pacificYear } from "./lib/pacific-year.ts";

    const boundary = ${JSON.stringify(boundary)};
    const fourPmPacific = new Date("2027-01-01T00:00:00.000Z");
    assert.equal(fourPmPacific.getUTCFullYear(), 2027);
    assert.equal(
      fourPmPacific.getFullYear(),
      2027,
      "this process must run with TZ=UTC so getFullYear() is already 2027 at 4:00 PM Pacific",
    );
    assert.equal(pacificYear(fourPmPacific), 2026);

    const midnightPacific = new Date("2027-01-01T08:00:00.000Z");
    assert.equal(midnightPacific.getFullYear(), 2027);
    assert.equal(pacificYear(midnightPacific), 2027);

    for (const [iso, year] of boundary) {
      const instant = new Date(iso);
      assert.equal(pacificYear(instant), year, iso + " pacific");
      if (instant.getUTCFullYear() !== year) {
        assert.notEqual(instant.getFullYear(), year, iso + " local year should differ when UTC has rolled over");
      }
    }
  `;

  const result = spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "--eval",
      script,
    ],
    {
      cwd: process.cwd(),
      env: { ...process.env, TZ: "UTC" },
      encoding: "utf8",
    },
  );

  assert.equal(
    result.status,
    0,
    `UTC process failed\n${result.stderr || ""}\n${result.stdout || ""}`,
  );
});
