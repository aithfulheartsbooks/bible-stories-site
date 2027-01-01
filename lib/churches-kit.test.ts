import assert from "node:assert/strict";
import test from "node:test";
import {
  BOOK_THEMES,
  availableBooks,
  churchesWeekIndex,
  kitForTheme,
  thisWeeksTheme,
  weekRangeLabel,
} from "@/lib/tonight";

const CYCLE_WEEKS = BOOK_THEMES.length * 3;

function kitForDate(date: Date) {
  return kitForTheme(thisWeeksTheme(date), 3, date);
}

test("each churches week shows 3 distinct books and a full rotation includes all 36", () => {
  const available = availableBooks();
  assert.equal(available.length, 36);

  const seen = new Set<string>();
  // Sunday 3 Jan 2027 00:00 Pacific, then 45 continuous Sunday weeks across the next year boundary.
  const start = new Date("2027-01-03T08:00:00.000Z");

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
  const date = new Date("2026-12-31T20:00:00.000Z");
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

test("the churches week turns over at Sunday 00:00 Pacific, including across DST", () => {
  const pstSaturday = new Date("2027-01-03T07:59:59.000Z");
  const pstSunday = new Date("2027-01-03T08:00:00.000Z");
  assert.equal(thisWeeksTheme(pstSaturday), "Forgiveness");
  assert.equal(thisWeeksTheme(pstSunday), "Hope");
  assert.equal(churchesWeekIndex(pstSunday), churchesWeekIndex(pstSaturday) + 1);

  const pdtSaturday = new Date("2026-07-12T06:59:59.000Z");
  const pdtSunday = new Date("2026-07-12T07:00:00.000Z");
  assert.equal(churchesWeekIndex(pdtSunday), churchesWeekIndex(pdtSaturday) + 1);
  assert.notEqual(thisWeeksTheme(pdtSaturday), thisWeeksTheme(pdtSunday));
});

test("the churches week does not reset across Pacific Dec 31 to Jan 1", () => {
  const dec31 = new Date("2027-01-01T07:59:59.000Z");
  const jan1 = new Date("2027-01-01T08:00:00.000Z");
  const jan2 = new Date("2027-01-03T07:59:59.000Z");
  assert.equal(churchesWeekIndex(dec31), churchesWeekIndex(jan1));
  assert.equal(churchesWeekIndex(jan1), churchesWeekIndex(jan2));
  assert.equal(thisWeeksTheme(dec31), "Forgiveness");
  assert.equal(thisWeeksTheme(jan1), "Forgiveness");
  assert.equal(thisWeeksTheme(jan2), "Forgiveness");
  assert.equal(weekRangeLabel(dec31), "Dec 27 – Jan 2");
  assert.equal(weekRangeLabel(jan1), "Dec 27 – Jan 2");
});

test("the churches week label is the Pacific Sunday through Saturday range", () => {
  assert.equal(weekRangeLabel(new Date("2026-12-31T20:00:00.000Z")), "Dec 27 – Jan 2");
  assert.equal(weekRangeLabel(new Date("2027-01-03T08:00:00.000Z")), "Jan 3 – Jan 9");
  assert.equal(weekRangeLabel(new Date("2026-07-12T07:00:00.000Z")), "Jul 12 – Jul 18");
});
