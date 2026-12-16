const PACIFIC_TIME_ZONE = "America/Los_Angeles";

/**
 * Calendar year in America/Los_Angeles for an absolute instant.
 * January 1 midnight Pacific is 08:00 UTC, so the year stays put
 * through the evening hours when UTC has already rolled over.
 */
export function pacificYear(now: Date = new Date()): number {
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TIME_ZONE,
    year: "numeric",
  })
    .formatToParts(now)
    .find((part) => part.type === "year")?.value;

  if (!year || !/^\d{4}$/.test(year)) {
    throw new Error(`Could not read the Pacific year from ${now.toISOString()}`);
  }

  return Number(year);
}
