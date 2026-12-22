import { useState } from 'preact/hooks';
import { Modal } from '../components/Modal';
import { Chevron, StatusIcon } from '../components/StatusIcon';
import { put } from '../db/db';
import { useAll, useMeta } from '../db/hooks';
import { STATUS_LABELS, type Meta, type Milestone, type Phase, type Project } from '../db/schema';
import { addMonths, formatDate, formatMonth, isISODate, monthsSince, todayISO } from '../lib/dates';
import { currentPhaseIndex, phaseLabel } from '../lib/phases';
import { href } from '../router';

export function Roadmap() {
  const phases = useAll<Phase>('phases');
  const milestones = useAll<Milestone>('milestones');
  const projects = useAll<Project>('projects');
  const meta = useMeta();
  const [openPhases, setOpenPhases] = useState(loadOpenPhases);
  const togglePhase = (id: string, open: boolean) => {
    const next = { ...openPhases, [id]: open };
    setOpenPhases(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: the choice lasts until the app closes */
    }
  };

  if (!phases || !milestones || !projects) return <p class="muted">Loading…</p>;

  const start = meta?.startDate;
  const elapsed = start ? monthsSince(start) : undefined;
  const projName = new Map(projects.map((p) => [p.id, p.name]));
  const sortedPhases = [...phases].sort((a, b) => a.order - b.order);
  const currentIdx = currentPhaseIndex(sortedPhases, elapsed);

  return (
    <div>
      {sortedPhases.map((phase, idx) => {
        const items = milestones.filter((m) => m.phaseId === phase.id).sort((a, b) => a.order - b.order);
        const done = items.filter((m) => m.status === 'done').length;
        const isCurrent = idx === currentIdx;
        // Default view: the current phase, the next one, and earlier phases with unfinished work.
        const defaultOpen =
          currentIdx === -1 ||
          idx === currentIdx ||
          idx === currentIdx + 1 ||
          (idx < currentIdx && done < items.length);
        const open = openPhases[phase.id] ?? defaultOpen;
        return (
          <section class={`phase${isCurrent ? ' phase-current' : ''}`} key={phase.id} aria-labelledby={`ph-${phase.id}`}>
            <div class="phase-head">
              <h2>
                <button
                  type="button"
                  class="phase-toggle"
                  id={`ph-${phase.id}`}
                  aria-expanded={open}
                  aria-controls={`pl-${phase.id}`}
                  onClick={() => togglePhase(phase.id, !open)}
                >
                  <svg class="phase-chevron" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  {phaseLabel(phase, start)}
                </button>
                {isCurrent && <span class="badge badge-accent">Now</span>}
              </h2>
              <span class={`phase-count${done === items.length && items.length ? ' phase-count-done' : ''}`}>
                {done}/{items.length}
              </span>
            </div>
            <div
              class="progress"
              role="progressbar"
              aria-label={`${phaseLabel(phase, start)} progress`}
              aria-valuemin={0}
              aria-valuemax={items.length}
              aria-valuenow={done}
            >
              <span style={{ width: items.length ? `${(done / items.length) * 100}%` : '0%' }} />
            </div>

            {open && (
              <div id={`pl-${phase.id}`}>
                <ul class="list">
                  {items.map((m) => (
                    <li key={m.id}>
                      <a class="row" href={href('roadmap', 'm', m.id)}>
                        <StatusIcon status={m.status} />
                        <span class="row-main">
                          {m.kind === 'gate' && (
                            <span class="badge badge-warn">
                              Decision gate{m.gateMonth !== undefined ? ` · month ${m.gateMonth}` : ''}
                              {start && m.gateMonth !== undefined ? ` · ${formatMonth(addMonths(start, m.gateMonth))}` : ''}
                            </span>
                          )}
                          <span class={`row-title${m.status === 'done' ? ' row-title-done' : ''}`}>{m.title}</span>
                          <span class="row-sub">{rowSub(m, m.projectId ? projName.get(m.projectId) : undefined)}</span>
                        </span>
                        <Chevron />
                      </a>
                    </li>
                  ))}
                </ul>
                <a class="btn btn-ghost add-btn" href={href('roadmap', 'new', phase.id)}>
                  + Add milestone
                </a>
              </div>
            )}
          </section>
        );
      })}

      <div style={{ marginTop: '1.75rem' }}>
        <StartDate meta={meta} />
      </div>
    </div>
  );
}

// ---- which phases are expanded: remembered on this device only
const OPEN_KEY = 'waypoint.ui.openPhases';

function loadOpenPhases(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

function rowSub(m: Milestone, project?: string): string {
  const parts: string[] = [STATUS_LABELS[m.status]];
  if (m.targetDate) parts.push(`Target ${formatDate(m.targetDate)}`);
  if (m.evidence.length) parts.push(`${m.evidence.length} evidence`);
  if (project) parts.push(project);
  return parts.join(' · ');
}

export function StartDate(props: { meta: Meta | undefined }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const start = props.meta?.startDate;

  const openEditor = () => {
    setValue(start ?? todayISO());
    setOpen(true);
  };

  const save = async (next: string | undefined) => {
    if (!props.meta) return;
    const meta: Meta = { ...props.meta };
    if (next) meta.startDate = next;
    else delete meta.startDate;
    await put('meta', meta);
    setOpen(false);
  };

  return (
    <div class="card start-card">
      {start ? (
        <>
          <div class="start-row">
            <span class="muted small">
              Plan started <strong>{formatDate(start)}</strong>
            </span>
            <button type="button" class="text-link" onClick={openEditor}>
              Change
            </button>
          </div>
        </>
      ) : (
        <div>
          <p style={{ marginTop: 0 }}>Set your plan's start date to see real months for each phase and decision gate.</p>
          <button type="button" class="btn btn-primary" onClick={openEditor}>
            Set start date
          </button>
        </div>
      )}

      <Modal open={open} title="Plan start date" onClose={() => setOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (isISODate(value)) save(value);
          }}
        >
          <label class="field">
            <span class="field-label">Day 1 of your plan</span>
            <input type="date" required value={value} onInput={(e) => setValue(e.currentTarget.value)} />
          </label>
          <div class="modal-actions">
            {start && (
              <button type="button" class="btn btn-ghost" onClick={() => save(undefined)}>
                Clear
              </button>
            )}
            <button type="button" class="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" class="btn btn-primary" disabled={!isISODate(value)}>
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
