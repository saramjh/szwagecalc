export const validClock=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
export function normalizeClockDraft(value){
 const v=String(value).normalize("NFKC").trim()
 // A complete four-digit keyboard/paste entry maps to HH:mm, never rounds.
 // Incomplete or invalid entries stay editable and cannot save.
 return /^\d{4}$/.test(v)?v.slice(0,2)+":"+v.slice(2):v
}
