import type { CalendarEvent } from "./domain";

const MINUTES_PER_DAY = 24 * 60;
const MIN_VISIBLE_MINUTES = 30;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Wall-clock positions in the user's timezone; offsets remain visible in details.
 * Overlap groups share a width, including short events' minimum touch height. */
export function placeTimedEvents<T extends CalendarEvent>(events: T[], day: string) {
  const rows = events.filter(event => !event.allDay && event.days.includes(day)).map(event => {
    const start = event.startDay < day ? 0 : minutes(event.time);
    let end = event.endDay > day ? MINUTES_PER_DAY : minutes(event.endTime);
    // A repeated DST hour can end earlier on the wall clock while moving forward in time.
    if (end <= start && event.end > event.start) end = Math.min(MINUTES_PER_DAY, start + (event.end - event.start) / 60000);
    return { event, start, end, visibleEnd: Math.max(end, start + MIN_VISIBLE_MINUTES), column: 0, columns: 1 };
  }).sort((a, b) => a.start - b.start || b.end - a.end || a.event.key.localeCompare(b.event.key));
  let group: typeof rows = [], ends: number[] = [], until = -1;
  const finish = () => { for (const row of group) row.columns = ends.length; group = []; ends = []; };
  for (const row of rows) {
    if (row.start >= until) { finish(); until = -1; }
    const free = ends.findIndex(end => end <= row.start);
    row.column = free === -1 ? ends.length : free;
    ends[row.column] = row.visibleEnd;
    until = Math.max(until, row.visibleEnd);
    group.push(row);
  }
  finish();
  return rows;
}
