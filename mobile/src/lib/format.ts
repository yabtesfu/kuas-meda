const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatBirr(amount: number) {
  return `${Math.round(amount).toLocaleString("en-US")} Br`;
}

/** Today in Addis Ababa as yyyy-mm-dd. */
export function todayInAddis() {
  return new Date(Date.now() + ADDIS_OFFSET_MS).toISOString().slice(0, 10);
}

/** Now in Addis Ababa as "yyyy-mm-dd hh:mm". */
export function nowInAddis() {
  return new Date(Date.now() + ADDIS_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Today", "Tomorrow" or "Friday, Nov 27" for a yyyy-mm-dd date. */
export function dayLabel(date: string) {
  const today = todayInAddis();
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return fullDate(date);
}

/** "Friday, Nov 27" for a yyyy-mm-dd date. */
export function fullDate(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Mon" and 17 for a yyyy-mm-dd date. */
export function dayParts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return { weekday: DAYS[d.getUTCDay()].slice(0, 3), day: d.getUTCDate() };
}

/** The Monday that starts the Addis Ababa week holding `date`. */
export function weekStart(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

/** "18:00:00" to "18:00". */
export function hhmm(time: string) {
  return time.slice(0, 5);
}

/** The Addis Ababa day (yyyy-mm-dd) and time (hh:mm) of a timestamp. */
export function addisMoment(iso: string) {
  const at = new Date(new Date(iso).getTime() + ADDIS_OFFSET_MS).toISOString();
  return { day: at.slice(0, 10), time: at.slice(11, 16) };
}

/** "18:24" today, "Yesterday", or "Dec 2", in Addis Ababa time. */
export function chatTime(iso: string) {
  const { day, time } = addisMoment(iso);
  const today = todayInAddis();
  if (day === today) return time;
  if (day === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${day}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
