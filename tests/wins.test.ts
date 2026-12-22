import { describe, expect, it } from 'vitest';
import { buildCvBullet, PLACEHOLDER_AFTER, PLACEHOLDER_BEFORE } from '../src/lib/cvBullet';
import type { Win } from '../src/db/schema';
import { parseUserNumber, splitValue } from '../src/lib/numbers';
import { rankWins, winResult } from '../src/lib/wins';

describe('parseUserNumber', () => {
  it('accepts plain numbers and a decimal point or comma', () => {
    expect(parseUserNumber('40')).toEqual({ kind: 'ok', value: 40 });
    expect(parseUserNumber(' 12.5 ')).toEqual({ kind: 'ok', value: 12.5 });
    expect(parseUserNumber('0,5')).toEqual({ kind: 'ok', value: 0.5 });
    expect(parseUserNumber('-3')).toEqual({ kind: 'ok', value: -3 });
    expect(parseUserNumber('')).toEqual({ kind: 'empty' });
  });

  it('refuses to guess', () => {
    expect(parseUserNumber('1,200').kind).toBe('error'); // 1200 or 1.2?
    expect(parseUserNumber('1.200').kind).toBe('error');
    expect(parseUserNumber('1,25')).toEqual({ kind: 'ok', value: 1.25 });
    expect(parseUserNumber('1200')).toEqual({ kind: 'ok', value: 1200 });
    expect(parseUserNumber('about 40').kind).toBe('error');
    expect(parseUserNumber('40%').kind).toBe('error');
    expect(parseUserNumber('~40').kind).toBe('error');
    expect(parseUserNumber('1.2.3').kind).toBe('error');
    expect(parseUserNumber('40h').kind).toBe('error');
  });
});

describe('buildCvBullet', () => {
  it('uses only the entered fields', () => {
    const b = buildCvBullet({
      title: 'Automated the weekly stock report.',
      before: 6,
      after: 0.5,
      unit: 'hours/week',
      date: '2027-03-15',
    });
    expect(b.text).toBe('Automated the weekly stock report: from 6 to 0.5 hours/week (Mar 2027).');
    expect(b.missing).toEqual([]);
  });

  it('leaves a clearly marked placeholder when only one number is missing', () => {
    const onlyAfter = buildCvBullet({ title: 'Cut invoice errors', after: 3, unit: 'per month' });
    expect(onlyAfter.text).toBe(`Cut invoice errors: from ${PLACEHOLDER_BEFORE} to 3 per month.`);
    expect(onlyAfter.missing).toEqual(['before']);

    const onlyBefore = buildCvBullet({ title: 'Cut invoice errors', before: 9 });
    expect(onlyBefore.text).toBe(`Cut invoice errors: from 9 to ${PLACEHOLDER_AFTER}.`);
    expect(onlyBefore.missing).toEqual(['after']);
  });

  it('writes a plain line with no placeholders when there are no numbers', () => {
    const none = buildCvBullet({ title: 'Wrote 21-page user guide' });
    expect(none.text).toBe('Wrote 21-page user guide.');
    expect(none.missing).toEqual([]);
    expect(buildCvBullet({ title: 'Built the PR approval app' }).text).toBe('Built the PR approval app.');
  });

  it('never calculates, rounds or adds direction words', () => {
    const b = buildCvBullet({ title: 'Report runtime', before: 47.333, after: 12, unit: 'min' });
    expect(b.text).toBe('Report runtime: from 47.333 to 12 min.');
    expect(b.text).not.toMatch(/%|reduc|increas|improv|saved|cut by/i);
  });

  it('only contains digits that came from the user', () => {
    const cases = [
      { title: 'Faster month-end', before: 5, after: 2, unit: 'days', date: '2027-01-10' },
      { title: 'Fewer manual steps', after: 4 },
      { title: 'Dashboard adoption', before: 0, after: 35, unit: 'weekly users' },
    ];
    for (const c of cases) {
      const allowed = new Set(
        [String(c.title), String(c.before ?? ''), String(c.after ?? ''), c.date?.slice(0, 4) ?? ''].join('').match(/\d/g) ?? [],
      );
      const used = buildCvBullet(c).text.match(/\d/g) ?? [];
      for (const d of used) expect(allowed.has(d)).toBe(true);
    }
  });

  it('keeps zero as a real number', () => {
    expect(buildCvBullet({ title: 'Late shipments', before: 12, after: 0 }).text).toBe('Late shipments: from 12 to 0.');
  });
});

describe('worded values', () => {
  it('keeps plain numbers as numbers and anything else exactly as typed', () => {
    expect(splitValue('40')).toEqual({ number: 40 });
    expect(splitValue(' 40 min ')).toEqual({ text: '40 min' });
    expect(splitValue('1,200')).toEqual({ text: '1,200' });
    expect(splitValue('')).toEqual({});
  });

  it('shows before and after, or a single worded result', () => {
    expect(winResult({ beforeText: '40 min', afterText: '13 s' })).toBe('40 min → 13 s');
    expect(winResult({ before: 6, after: 0.5 })).toBe('6 → 0.5');
    expect(winResult({ afterText: '100 orders in 30 min' })).toBe('100 orders in 30 min');
    expect(winResult({ after: 3 })).toBe('? → 3');
    expect(winResult({})).toBeNull();
  });

  it('writes them into the CV line, and never the source', () => {
    const w = { title: 'Automated packing lists', beforeText: '40 min', afterText: '13 s', unit: 'per order', source: 'Jo Bloggs, email' };
    expect(buildCvBullet(w).text).toBe('Automated packing lists: from 40 min to 13 s per order.');
    expect(buildCvBullet({ title: 'Built a bot', afterText: '100 orders in 30 min' })).toEqual({
      text: 'Built a bot: 100 orders in 30 min.',
      missing: [],
    });
  });

  it('ranks a result with proof first, then a result, then the rest by date', () => {
    const win = (id: string, x: Partial<Win>): Win => ({ id, title: id, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z', ...x });
    const order = rankWins([
      win('old', { date: '2026-10-01' }),
      win('new', { date: '2026-12-01' }),
      win('claimed', { after: 3 }),
      win('proven', { after: 3, source: 'x', date: '2026-01-01' }),
    ]).map((w) => w.id);
    expect(order).toEqual(['proven', 'claimed', 'new', 'old']);
  });
});
