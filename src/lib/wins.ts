// How a win's result and proof are shown. Uses only what the user typed.
import type { Win } from '../db/schema';
import { formatNumber } from './numbers';

type Values = Pick<Win, 'before' | 'after' | 'beforeText' | 'afterText'>;

export function beforeValue(w: Values): string | undefined {
  return w.beforeText?.trim() || (w.before !== undefined ? formatNumber(w.before) : undefined);
}

export function afterValue(w: Values): string | undefined {
  return w.afterText?.trim() || (w.after !== undefined ? formatNumber(w.after) : undefined);
}

/** "40 min → 13 s", or a single worded result such as "100 POs in 30 min". Null when there are no numbers. */
export function winResult(w: Values): string | null {
  const b = beforeValue(w);
  const a = afterValue(w);
  if (b === undefined && a === undefined) return null;
  if (b === undefined && w.afterText?.trim()) return a!;
  return `${b ?? '?'} → ${a ?? '?'}`;
}

export const hasProof = (w: Pick<Win, 'source'>): boolean => !!w.source?.trim();

export function winSortKey(w: Pick<Win, 'date' | 'createdAt'>): string {
  return w.date ?? w.createdAt.slice(0, 10);
}

export function byNewest(a: Win, b: Win): number {
  return winSortKey(b).localeCompare(winSortKey(a)) || b.createdAt.localeCompare(a.createdAt);
}

/** Wins that hold up best come first: a result with proof, then a result, then the rest; newest first within each. */
export function rankWins(wins: Win[]): Win[] {
  const rank = (w: Win) => (winResult(w) ? (hasProof(w) ? 0 : 1) : 2);
  return [...wins].sort((a, b) => rank(a) - rank(b) || byNewest(a, b));
}
