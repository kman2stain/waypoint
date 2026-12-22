import { describe, expect, it } from 'vitest';
import type { Milestone, Phase, Project, Win } from '../src/db/schema';
import { nextActions, type Action } from '../src/lib/home';
import { currentPhaseIndex, phaseLabel } from '../src/lib/phases';
import { groupProjects } from '../src/lib/projects';

const t = { createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' };
const phase = (id: string, order: number, monthsFrom: number, monthsTo: number): Phase => ({ id, order, title: id, monthsFrom, monthsTo, ...t });
const ms = (id: string, phaseId: string, order: number, x: Partial<Milestone> = {}): Milestone => ({
  id, phaseId, order, title: id, kind: 'task', status: 'not_started', notes: '', evidence: [], ...t, ...x,
});
const win = (id: string, x: Partial<Win> = {}): Win => ({ id, title: id, ...t, ...x });
const project = (id: string, x: Partial<Project> = {}): Project => ({ id, name: id, archived: false, ...t, ...x });
const phases = [phase('p1', 1, 0, 1), phase('p2', 2, 1, 6), phase('p3', 3, 6, 18)];
const ids = (a: Action[]) => a.map((x) => (x.kind === 'proof' ? x.win.id : x.milestone.id));

describe('nextActions', () => {
  it('mixes carried-over work, a win without proof and this phase', () => {
    const r = nextActions(
      {
        phases,
        milestones: [
          ms('a', 'p1', 1, { status: 'in_progress' }),
          ms('b', 'p1', 2),
          ms('done', 'p1', 3, { status: 'done' }),
          ms('c', 'p2', 1),
          ms('d', 'p2', 2, { status: 'in_progress' }),
          ms('later', 'p3', 1),
        ],
        wins: [win('w')],
        projects: [],
      },
      1,
    );
    expect(ids(r.shown)).toEqual(['a', 'w', 'd']);
    expect(r.moreCarried).toBe(1);
  });

  it('puts a deadline first, and skips gates, proven wins and retired projects', () => {
    const r = nextActions(
      {
        phases,
        milestones: [ms('x', 'p2', 1, { status: 'in_progress' }), ms('due', 'p2', 2, { targetDate: '2026-12-30' }), ms('gate', 'p2', 0, { kind: 'gate' })],
        wins: [win('proven', { source: 'email' }), win('gone', { projectId: 'old' })],
        projects: [project('old', { status: 'retired' })],
      },
      1,
    );
    expect(ids(r.shown)).toEqual(['due', 'x']);
  });

  it('has nothing to show when everything is done', () => {
    expect(nextActions({ phases, milestones: [], wins: [], projects: [] }, -1)).toEqual({ shown: [], moreCarried: 0 });
  });
});

describe('phases', () => {
  it('uses real months, or the title before a start date is set', () => {
    expect(phaseLabel(phases[0], '2026-11-21', 'en-US')).toBe('Nov – Dec 2026');
    expect(phaseLabel(phases[1], '2026-11-21', 'en-US')).toBe('Dec 2026 – May 2027');
    expect(phaseLabel(phases[0], undefined)).toBe('p1');
    expect(currentPhaseIndex(phases, 1)).toBe(1);
    expect(currentPhaseIndex(phases, undefined)).toBe(-1);
  });
});

describe('groupProjects', () => {
  it('orders by status and leaves out empty groups', () => {
    const g = groupProjects([project('z'), project('b', { status: 'retired' }), project('a', { status: 'live' }), project('c', { archived: true })]);
    expect(g.map((x) => [x.status, x.projects.map((p) => p.id)])).toEqual([
      ['live', ['a']],
      [undefined, ['z']],
      ['retired', ['b', 'c']],
    ]);
  });
});
