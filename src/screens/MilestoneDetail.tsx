import { useEffect, useState } from 'preact/hooks';
import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { Chevron, StatusIcon } from '../components/StatusIcon';
import { ViewHead } from '../components/ViewHead';
import { useAll, useMeta } from '../db/hooks';
import { STATUS_LABELS, type Milestone, type Note, type Phase, type Project, type Win } from '../db/schema';
import { addMonths, formatDate, formatMonth } from '../lib/dates';
import { formatDateTime } from '../lib/format';
import { phaseLabel } from '../lib/phases';
import { href } from '../router';
import { MilestoneForm } from './MilestoneForm';

/** A milestone to read. Edit swaps in the form. */
export function MilestoneDetail(props: { id: string; back?: string }) {
  const [editing, setEditing] = useState(false);
  useEffect(() => window.scrollTo(0, 0), [editing]);
  return editing ? (
    <MilestoneForm id={props.id} back={props.back} onDone={() => setEditing(false)} />
  ) : (
    <MilestoneView id={props.id} onEdit={() => setEditing(true)} />
  );
}

function MilestoneView(props: { id: string; onEdit: () => void }) {
  const milestones = useAll<Milestone>('milestones');
  const phases = useAll<Phase>('phases');
  const projects = useAll<Project>('projects');
  const notes = useAll<Note>('notes');
  const wins = useAll<Win>('wins');
  const meta = useMeta();

  if (!milestones || !phases || !projects || !notes || !wins) return <p class="muted">Loading…</p>;
  const m = milestones.find((x) => x.id === props.id);
  if (!m) {
    return (
      <EmptyState title="Milestone not found">
        <Link href={href('roadmap')}>Back to Roadmap</Link>
      </EmptyState>
    );
  }
  const start = meta?.startDate;
  const phase = phases.find((p) => p.id === m.phaseId);
  const project = projects.find((p) => p.id === m.projectId);
  const linkedNotes = notes.filter((n) => n.milestoneId === m.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const linkedWins = wins.filter((w) => w.milestoneId === m.id);

  return (
    <div class="view">
      <ViewHead title={m.title} long onEdit={props.onEdit} />
      {m.kind === 'gate' && (
        <p style={{ margin: 0 }}>
          <span class="badge badge-warn">
            Decision gate
            {m.gateMonth !== undefined && (start ? ` · ${formatMonth(addMonths(start, m.gateMonth))}` : ` · month ${m.gateMonth}`)}
          </span>
        </p>
      )}
      <p class="ms-status">
        <StatusIcon status={m.status} />
        <span>
          <strong>{STATUS_LABELS[m.status]}</strong>
          {phase && <span class="muted"> · {phaseLabel(phase, start)}</span>}
        </span>
      </p>
      {m.targetDate && <p class="view-meta">Target {formatDate(m.targetDate)}</p>}
      {m.notes.trim() && <p class="view-text">{m.notes}</p>}

      {(m.evidence.length > 0 || m.status === 'done') && (
        <section class="group">
          <h2 class="group-title">Evidence</h2>
          {m.evidence.length > 0 ? (
            <ul class="list">
              {m.evidence.map((e) => (
                <li key={e.id} class="evidence-item">
                  <span class="view-text">{e.text}</span>
                  {(e.date || e.confirmedBy) && (
                    <span class="row-sub">{[e.date && formatDate(e.date), e.confirmedBy].filter(Boolean).join(' · ')}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <button type="button" class="btn btn-outline" onClick={props.onEdit}>
              + Add evidence
            </button>
          )}
        </section>
      )}

      {(project || linkedWins.length > 0) && (
        <section class="group">
          <h2 class="group-title">Linked</h2>
          <ul class="list">
            {project && (
              <li>
                <Link class="row" href={href('projects', 'p', project.id)}>
                  <span class="row-main">
                    <strong>{project.name}</strong>
                    <span class="row-sub">Project</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            )}
            {linkedWins.map((w) => (
              <li key={w.id}>
                <Link class="row" href={href('wins', 'w', w.id)}>
                  <span class="row-main">
                    <strong>{w.title}</strong>
                    <span class="row-sub">Win</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section class="group">
        <h2 class="group-title">Notes</h2>
        {linkedNotes.length > 0 && (
          <ul class="list">
            {linkedNotes.map((n) => (
              <li key={n.id}>
                <Link class="row" href={href('notes', 'n', n.id)}>
                  <span class="row-main">
                    <span class="note-text">{n.text}</span>
                    <span class="row-sub">{formatDateTime(n.createdAt)}</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link class="btn btn-outline" href={href('notes', 'new', m.id)}>
          + Add note
        </Link>
      </section>
    </div>
  );
}
