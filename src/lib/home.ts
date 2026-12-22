// Picks what to show under "Do next" on Home. Pure, so the order is easy to test.
import type { Milestone, Phase, Project, Win } from '../db/schema';
import { hasProof, byNewest } from './wins';

export type Action = { kind: 'milestone'; milestone: Milestone; carriedFrom?: Phase } | { kind: 'proof'; win: Win };

export interface NextActions {
  shown: Action[];
  /** Unfinished milestones from earlier phases that aren't shown. */
  moreCarried: number;
}

export function nextActions(
  data: { phases: Phase[]; milestones: Milestone[]; wins: Win[]; projects: Project[] },
  currentIdx: number,
  limit = 3,
): NextActions {
  const phases = [...data.phases].sort((a, b) => a.order - b.order);
  const position = new Map(phases.map((p, i) => [p.id, i]));
  const pos = (m: Milestone) => position.get(m.phaseId) ?? phases.length;
  const started = (m: Milestone) => (m.status === 'in_progress' ? 0 : 1);
  const now = currentIdx < 0 ? 0 : currentIdx;

  const open = data.milestones
    .filter((m) => m.kind === 'task' && m.status !== 'done' && pos(m) <= now)
    // A real deadline comes first, then work already started, then plan order.
    .sort(
      (a, b) =>
        (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999') ||
        started(a) - started(b) ||
        pos(a) - pos(b) ||
        a.order - b.order,
    );
  const carried = open.filter((m) => pos(m) < now);
  const current = open.filter((m) => pos(m) === now);

  const over = new Set(data.projects.filter((p) => p.archived || p.status === 'retired').map((p) => p.id));
  const unproven = data.wins.filter((w) => !hasProof(w) && !(w.projectId && over.has(w.projectId))).sort(byNewest)[0];

  const asAction = (m: Milestone): Action =>
    pos(m) < now ? { kind: 'milestone', milestone: m, carriedFrom: phases[pos(m)] } : { kind: 'milestone', milestone: m };

  // One of each kind first, so an old backlog can't hide this phase's work.
  const queue: Action[] = [];
  if (carried[0]) queue.push(asAction(carried[0]));
  if (unproven) queue.push({ kind: 'proof', win: unproven });
  if (current[0]) queue.push(asAction(current[0]));
  for (const m of [...current.slice(1), ...carried.slice(1)]) queue.push(asAction(m));

  const shown = queue.slice(0, limit);
  const shownCarried = shown.filter((a) => a.kind === 'milestone' && a.carriedFrom).length;
  return { shown, moreCarried: carried.length - shownCarried };
}
