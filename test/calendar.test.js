import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, dateOfDay, isWeekend, calendarFactor, seasonFactor, formatDate, longDate } from '../src/sim/calendar.js';

test('jour 1 = jeudi 1er juillet', () => assert.deepEqual(dateOfDay(1), {month:7, date:1, weekday:4}));
test('jour 62 = mardi 31 août', () => assert.deepEqual(dateOfDay(62), {month:8, date:31, weekday:2}));
test('DAYS', () => assert.equal(DAYS, 62));
test('week-end', () => { assert.equal(isWeekend(3), true); assert.equal(isWeekend(5), false); });
test('14 juillet ×1,45 seul ; 15 août = week-end seul', () => { assert.equal(calendarFactor(14), 1.45); assert.equal(calendarFactor(15), 1); assert.equal(calendarFactor(46), 1.2); });
test('saison', () => { assert.equal(seasonFactor(1), 0.6); assert.equal(seasonFactor(20), 1); assert.equal(seasonFactor(62), 0.48); assert.ok(seasonFactor(7)>0.6 && seasonFactor(7)<1); });
test('formats', () => { assert.equal(formatDate(1), 'JEU 1 JUIL'); assert.equal(formatDate(46), 'DIM 15 AOUT'); assert.equal(longDate(1), 'Jeudi 1er juillet'); assert.equal(longDate(9), 'Vendredi 9 juillet'); });
