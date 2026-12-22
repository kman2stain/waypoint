import { useEffect, useRef, useState } from 'preact/hooks';
import { confirmAction } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { MilestoneSelect, ProjectSelect, projectChoiceValid, resolveProject } from '../components/LinkFields';
import { TagInput } from '../components/TagInput';
import { useLeaveGuard } from '../components/useLeaveGuard';
import { write, type WriteOp } from '../db/db';
import { useAll } from '../db/hooks';
import type { Milestone, Note, Phase, Project } from '../db/schema';
import { formatDateTime } from '../lib/format';
import { newId } from '../lib/ids';
import { extractHashtags, uniqueTags } from '../lib/tags';
import { canLeave, href, navigate } from '../router';

interface Draft {
  text: string;
  tags: string[];
  milestoneId: string; // '' = none
  projectId: string; // '' = none, NEW_PROJECT = create
  newProjectName: string;
}

/** Where to go after saving / cancelling. */
export function noteBackHref(forMilestone?: string): string {
  return forMilestone ? href('roadmap', 'm', forMilestone) : href('notes');
}

export function NoteForm(props: { id?: string; isNew?: boolean; forMilestone?: string; back?: string; onDone: () => void }) {
  const notes = useAll<Note>('notes');
  const milestones = useAll<Milestone>('milestones');
  const phases = useAll<Phase>('phases');
  const projects = useAll<Project>('projects');
  const existing = props.id ? notes?.find((n) => n.id === props.id) : undefined;
  const back = props.back ?? noteBackHref(props.forMilestone);

  const [draft, setDraft] = useState<Draft | null>(null);
  const original = useRef('');

  useEffect(() => {
    if (draft || !notes) return;
    let base: Draft | null = null;
    if (existing) {
      base = {
        text: existing.text,
        tags: [...existing.tags],
        milestoneId: existing.milestoneId ?? '',
        projectId: existing.projectId ?? '',
        newProjectName: '',
      };
    } else if (props.isNew) {
      base = { text: '', tags: [], milestoneId: props.forMilestone ?? '', projectId: '', newProjectName: '' };
    }
    if (base) {
      original.current = JSON.stringify(base);
      setDraft(base);
    }
  }, [notes, existing, draft, props.isNew, props.forMilestone]);

  const dirty = !!draft && JSON.stringify(draft) !== original.current;
  const bypass = useLeaveGuard(dirty, 'note');

  if (!notes || !milestones || !phases || !projects) return <p class="muted">Loading…</p>;
  if (props.id && !existing) {
    return (
      <EmptyState title="Note not found">
        <a href={href('notes')}>Back to Notes</a>
      </EmptyState>
    );
  }
  if (!draft) return null;

  const update = (fn: (d: Draft) => Draft) => setDraft((d) => (d ? fn(d) : d));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => update((d) => ({ ...d, [k]: v }));

  const valid = draft.text.trim().length > 0 && projectChoiceValid(draft.projectId, draft.newProjectName);
  const hashtagsInText = extractHashtags(draft.text).filter((t) => !draft.tags.includes(t));

  const cancel = async () => {
    if (!(await canLeave())) return;
    bypass.current = true;
    props.onDone();
  };

  const save = async () => {
    if (!valid) return;
    const now = new Date().toISOString();
    const { projectId, ops: projectOps } = resolveProject(draft.projectId, draft.newProjectName, projects, now);
    const ops: WriteOp[] = [...projectOps];

    const text = draft.text.trim();
    const note: Note = {
      id: existing?.id ?? newId(),
      text,
      // New notes pick up #hashtags like quick capture does. When editing, tags
      // stay exactly as chosen so a removed tag doesn't come back.
      tags: uniqueTags(existing ? draft.tags : [...draft.tags, ...extractHashtags(text)]),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    if (draft.milestoneId) note.milestoneId = draft.milestoneId;
    if (projectId) note.projectId = projectId;
    ops.push({ type: 'put', store: 'notes', value: note });

    await write(ops);
    bypass.current = true;
    props.onDone();
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirmAction({
      title: 'Delete this note?',
      body: "This can't be undone (unless you restore a backup).",
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await write([{ type: 'delete', store: 'notes', key: existing.id }]);
    bypass.current = true;
    await navigate(back);
  };

  return (
    <form
      class="stack"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h1 class="view-title">{existing ? 'Edit note' : 'New note'}</h1>
      {existing && (
        <p class="muted small" style={{ margin: 0 }}>
          Captured {formatDateTime(existing.createdAt)}
          {existing.updatedAt !== existing.createdAt && ` · edited ${formatDateTime(existing.updatedAt)}`}
        </p>
      )}

      <label class="field">
        <span class="field-label">Note</span>
        <textarea rows={6} required value={draft.text} onInput={(e) => set('text', e.currentTarget.value)} />
      </label>

      <div class="field">
        <label class="field-label" for="note-tags">
          Tags
        </label>
        <TagInput id="note-tags" tags={draft.tags} onChange={(tags) => set('tags', tags)} />
        {existing && hashtagsInText.length > 0 && (
          <button
            type="button"
            class="link-button small"
            style={{ marginTop: '0.4rem' }}
            onClick={() => update((d) => ({ ...d, tags: uniqueTags([...d.tags, ...hashtagsInText]) }))}
          >
            Add {hashtagsInText.map((t) => '#' + t).join(' ')} from the text
          </button>
        )}
      </div>

      <MilestoneSelect
        value={draft.milestoneId}
        phases={phases}
        milestones={milestones}
        onChange={(v) => set('milestoneId', v)}
      />

      <ProjectSelect
        id="note-project"
        value={draft.projectId}
        newName={draft.newProjectName}
        projects={projects}
        onChange={(v) => set('projectId', v)}
        onNewName={(v) => set('newProjectName', v)}
      />

      {existing && (
        <div style={{ paddingTop: '1rem' }}>
          <button type="button" class="btn btn-ghost btn-danger-text" onClick={remove}>
            Delete note
          </button>
        </div>
      )}

      <div class="save-bar">
        <button type="button" class="btn" onClick={cancel}>
          Cancel
        </button>
        <button type="submit" class="btn btn-primary" disabled={!valid || (!dirty && !!existing)}>
          {existing ? 'Save' : 'Add note'}
        </button>
      </div>
    </form>
  );
}
