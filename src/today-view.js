import {today, parseDate} from './core.js';
import {todayPlan, weekProgress, weekStart, shiftDate, scheduled} from './habit-math.js';

// This is a view of the records, not a stored completion flag. The next week,
// a backfill, or an undo automatically produces a fresh list.
export function quickHabitCycles(state, date = today()) {
  return state.cycles.filter(cycle => {
    if (cycle.status !== 'active') return false;
    // Fold only targets met before today. Tapping a checkbox must not move the
    // next habit under the user's finger, even on the last day of a cycle.
    const {kind, week, done} = todayPlan(state, cycle, date);
    const beforeToday = week.done - Number(done);
    return kind === 'expired' || week.target === 0 || beforeToday < week.target;
  });
}

export function sundayBackfillSummary(state, date = today()) {
  if (parseDate(date).getDay() !== 0) return null;
  const monday = weekStart(date);
  const earlierDays = Array.from({length: 6}, (_, index) => shiftDate(monday, index));
  const items = [];

  for (const cycle of state.cycles) {
    if (cycle.status !== 'active') continue;
    const {done, target} = weekProgress(state, cycle, date);
    if (target === 0 || done >= target) continue;
    const recorded = new Set(state.checkins.filter(record => record.cycleId === cycle.id).map(record => record.date));
    const dates = earlierDays.filter(day => scheduled(cycle, day) && !recorded.has(day));
    // Flexible weekly habits have a quota, not six individually required dates.
    // Reserve today's remaining opportunity before counting earlier shortfalls.
    const todayRemaining = scheduled(cycle, date) && !recorded.has(date) ? 1 : 0;
    const count = cycle.frequency.type === 'weekly'
      ? Math.min(dates.length, Math.max(0, target - done - todayRemaining))
      : dates.length;
    if (count > 0) items.push({cycleId: cycle.id, dates, count});
  }

  return {items, total: items.reduce((sum, item) => sum + item.count, 0)};
}
