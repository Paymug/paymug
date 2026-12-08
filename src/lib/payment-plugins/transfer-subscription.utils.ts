const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar days (UTC) left; 0 on the last day, negative once it has passed. */
export function daysUntil(end: string, now = new Date()) {
  return (
    Math.floor(Date.parse(end) / DAY_MS) - Math.floor(now.getTime() / DAY_MS)
  );
}
