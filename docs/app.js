// Page wiring for the ETS converter. All conversion logic lives in ets.js
// and zone.js; this file only reads the form and writes the result.

import { formatEts, explain, places } from "./ets.js";
import { zonedToPosix, wallFields, offsetAt, formatOffset, isValidZone } from "./zone.js";
import { CITIES, label } from "./cities.js";

const $ = (id) => document.getElementById(id);

// --- place list --------------------------------------------------------------

const byLabel = new Map(CITIES.map((c) => [label(c), c[2]]));
const allZones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
const zoneNames = new Set(allZones);

function fillPlaceList() {
  const list = $("places");
  const frag = document.createDocumentFragment();
  for (const c of [...CITIES].sort((a, b) => label(a).localeCompare(label(b)))) {
    const o = document.createElement("option");
    o.value = label(c);
    frag.append(o);
  }
  for (const z of ["UTC", ...allZones]) {
    const o = document.createElement("option");
    o.value = z;
    frag.append(o);
  }
  list.append(frag);
}

/** Place field text -> {zone, name}, or null when unrecognized. */
function resolvePlace(text) {
  const t = text.trim();
  if (byLabel.has(t)) return { zone: byLabel.get(t), name: t };
  if (t === "UTC" || zoneNames.has(t) || (t.includes("/") && isValidZone(t))) {
    return { zone: t, name: t };
  }
  const lower = t.toLowerCase();
  const hit = CITIES.find((c) => c[0].toLowerCase() === lower);
  return hit ? { zone: hit[2], name: label(hit) } : null;
}

function homePlace() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const hit = CITIES.find((c) => c[2] === zone);
  return hit ? label(hit) : zone;
}

// --- rendering ---------------------------------------------------------------

const pad = (n, w = 2) => String(n).padStart(w, "0");
const isoDate = (f) => `${f.year < 0 ? "-" : ""}${pad(Math.abs(f.year), 4)}-${pad(f.month)}-${pad(f.day)}`;
const isoTime = (f) => `${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}`;
const NUM = new Intl.NumberFormat("en-US");

function renderDigits(container, seconds) {
  container.replaceChildren();
  for (const p of places(seconds)) {
    const cell = document.createElement("span");
    cell.className = "place";
    cell.title = p.name;
    const v = document.createElement("span");
    v.className = "place-value";
    v.textContent = pad(p.value);
    const c = document.createElement("span");
    c.className = "place-code";
    c.textContent = p.code;
    cell.append(v, c);
    container.append(cell);
  }
  if (seconds < 0) {
    const s = document.createElement("span");
    s.className = "place sign";
    s.textContent = "−";
    container.prepend(s);
  }
}

function weekday(seconds, zone) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(new Date(seconds * 1000));
  } catch {
    return "";
  }
}

function showResult(seconds, zone, placeName, status, laterSeconds) {
  const local = wallFields(seconds, zone);
  const utc = wallFields(seconds, "UTC");
  const value = formatEts(seconds, 6);

  $("result-ets").textContent = value;
  renderDigits($("result-digits"), seconds);
  $("r-local").textContent = `${weekday(seconds, zone)} ${isoDate(local)} ${isoTime(local)}`.trim();
  $("r-place").textContent = placeName === zone ? zone : `${placeName} (${zone})`;
  $("r-offset").textContent = `UTC${formatOffset(offsetAt(seconds, zone))}`;
  $("r-utc").textContent = `${isoDate(utc)} ${isoTime(utc)}`;
  $("r-posix").textContent = NUM.format(seconds);
  $("r-words").textContent = explain(seconds);

  const note = $("result-note");
  if (status === "ambiguous") {
    note.hidden = false;
    note.textContent = `This local time happens twice in ${zone} because the clocks go back. ` +
      `The result uses the first occurrence. The second is ${formatEts(laterSeconds, 6)}.`;
  } else if (status === "skipped") {
    note.hidden = false;
    note.textContent = `This local time doesn't exist in ${zone} because the clocks go forward. ` +
      `The result reads it as ${isoTime(local)} on the same day, after the change.`;
  } else {
    note.hidden = true;
    note.textContent = "";
  }
  $("result").hidden = false;
}

// --- form --------------------------------------------------------------------

function setError(msg) {
  const e = $("form-error");
  e.textContent = msg;
  e.hidden = !msg;
  $("place").setAttribute("aria-invalid", msg ? "true" : "false");
}

function convert(event) {
  if (event) event.preventDefault();
  const place = resolvePlace($("place").value);
  if (!place) {
    setError("Place not recognized. Pick a city from the list, or type an IANA zone such as Europe/Paris.");
    $("place").focus();
    return;
  }
  const [y, mo, d] = $("date").value.split("-").map(Number);
  const [h = 0, mi = 0, s = 0] = ($("time").value || "00:00").split(":").map(Number);
  if (!y || !mo || !d) {
    setError("Enter a date.");
    $("date").focus();
    return;
  }
  setError("");
  const r = zonedToPosix({ year: y, month: mo, day: d, hour: h, minute: mi, second: s }, place.zone);
  showResult(r.seconds, place.zone, place.name, r.status, r.laterSeconds);
}

function useNow() {
  const place = resolvePlace($("place").value) || { zone: "UTC" };
  const f = wallFields(Math.floor(Date.now() / 1000), place.zone);
  $("date").value = isoDate(f);
  $("time").value = isoTime(f);
  convert();
}

// --- live clock --------------------------------------------------------------

function tick() {
  const now = Math.floor(Date.now() / 1000);
  $("now-ets").textContent = formatEts(now, 6);
  renderDigits($("now-digits"), now);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const f = wallFields(now, zone);
  $("now-local").textContent = `${isoDate(f)} ${isoTime(f)} in ${zone}`;
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

fillPlaceList();
$("place").value = homePlace();
$("convert-form").addEventListener("submit", convert);
$("use-now").addEventListener("click", useNow);
tick();
useNow();
