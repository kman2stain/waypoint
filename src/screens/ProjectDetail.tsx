import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { confirmAction } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { applyProjectFields, ProjectModal, type ProjectFields } from '../components/ProjectModal';
import { Chevron, ProjectStatusIcon, StatusIcon } from '../components/StatusIcon';
import { ViewHead } from '../components/ViewHead';
import { put, write } from '../db/db';
import { useAll, useMeta } from '../db/hooks';
import { PROJECT_STATUS_LABELS, STATUS_LABELS, type Milestone, type Note, type Phase, type Project, type Win } from '../db/schema';
import { formatDate } from '../lib/dates';
import { formatDateTime, plural } from '../lib/format';
import { phaseLabel } from '../lib/phases';
import { deleteProjectOps, projectItems } from '../lib/projects';
import { hasProof, rankWins, winResult } from '../lib/wins';
import { href, hrefFromProject, navigate } from '../router';

function Section(props: { title: string; children: ComponentChildren }) {
  return (
    <section class="group">
      <h2 class="group-title">{props.title}</h2>
      <ul class="list">{props.children}</ul>
    </section>
  );
}

export function ProjectDetail(props: { id: string }) {
  const projects = useAll<Project>('projects');
  const milestones = useAll<Milestone>('milestones');
  const phases = useAll<Phase>('phases');
  const notes = useAll<Note>('notes');
  const wins = useAll<Win>('wins');
  const meta = useMeta();
  const [editing, setEditing] = useState(false);

  if (!projects || !milestones || !phases || !notes || !wins) return <p class="muted">Loading…</p>;

  const project = projects.find((p) => p.id === props.id);
  if (!project) {
    return (
      <EmptyState title="Project not found">
        <Link href={href('projects')}>Back to Projects</Link>
      </EmptyState>
    );
  }

  const all = { milestones, notes, wins };
  const items = projectItems(project.id, all);
  const phaseById = new Map(phases.map((p) => [p.id, p]));
  const msTitle = new Map(milestones.map((m) => [m.id, m.title]));
  const phaseOrder = (m: Milestone) => phaseById.get(m.phaseId)?.order ?? 0;
  const linkedMilestones = [...items.milestones].sort((a, b) => phaseOrder(a) - phaseOrder(b) || a.order - b.order);
  const linkedNotes = [...items.notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const linkedWins = rankWins(items.wins);
  const top = linkedWins.find((w) => winResult(w));
  const noProof = linkedWins.find((w) => !hasProof(w));
  const status = project.archived ? 'retired' : project.status;
  const retired = status === 'retired';

  // Say why an item is here when it has no project of its own.
  const via = (r: Note | Win) => (!r.projectId && r.milestoneId ? `via ${msTitle.get(r.milestoneId)}` : null);

  const save = async (fields: ProjectFields) => {
    await put('projects', { ...applyProjectFields(project, fields), updatedAt: new Date().toISOString() });
    setEditing(false);
  };

  const remove = async () => {
    const ops = deleteProjectOps(project.id, all, new Date().toISOString());
    const linked = ops.length - 1;
    const keep = linked ? ` The ${plural(linked, 'item')} linked to it will be kept, just unlinked.` : '';
    const ok = await confirmAction({
      title: 'Delete this project?',
      body: `"${project.name}" will be removed.${keep} This can't be undone (unless you restore a backup).`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await write(ops);
    await navigate(href('projects'));
  };

  const todo = retired
    ? []
    : [
        linkedWins[0] && !top && { key: 'number', title: 'Add a result', sub: 'A before and after, or one number', win: linkedWins[0], field: 'before' },
        noProof && { key: 'proof', title: 'Add proof', sub: noProof.title, win: noProof, field: 'source' },
      ].filter((t) => !!t);

  return (
    <div class="view">
      <ViewHead title={project.name} onEdit={() => setEditing(true)} />
      <p class={`pstatus-line pstatus-${status ?? 'none'}`}>
        <ProjectStatusIcon status={status} />
        {status ? (
          <strong>{PROJECT_STATUS_LABELS[status]}</strong>
        ) : (
          <button type="button" class="text-link" onClick={() => setEditing(true)}>
            Set a status
          </button>
        )}
      </p>
      {project.summary && <p class="view-lead">{project.summary}</p>}

      {top && (
        <Link class={`result ${hasProof(top) ? 'result-proven' : 'result-unproven'}`} href={hrefFromProject('wins', top.id, project.id)}>
          <span class="result-value">{winResult(top)}</span>
          {top.unit && <span>{top.unit}</span>}
          <span class="small">{hasProof(top) ? `Proof: ${top.source}` : 'Your own figure, no proof yet'}</span>
        </Link>
      )}

      {todo.length > 0 && (
        <Section title="To make this CV-ready">
          {todo.map((t) => (
            <li key={t.key}>
              <Link class="row" href={hrefFromProject('wins', t.win.id, project.id, 'edit', t.field)}>
                <span class="row-main">
                  <strong>{t.title}</strong>
                  <span class="row-sub">{t.sub}</span>
                </span>
                <Chevron />
              </Link>
            </li>
          ))}
        </Section>
      )}

      {linkedWins.length > 0 && (
        <Section title="Wins">
          {linkedWins.map((w) => (
            <li key={w.id}>
              <Link class="row" href={hrefFromProject('wins', w.id, project.id)}>
                <span class="row-main">
                  <strong>{w.title}</strong>
                  <span class="row-sub">
                    {[w.date ? formatDate(w.date) : null, hasProof(w) ? 'Has proof' : 'No proof yet', via(w)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Chevron />
              </Link>
            </li>
          ))}
        </Section>
      )}

      {linkedMilestones.length > 0 && (
        <Section title="Milestones">
          {linkedMilestones.map((m) => {
            const phase = phaseById.get(m.phaseId);
            return (
              <li key={m.id}>
                <Link class="row" href={hrefFromProject('roadmap', m.id, project.id)}>
                  <StatusIcon status={m.status} />
                  <span class="row-main">
                    <span class="row-title">{m.title}</span>
                    <span class="row-sub">
                      {[STATUS_LABELS[m.status], phase && phaseLabel(phase, meta?.startDate)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            );
          })}
        </Section>
      )}

      {linkedNotes.length > 0 && (
        <Section title="Notes">
          {linkedNotes.map((n) => (
            <li key={n.id}>
              <Link class="row" href={hrefFromProject('notes', n.id, project.id)}>
                <span class="row-main">
                  <span class="note-text">{n.text}</span>
                  <span class="row-sub">{[formatDateTime(n.createdAt), via(n)].filter(Boolean).join(' · ')}</span>
                </span>
                <Chevron />
              </Link>
            </li>
          ))}
        </Section>
      )}

      {!linkedWins.length && !linkedMilestones.length && !linkedNotes.length && (
        <p class="muted">Nothing linked yet. Choose this project when editing a milestone, note or win.</p>
      )}

      <button type="button" class="btn btn-ghost btn-danger-text view-delete" onClick={remove}>
        Delete project
      </button>

      <ProjectModal open={editing} project={project} projects={projects} onClose={() => setEditing(false)} onSave={save} />
    </div>
  );
}
