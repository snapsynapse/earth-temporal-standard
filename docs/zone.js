// Local wall time in an IANA zone -> POSIX seconds, using the runtime's tz
// database through Intl. No network, no model: the same input on the same
// tz database version always gives the same answer.
//
// Wall times that a zone skips (spring forward) or repeats (fall back) are
// resolved like Temporal's "compatible" disambiguation:
//   repeated -> the earlier instant (first occurrence), status "ambiguous"
//   skipped  -> shifted forward by the gap, status "skipped"

const formatters = new Map();

function formatter(zone) {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      era: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(zone, f);
  }
  return f;
}

/** True when the runtime knows this IANA zone name. */
export function isValidZone(zone) {
  try {
    formatter(zone);
    return true;
  } catch {
    return false;
  }
}

/** Milliseconds since epoch for a proleptic Gregorian UTC wall time. Any year. */
function utcMs({ year, month, day, hour = 0, minute = 0, second = 0 }) {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, second, 0);
  return d.getTime();
}

/** Wall-clock fields of an instant (whole seconds) in zone. */
export function wallFields(posixSeconds, zone) {
  const parts = {};
  for (const p of formatter(zone).formatToParts(new Date(posixSeconds * 1000))) {
    parts[p.type] = p.value;
  }
  let year = Number(parts.year);
  if (parts.era === "BC" || parts.era === "B") year = 1 - year;
  return {
    year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** UTC offset in seconds of zone at an instant (east positive). */
export function offsetAt(posixSeconds, zone) {
  return utcMs(wallFields(posixSeconds, zone)) / 1000 - posixSeconds;
}

function sameWall(a, b) {
  return a.year === b.year && a.month === b.month && a.day === b.day &&
    a.hour === b.hour && a.minute === b.minute && a.second === b.second;
}

/**
 * Resolve a local wall time in zone to an instant.
 * Returns { seconds, offset, status } where status is "exact", "ambiguous"
 * or "skipped". For "ambiguous", laterSeconds holds the second occurrence.
 */
export function zonedToPosix(fields, zone) {
  if (!isValidZone(zone)) throw new RangeError(`unknown time zone: ${zone}`);
  const wall = { hour: 0, minute: 0, second: 0, ...fields };
  const asUtc = utcMs(wall) / 1000;
  // Offsets a day either side bracket any single transition near this time.
  const before = offsetAt(asUtc - 86400, zone);
  const after = offsetAt(asUtc + 86400, zone);
  const candidates = [...new Set([asUtc - before, asUtc - after])]
    .sort((x, y) => x - y)
    .filter((t) => sameWall(wallFields(t, zone), wall));

  if (candidates.length === 2) {
    return {
      seconds: candidates[0],
      offset: offsetAt(candidates[0], zone),
      status: "ambiguous",
      laterSeconds: candidates[1],
    };
  }
  if (candidates.length === 1) {
    return { seconds: candidates[0], offset: offsetAt(candidates[0], zone), status: "exact" };
  }
  // Skipped wall time: read it with the offset in force before the gap.
  const t = asUtc - before;
  return { seconds: t, offset: offsetAt(t, zone), status: "skipped" };
}

/** "+05:45", "-07:00", "-06:59:56" (local mean time keeps its seconds). */
export function formatOffset(offsetSeconds) {
  const sign = offsetSeconds < 0 ? "-" : "+";
  const a = Math.abs(offsetSeconds);
  const h = String(Math.floor(a / 3600)).padStart(2, "0");
  const m = String(Math.floor((a % 3600) / 60)).padStart(2, "0");
  const s = a % 60;
  return `${sign}${h}:${m}${s ? ":" + String(s).padStart(2, "0") : ""}`;
}
