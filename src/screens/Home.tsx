import { Link } from '../components/Link';
import { Chevron } from '../components/StatusIcon';
import { useAll, useMeta } from '../db/hooks';
import { STATUS_LABELS, type Milestone, type Phase, type Project, type Win } from '../db/schema';
import { addMonths, formatDate, formatMonth, monthsSince } from '../lib/dates';
import { plural } from '../lib/format';
import { nextActions, type Action } from '../lib/home';
import { currentPhaseIndex, phaseLabel } from '../lib/phases';
import { byNewest, hasProof, rankWins, winResult } from '../lib/wins';
import { href, hrefFromHome } from '../router';
import { StartDate } from './Roadmap';

export function Home() {
  const phases = useAll<Phase>('phases');
  const milestones = useAll<Milestone>('milestones');
  const projects = useAll<Project>('projects');
  const wins = useAll<Win>('wins');
  const meta = useMeta();

  if (!phases || !milestones || !projects || !wins || !meta) return <p class="muted">Loading…</p>;

  const start = meta.startDate;
  const elapsed = start ? monthsSince(start) : undefined;
  const sorted = [...phases].sort((a, b) => a.order - b.order);
  const idx = currentPhaseIndex(sorted, elapsed);
  const phase = sorted[idx];
  const planMonths = Math.max(0, ...sorted.map((p) => p.monthsTo));

  const { shown, moreCarried } = nextActions({ phases, milestones, wins, projects }, idx);
  const top = rankWins(wins).find((w) => winResult(w) && hasProof(w));
  const latest = [...wins].sort(byNewest).find((w) => w.id !== top?.id);
  const live = projects.filter((p) => p.status === 'live' && !p.archived).length;
  const gate = milestones
    .filter((m) => m.kind === 'gate' && m.status !== 'done' && m.gateMonth !== undefined)
    .sort((a, b) => a.gateMonth! - b.gateMonth!)[0];

  const title = phase
    ? phaseLabel(phase, start)
    : elapsed === undefined
      ? 'Home'
      : elapsed < 0
        ? `Starts ${formatDate(start!)}`
        : 'Plan complete';

  return (
    <div class="home">
      <header class="home-head">
        <div class="home-title">
          <h1>{title}</h1>
          {phase && (
            <span class="muted small">
              Month {elapsed! + 1} of {planMonths}
            </span>
          )}
        </div>
        {phase && <PhaseBar items={milestones.filter((m) => m.phaseId === phase.id)} />}
        {!phase && (
          <Link class="text-link" href={href('roadmap')}>
            Full roadmap
          </Link>
        )}
      </header>

      {!start && <StartDate meta={meta} />}

      {shown.length > 0 && (
        <section>
          <h2 class="home-h2">Do next</h2>
          <ul class="list">
            {shown.map((a) => (
              <li key={a.kind === 'proof' ? a.win.id : a.milestone.id}>
                <ActionRow action={a} start={start} projects={projects} />
              </li>
            ))}
            {moreCarried > 0 && (
              <li>
                <Link class="row row-link" href={href('roadmap')}>
                  {moreCarried} more carried over
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

      <section>
        <div class="home-h2-row">
          <h2 class="home-h2">{top ? 'Strongest win' : 'Wins'}</h2>
          {wins.length > 0 && (
            <Link class="text-link" href={href('wins')}>
              All {plural(wins.length, 'win')}
            </Link>
          )}
        </div>
        <div class="home-wins">
          {top && (
            <Link class="result result-proven" href={hrefFromHome('wins', top.id)}>
              <span class="result-value">{winResult(top)}</span>
              <span>{[top.unit, top.title].filter(Boolean).join(' · ')}</span>
            </Link>
          )}
          {latest && (
            <Link class="card card-link" href={hrefFromHome('wins', latest.id)}>
              <span class="row-main">
                <span class="row-sub">Latest</span>
                <strong>{latest.title}</strong>
                {!hasProof(latest) && <span class="small warn-ink">No proof yet</span>}
              </span>
              <Chevron />
            </Link>
          )}
          {wins.length === 0 && (
            <Link class="card card-link" href={href('wins', 'new')}>
              <span class="row-main">
                <strong>Log your first win</strong>
                <span class="row-sub">Anything you changed or delivered.</span>
              </span>
              <Chevron />
            </Link>
          )}
        </div>
      </section>

      {(live > 0 || (gate && start)) && (
        <div class="home-foot">
          {live > 0 && (
            <Link class="text-link" href={href('projects')}>
              {plural(live, 'project')} live
            </Link>
          )}
          {gate && start && (
            <Link class="text-link" href={hrefFromHome('roadmap', gate.id)}>
              Decision gate {formatMonth(addMonths(start, gate.gateMonth!))}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function PhaseBar(props: { items: Milestone[] }) {
  const done = props.items.filter((m) => m.status === 'done').length;
  const active = props.items.filter((m) => m.status === 'in_progress').length;
  const label = `${done} of ${props.items.length} done${active ? `, ${active} in progress` : ''}`;
  return (
    <>
      <div class="segments" aria-hidden="true">
        {props.items.map((_, i) => (
          <span key={i} class={i < done ? 'seg-done' : i < done + active ? 'seg-active' : ''} />
        ))}
      </div>
      <div class="home-h2-row">
        <span class="muted small">{label}</span>
        <Link class="text-link" href={href('roadmap')}>
          Full roadmap
        </Link>
      </div>
    </>
  );
}

function ActionRow(props: { action: Action; start?: string; projects: Project[] }) {
  const { action: a } = props;
  if (a.kind === 'proof') {
    return (
      <Link class="row" href={hrefFromHome('wins', a.win.id, 'edit', 'source')}>
        <span class="row-main">
          <strong>Get proof for a win</strong>
          <span class="row-sub">{a.win.title}</span>
        </span>
        <Chevron />
      </Link>
    );
  }
  const m = a.milestone;
  const project = props.projects.find((p) => p.id === m.projectId);
  const sub = m.targetDate
    ? `Target ${formatDate(m.targetDate)}`
    : project?.status === 'waiting' && project.summary
      ? project.summary
      : a.carriedFrom
        ? `Carried over from ${phaseLabel(a.carriedFrom, props.start)}`
        : STATUS_LABELS[m.status];
  return (
    <Link class="row" href={hrefFromHome('roadmap', m.id)}>
      <span class="row-main">
        <strong>{m.title}</strong>
        <span class={a.carriedFrom ? 'row-sub warn-ink' : 'row-sub'}>{sub}</span>
      </span>
      <Chevron />
    </Link>
  );
}
