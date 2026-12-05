/**
 * progress.js - motivation and sharing helpers
 * Streaks, daily goal, Daily Challenge (same puzzle for everyone each day),
 * grading and share text. Pure functions + a small localStorage wrapper.
 */

export const SITE_URL = 'https://relative-pitch-adjuster.vercel.app/';
export const DAILY_ROUNDS = 5;
export const DAILY_GOAL = 10;
const DAILY_EPOCH = Date.UTC(2026, 11, 1); // Daily #1 = 2026-12-01
const STORAGE_KEY = 'rpa_progress_v1';

// ===== Dates =====

/** Local calendar date as YYYY-MM-DD */
export function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Whole days from a to b (YYYY-MM-DD strings) */
export function daysBetween(a, b) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

/** Daily Challenge number for a local date key */
export function dailyNumber(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - DAILY_EPOCH) / 86400000) + 1;
}

// ===== Seeded random =====

/** Deterministic PRNG (mulberry32) seeded from a string */
export function seededRandom(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ===== Grading =====

export const GRADES = [
  { max: 5, key: 'perfect', label: 'Perfect', emoji: '🟩' },
  { max: 15, key: 'great', label: 'Great', emoji: '🟨' },
  { max: 30, key: 'close', label: 'Close', emoji: '🟧' },
  { max: Infinity, key: 'off', label: 'Off', emoji: '🟥' },
];

/** Grade for one note's absolute error in cents */
export function gradeCents(absCents) {
  return GRADES.find((g) => Math.abs(absCents) <= g.max);
}

/** Title for an average error, used on the result card */
export function rankForAverage(avg) {
  if (avg <= 5) return { title: 'Golden Ear', emoji: '🏆' };
  if (avg <= 10) return { title: 'Concertmaster Ear', emoji: '🎻' };
  if (avg <= 20) return { title: 'Section Ready', emoji: '🎶' };
  if (avg <= 35) return { title: 'Warming Up', emoji: '🔥' };
  return { title: 'Tuning In', emoji: '🎧' };
}

/** Headline for a single round, given its 3 errors in cents */
export function roundHeadline(errors) {
  const avg = average(errors.map(Math.abs));
  const grade = gradeCents(Math.max(...errors.map(Math.abs)));
  const lines = {
    perfect: ['Spot on!', 'Bullseye!', 'Pure intonation!'],
    great: ['Great ear!', 'So close!', 'Nicely tuned!'],
    close: ['Almost there', 'Getting warmer', 'Not bad'],
    off: ['Keep listening', 'Try again by ear', 'Tune once more'],
  }[grade.key];
  return { text: lines[Math.round(avg) % lines.length], avg, grade };
}

export function average(nums) {
  if (!nums.length) return 0;
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

// ===== Share text =====

/**
 * @param {{number:number, rounds:number[][], streak:number}} result
 * rounds: per round, the 3 signed errors in cents
 */
export function buildShareText({ number, rounds, streak }) {
  const all = rounds.flat().map(Math.abs);
  const avg = Math.round(average(all));
  const rank = rankForAverage(avg);
  const grid = rounds.map((r) => r.map((e) => gradeCents(e).emoji).join('')).join('\n');
  const streakText = streak > 1 ? ` · 🔥${streak}` : '';
  return [
    `Relative Pitch Adjuster · Daily #${number}`,
    `${rank.emoji} ${rank.title} · avg ${avg}¢ off${streakText}`,
    grid,
    `Can you tune it by ear? ${SITE_URL}?daily`,
  ].join('\n');
}

// ===== Persistent progress =====

function defaultProgress() {
  return {
    streak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    todayDate: null,
    todayCount: 0,
    totalCount: 0,
    bestAvg: null,
    daily: {}, // dateKey -> { number, rounds }
  };
}

/** Pure: apply one answered question to progress */
export function recordAnswer(progress, dateKey, avgError) {
  const p = { ...defaultProgress(), ...progress, daily: { ...(progress?.daily || {}) } };
  if (p.lastActiveDate !== dateKey) {
    const gap = p.lastActiveDate ? daysBetween(p.lastActiveDate, dateKey) : null;
    p.streak = gap === 1 ? p.streak + 1 : 1;
    p.lastActiveDate = dateKey;
  }
  if (p.todayDate !== dateKey) {
    p.todayDate = dateKey;
    p.todayCount = 0;
  }
  p.todayCount += 1;
  p.totalCount += 1;
  p.bestStreak = Math.max(p.bestStreak, p.streak);
  if (p.bestAvg === null || avgError < p.bestAvg) p.bestAvg = Math.round(avgError * 10) / 10;
  return p;
}

/** Streak as shown today: broken streaks read as 0 */
export function currentStreak(progress, dateKey) {
  if (!progress?.lastActiveDate) return 0;
  const gap = daysBetween(progress.lastActiveDate, dateKey);
  return gap <= 1 ? progress.streak : 0;
}

export function todayCount(progress, dateKey) {
  return progress?.todayDate === dateKey ? progress.todayCount : 0;
}

export function loadProgress(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? { ...defaultProgress(), ...JSON.parse(raw) } : defaultProgress();
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // storage full or disabled: progress just isn't kept
  }
}
