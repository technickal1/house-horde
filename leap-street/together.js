// "Together today": every hop forward by anybody on this device, in either mode, in one number that starts again each day (at 4 in the morning, so a late night counts as one).
const KEY = 'ls-together', GOALS = [50, 100, 200, 350, 500, 750, 1000];
const day = () => new Date(Date.now() - 4 * 3600e3).toDateString();
let kept = 0; // for a private window, where nothing can be saved
function read() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.day === day() && s.hops >= 0) return Math.floor(s.hops); if (s) kept = 0; } catch (e) { /* damaged or not allowed: count from here */ }
  return kept;
}
export const goalAfter = (n) => GOALS.find((g) => g > n) || (Math.floor(n / 500) + 1) * 500;
/** Adds hops. Gives { hops, goal, reached }: today's total, the next goal, and the goal these hops reached, if any. */
export function together(more = 0) {
  const before = read(), hops = before + more, passed = goalAfter(before); kept = hops;
  if (more) try { localStorage.setItem(KEY, JSON.stringify({ day: day(), hops })); } catch (e) { /* play on without saving */ }
  return { hops, goal: goalAfter(hops), reached: hops >= passed ? [...GOALS, Math.floor(hops / 500) * 500].filter((g) => g <= hops).sort((a, b) => b - a)[0] : 0 };
}
