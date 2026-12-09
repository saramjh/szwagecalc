import dayjs from "dayjs"

// All stored shift times use HH:mm, not a date-time or an arbitrary numeric string.
const CLOCK_24H = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,6})?)?$/

export function parseHHmm(timeStr) {
  if (typeof timeStr !== "string" || !CLOCK_24H.test(timeStr)) return null
  const [hours, minutes, seconds = 0] = timeStr.split(":").map(Number)
  return dayjs().startOf("day").add(hours, "hour").add(minutes, "minute").add(seconds, "second")
}

/**
 * A record is anchored to its start date. An earlier end clock denotes the next day.
 * Equal clocks are ambiguous (zero vs 24 hours), so the form rejects them.
 */
export function getShiftDurationMinutes(startTime, endTime) {
  if (!parseHHmm(startTime) || !parseHHmm(endTime)) return null
  // Postgres TIME columns may be returned as HH:mm:ss, while the picker uses HH:mm.
  const [startH, startM, startS = 0] = startTime.split(":").map(Number)
  const [endH, endM, endS = 0] = endTime.split(":").map(Number)
  const start = startH * 60 + startM + startS / 60
  const end = endH * 60 + endM + endS / 60
  return (end - start + 1440) % 1440
}

export function koreaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now)
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type).value).join("-")
}
