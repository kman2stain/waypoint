import type { Phase } from '../db/schema';
import { addMonths, formatMonth } from './dates';

/** Real months ("Nov – Dec 2026") once the plan has a start date, otherwise the phase's own title. */
export function phaseLabel(phase: Phase, start: string | undefined, locale?: string): string {
  if (!start) return phase.title;
  const from = addMonths(start, phase.monthsFrom);
  const to = addMonths(start, phase.monthsTo);
  const first =
    from.getFullYear() === to.getFullYear() ? from.toLocaleDateString(locale, { month: 'short' }) : formatMonth(from, locale);
  return `${first} – ${formatMonth(to, locale)}`;
}

/** Index of the phase that covers this month, or -1. */
export function currentPhaseIndex(sorted: Phase[], elapsed: number | undefined): number {
  return elapsed === undefined ? -1 : sorted.findIndex((p) => elapsed >= p.monthsFrom && elapsed < p.monthsTo);
}
