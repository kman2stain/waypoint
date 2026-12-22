// Builds a CV line ONLY from the fields the user entered.
// It never calculates (no percentages, no differences), never rounds, never picks
// a direction word like "reduced" or "increased", and never estimates. With no
// numbers it is a plain line; with only one of before/after, the other is left as
// a clearly marked placeholder to fill in by hand. The source is never included:
// it is private proof, and often names people.
import type { Win } from '../db/schema';
import { formatMonth, isISODate, parseISODate } from './dates';
import { afterValue, beforeValue } from './wins';

export const PLACEHOLDER_BEFORE = '[BEFORE: add number]';
export const PLACEHOLDER_AFTER = '[AFTER: add number]';

export interface CvBullet {
  text: string;
  /** Which placeholders the text contains. */
  missing: ('before' | 'after')[];
}

type WinFields = Pick<Win, 'title' | 'before' | 'after' | 'beforeText' | 'afterText' | 'unit' | 'date'>;

export function buildCvBullet(w: WinFields, locale = 'en-GB'): CvBullet {
  const title = w.title.trim().replace(/[\s.;:,]+$/, '');
  const unit = w.unit?.trim();
  const missing: CvBullet['missing'] = [];

  const from = beforeValue(w);
  const to = afterValue(w);
  const tail = unit ? ` ${unit}` : '';
  let text: string;
  if (from === undefined && to === undefined) {
    // No numbers at all: a plain line, nothing to fill in (not every win has a before/after).
    text = title;
  } else if (from === undefined && w.afterText?.trim()) {
    // A single worded result, e.g. "100 POs in 30 min": complete without a "before".
    text = `${title}: ${to}${tail}`;
  } else {
    const before = from ?? (missing.push('before'), PLACEHOLDER_BEFORE);
    const after = to ?? (missing.push('after'), PLACEHOLDER_AFTER);
    text = `${title}: from ${before} to ${after}${tail}`;
  }

  if (w.date && isISODate(w.date)) text += ` (${formatMonth(parseISODate(w.date), locale)})`;

  return { text: text + '.', missing };
}

export function hasPlaceholders(text: string): boolean {
  return text.includes(PLACEHOLDER_BEFORE) || text.includes(PLACEHOLDER_AFTER);
}
