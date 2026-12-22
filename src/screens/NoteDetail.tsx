import { useEffect, useState } from 'preact/hooks';
import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { Chevron } from '../components/StatusIcon';
import { ViewHead } from '../components/ViewHead';
import { useAll } from '../db/hooks';
import type { Milestone, Note, Project } from '../db/schema';
import { formatDateTime } from '../lib/format';
import { href } from '../router';
import { NoteForm } from './NoteForm';

/** A note to read. Edit swaps in the form. */
export function NoteDetail(props: { id: string; back?: string }) {
  const [editing, setEditing] = useState(false);
  useEffect(() => window.scrollTo(0, 0), [editing]);
  return editing ? (
    <NoteForm id={props.id} back={props.back} onDone={() => setEditing(false)} />
  ) : (
    <NoteView id={props.id} onEdit={() => setEditing(true)} />
  );
}

function NoteView(props: { id: string; onEdit: () => void }) {
  const notes = useAll<Note>('notes');
  const milestones = useAll<Milestone>('milestones');
  const projects = useAll<Project>('projects');

  if (!notes || !milestones || !projects) return <p class="muted">Loading…</p>;
  const note = notes.find((n) => n.id === props.id);
  if (!note) {
    return (
      <EmptyState title="Note not found">
        <Link href={href('notes')}>Back to Notes</Link>
      </EmptyState>
    );
  }
  const project = projects.find((p) => p.id === note.projectId);
  const milestone = milestones.find((m) => m.id === note.milestoneId);

  return (
    <div class="view">
      <ViewHead title="Note" onEdit={props.onEdit} />
      <p class="muted view-meta">{formatDateTime(note.createdAt)}</p>
      <p class="view-text">{note.text}</p>
      {note.tags.length > 0 && (
        <div class="note-tags">
          {note.tags.map((t) => (
            <span key={t} class="chip chip-static">
              #{t}
            </span>
          ))}
        </div>
      )}
      {(project || milestone) && (
        <section class="group">
          <h2 class="group-title">Part of</h2>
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
            {milestone && (
              <li>
                <Link class="row" href={href('roadmap', 'm', milestone.id)}>
                  <span class="row-main">
                    <strong>{milestone.title}</strong>
                    <span class="row-sub">Milestone</span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
