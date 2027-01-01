import assert from "node:assert/strict";
import test from "node:test";
import {
  BOOK_THEMES,
  availableBooks,
  churchesWeekIndex,
  kitForTheme,
  thisWeeksTheme,
} from "@/lib/tonight";

const CYCLE_WEEKS = BOOK_THEMES.length * 3;

function kitForDate(date: Date) {
  return kitForTheme(thisWeeksTheme(date), 3, date);
}

test("each churches week shows 3 distinct books and a full rotation includes all 36", () => {
  const available = availableBooks();
  assert.equal(available.length, 36);

  const seen = new Set<string>();
  const start = new Date("2027-01-01T20:00:00.000Z");

  for (let week = 0; week < CYCLE_WEEKS; week++) {
    const date = new Date(start.getTime() + week * 7 * 86_400_000);
    const theme = thisWeeksTheme(date);
    const kit = kitForDate(date);
    const slugs = kit.map((book) => book.slug);

    assert.equal(kit.length, 3, date.toISOString());
    assert.equal(new Set(slugs).size, 3, slugs.join(","));
    const themeMatches = kit.filter((book) => book.theme === theme).length;
    const availableForTheme = available.filter((book) => book.theme === theme).length;
    assert.equal(themeMatches, Math.min(3, availableForTheme), `${theme} ${slugs.join(",")}`);
    slugs.forEach((slug) => seen.add(slug));
  }

  assert.deepEqual(
    [...seen].sort(),
    available.map((book) => book.slug).sort(),
  );
});

test("theme picker kits stay on the chosen theme and follow the same Pacific cycle", () => {
  const date = new Date("2027-01-01T20:00:00.000Z");
  for (const theme of BOOK_THEMES) {
    const kit = kitForTheme(theme, 3, date);
    assert.equal(kit.length, 3, theme);
    assert.equal(new Set(kit.map((book) => book.slug)).size, 3, theme);
    const availableForTheme = availableBooks().filter((book) => book.theme === theme).length;
    assert.equal(
      kit.filter((book) => book.theme === theme).length,
      Math.min(3, availableForTheme),
      theme,
    );
  }
});

test("churches week index follows the Pacific calendar date", () => {
  assert.equal(churchesWeekIndex(new Date("2027-01-01T07:59:59.000Z")), churchesWeekIndex(new Date("2026-12-31T20:00:00.000Z")));
  assert.equal(thisWeeksTheme(new Date("2027-01-01T07:59:59.000Z")), thisWeeksTheme(new Date("2026-12-31T20:00:00.000Z")));
  assert.equal(thisWeeksTheme(new Date("2027-01-01T08:00:00.000Z")), "Trust");
  assert.equal(thisWeeksTheme(new Date("2027-01-08T08:00:00.000Z")), "Courage");
});
