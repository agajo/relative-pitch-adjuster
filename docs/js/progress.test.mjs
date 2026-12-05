import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyNumber, daysBetween, seededRandom, gradeCents, rankForAverage,
  buildShareText, recordAnswer, currentStreak, todayCount, SITE_URL
} from './progress.js';

test('daily numbers count from 2026-12-01', () => {
  assert.equal(dailyNumber('2026-12-01'), 1);
  assert.equal(dailyNumber('2026-12-04'), 4);
  assert.equal(dailyNumber('2027-01-01'), 32);
});

test('seeded random is deterministic per seed', () => {
  const a = seededRandom('2026-12-04#0');
  const b = seededRandom('2026-12-04#0');
  const c = seededRandom('2026-12-04#1');
  const seqA = [a(), a(), a()];
  assert.deepEqual(seqA, [b(), b(), b()]);
  assert.notDeepEqual(seqA, [c(), c(), c()]);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test('grades use absolute cents', () => {
  assert.equal(gradeCents(-5).key, 'perfect');
  assert.equal(gradeCents(12).key, 'great');
  assert.equal(gradeCents(-30).key, 'close');
  assert.equal(gradeCents(31).key, 'off');
  assert.equal(rankForAverage(4).title, 'Golden Ear');
});

test('share text has number, grid and link', () => {
  const text = buildShareText({ number: 4, rounds: [[1, -2, 40], [10, 20, 3]], streak: 3 });
  assert.match(text, /Daily #4/);
  assert.match(text, /🟩🟩🟥\n🟨🟧🟩/);
  assert.match(text, /🔥3/);
  assert.ok(text.includes(`${SITE_URL}?daily`));
});

test('streak grows on consecutive days and resets after a gap', () => {
  let p = recordAnswer({}, '2026-12-01', 10);
  p = recordAnswer(p, '2026-12-01', 8);
  assert.equal(p.streak, 1);
  assert.equal(todayCount(p, '2026-12-01'), 2);
  p = recordAnswer(p, '2026-12-02', 20);
  assert.equal(p.streak, 2);
  assert.equal(todayCount(p, '2026-12-02'), 1);
  assert.equal(currentStreak(p, '2026-12-03'), 2);
  assert.equal(currentStreak(p, '2026-12-04'), 0);
  p = recordAnswer(p, '2026-12-05', 20);
  assert.equal(p.streak, 1);
  assert.equal(p.bestStreak, 2);
  assert.equal(p.bestAvg, 8);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
});
