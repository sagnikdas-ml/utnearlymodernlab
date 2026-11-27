const DEFAULT_TIME_ZONE = 'Europe/Berlin';
const DEFAULT_EVENT_DURATION_MINUTES = 90;
const TIME_ZONE_ALIASES = { CET: DEFAULT_TIME_ZONE, CEST: DEFAULT_TIME_ZONE, CST: DEFAULT_TIME_ZONE };
export function seminarWindow(item) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !Number.isFinite(Date.parse(item.date)) || new Date(item.date).toISOString().slice(0, 10) !== item.date) return null;
  return parseSeminarWindow(item.date, normalizeTimeInput(item.time), normalizeTimeInput(item.end_time), resolveTimeZone(item.timezone));
}
export function groupSeminars(items, now = Date.now()) {
  const events = items.flatMap(item => { const window = seminarWindow(item); return window ? [{ ...item, ...window }] : []; });
  return {
    live: events.filter(e => e.hasTime && +e.startAt <= now && now < +e.endAt).sort((a,b) => a.startAt-b.startAt),
    today: events.filter(e => !e.hasTime && +e.startAt <= now && now < +e.endAt),
    upcoming: events.filter(e => +e.startAt > now).sort((a,b) => a.startAt-b.startAt),
    past: events.filter(e => +e.endAt <= now).sort((a,b) => b.startAt-a.startAt),
  };
}
export function shuffleItems(items, random = Math.random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
export function sampleSpeakers(items, count = 5, random = Math.random) {
  const names = [...new Set(items.flatMap(item => (item.speaker || '').split(/;/).map(name => name.trim()).filter(Boolean)))];
  return shuffleItems(names, random).slice(0, count);
}
export function upcomingSpeakers(items, count = 5) {
  return [...new Set(items.flatMap(item => (item.speaker || '').split(/;/).map(name => name.trim()).filter(Boolean)))].slice(0, count);
}
function normalizeTimeInput(value) {
  const text = String(value || "").trim();
  if (!text) {
    return "";
  }

  const match = text.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) {
    return "";
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return "";
  }

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseSeminarWindow(dateInput, startTime, endTime, timeZone) {
  if (!isValidDateIso(dateInput)) {
    return null;
  }

  if (!startTime) {
    const startAt = zonedDateTimeToUtc(dateInput, "00:00", timeZone);
    const nextDateIso = incrementDateIso(dateInput);
    const endAt = zonedDateTimeToUtc(nextDateIso, "00:00", timeZone);
    if (!startAt || !endAt) {
      return null;
    }
    return {
      hasTime: false,
      startAt,
      endAt,
    };
  }

  const startAt = zonedDateTimeToUtc(dateInput, startTime, timeZone);
  if (!startAt) {
    return null;
  }

  let endAt;
  if (endTime) {
    endAt = zonedDateTimeToUtc(dateInput, endTime, timeZone);
    if (!endAt) {
      return null;
    }
    if (endAt.getTime() <= startAt.getTime()) {
      endAt = new Date(endAt.getTime() + 24 * 60 * 60 * 1000);
    }
  } else {
    endAt = new Date(startAt.getTime() + DEFAULT_EVENT_DURATION_MINUTES * 60 * 1000);
  }

  return {
    hasTime: true,
    startAt,
    endAt,
  };
}

function isValidDateIso(dateInput) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(dateInput || "").trim());
}

function incrementDateIso(dateInput) {
  const parts = dateInput.split("-").map(Number);
  const nextDay = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1));
  return [
    String(nextDay.getUTCFullYear()),
    String(nextDay.getUTCMonth() + 1).padStart(2, "0"),
    String(nextDay.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function resolveTimeZone(rawTimeZone) {
  const value = String(rawTimeZone || "").trim();
  if (!value) {
    return DEFAULT_TIME_ZONE;
  }

  const alias = TIME_ZONE_ALIASES[value.toUpperCase()];
  if (alias) {
    return alias;
  }

  if (isValidTimeZone(value)) {
    return value;
  }

  return DEFAULT_TIME_ZONE;
}

function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function zonedDateTimeToUtc(dateInput, timeInput, timeZone) {
  if (!isValidDateIso(dateInput) || !normalizeTimeInput(timeInput)) {
    return null;
  }

  const [year, month, day] = dateInput.split("-").map(Number);
  const [hour, minute] = normalizeTimeInput(timeInput).split(":").map(Number);

  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  let candidate = new Date(utcGuess);
  let offset = getTimeZoneOffsetMs(candidate, timeZone);
  let corrected = utcGuess - offset;
  candidate = new Date(corrected);

  const secondOffset = getTimeZoneOffsetMs(candidate, timeZone);
  if (secondOffset !== offset) {
    corrected = utcGuess - secondOffset;
    candidate = new Date(corrected);
  }

  if (Number.isNaN(candidate.getTime())) {
    return null;
  }

  return candidate;
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getTimeZoneParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return asUtc - date.getTime();
}

function getTimeZoneParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const map = {};
  parts.forEach((part) => {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  });

  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  };
}

