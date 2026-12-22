import { useState } from 'preact/hooks';
import { PROJECT_STATUS_LABELS, PROJECT_STATUSES, type Project, type ProjectStatus } from '../db/schema';
import { findProjectByName } from '../lib/projects';
import { Modal } from './Modal';

export interface ProjectFields {
  name: string;
  status?: ProjectStatus;
  summary?: string;
}

interface Props {
  /** The project being edited. Absent when adding one. */
  project?: Project;
  projects: Project[];
  onClose: () => void;
  onSave: (fields: ProjectFields) => Promise<void>;
}

/** Puts the edited fields on a project, dropping the ones left empty. */
export function applyProjectFields(p: Project, f: ProjectFields): Project {
  const { status: _s, summary: _m, ...rest } = p;
  const out: Project = { ...rest, name: f.name };
  if (f.status) out.status = f.status;
  if (f.summary) out.summary = f.summary;
  return out;
}

export function ProjectModal(props: Props & { open: boolean }) {
  return (
    <Modal open={props.open} title={props.project ? 'Edit project' : 'New project'} onClose={props.onClose}>
      <ProjectForm {...props} />
    </Modal>
  );
}

// Modal mounts its children only while open, so the fields start fresh each time.
function ProjectForm(props: Props) {
  const [name, setName] = useState(props.project?.name ?? '');
  const [status, setStatus] = useState<string>(props.project?.status ?? '');
  const [summary, setSummary] = useState(props.project?.summary ?? '');
  const [busy, setBusy] = useState(false);
  const same = findProjectByName(name, props.projects);
  const taken = !!same && same.id !== props.project?.id;

  return (
    <form
      class="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || taken || !name.trim()) return;
        setBusy(true);
        try {
          await props.onSave({
            name: name.trim(),
            status: (status || undefined) as ProjectStatus | undefined,
            summary: summary.trim() || undefined,
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label class="field">
        <span class="field-label">Name</span>
        <input type="text" required autoComplete="off" value={name} aria-invalid={taken} onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      {taken && (
        <p class="error-text small" role="alert">
          You already have a project with this name.
        </p>
      )}
      <label class="field">
        <span class="field-label">Status</span>
        <select value={status} onChange={(e) => setStatus(e.currentTarget.value)}>
          <option value="">Not set</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      <label class="field">
        <span class="field-label">
          Summary <span class="muted">(optional)</span>
        </span>
        <textarea
          rows={2}
          placeholder="What it does, or what it's waiting for"
          value={summary}
          onInput={(e) => setSummary(e.currentTarget.value)}
        />
      </label>
      <div class="modal-actions">
        <button type="button" class="btn" onClick={props.onClose}>
          Cancel
        </button>
        <button type="submit" class="btn btn-primary" disabled={busy || taken || !name.trim()}>
          {props.project ? 'Save' : 'Add project'}
        </button>
      </div>
    </form>
  );
}
