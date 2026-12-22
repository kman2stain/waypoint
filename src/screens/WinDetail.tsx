import { useEffect, useState } from 'preact/hooks';
import { BulletText } from '../components/BulletText';
import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { Chevron } from '../components/StatusIcon';
import { ViewHead } from '../components/ViewHead';
import { useAll } from '../db/hooks';
import type { Milestone, Project, Win } from '../db/schema';
import { copyText } from '../lib/clipboard';
import { buildCvBullet } from '../lib/cvBullet';
import { formatDate } from '../lib/dates';
import { hasProof, winResult } from '../lib/wins';
import { href, navigate } from '../router';
import { WinForm } from './WinForm';

/** A win to read. Edit (or a link straight to a field) swaps in the form. */
export function WinDetail(props: { id: string; back?: string; editField?: string }) {
  const direct = props.editField !== undefined;
  const [editing, setEditing] = useState(direct);
  const [focus, setFocus] = useState(props.editField);
  useEffect(() => window.scrollTo(0, 0), [editing]);

  const edit = (field?: string) => {
    setFocus(field);
    setEditing(true);
  };

  if (editing) {
    const done = () => (direct ? void navigate(props.back ?? href('wins')) : setEditing(false));
    return <WinForm id={props.id} back={props.back} focus={focus} onDone={done} />;
  }
  return <WinView id={props.id} onEdit={edit} />;
}

function WinView(props: { id: string; onEdit: (field?: string) => void }) {
  const wins = useAll<Win>('wins');
  const milestones = useAll<Milestone>('milestones');
  const projects = useAll<Project>('projects');
  const [copyMsg, setCopyMsg] = useState('');

  if (!wins || !milestones || !projects) return <p class="muted">Loading…</p>;
  const win = wins.find((w) => w.id === props.id);
  if (!win) {
    return (
      <EmptyState title="Win not found">
        <Link href={href('wins')}>Back to Wins</Link>
      </EmptyState>
    );
  }

  const result = winResult(win);
  const proof = hasProof(win);
  const project = projects.find((p) => p.id === win.projectId);
  const milestone = milestones.find((m) => m.id === win.milestoneId);
  const bullet = buildCvBullet(win);

  const copy = async () => {
    const ok = await copyText(bullet.text);
    setCopyMsg(
      !ok
        ? "Couldn't copy. Press and hold the text to copy it."
        : bullet.missing.length
          ? 'Copied. Fill in the highlighted placeholder before using it.'
          : result && !proof
            ? 'Copied. This number has no proof yet.'
            : 'Copied.',
    );
  };

  return (
    <div class="view">
      <ViewHead title={win.title} onEdit={() => props.onEdit()} />
      {win.date && <p class="muted view-meta">{formatDate(win.date)}</p>}

      {result && (
        <div class={`result ${proof ? 'result-proven' : 'result-unproven'}`}>
          <span class="result-value">{result}</span>
          {win.unit && <span>{win.unit}</span>}
          {!proof && <span class="small">Your own figure, no proof yet</span>}
        </div>
      )}

      {win.context && <p class="view-text">{win.context}</p>}

      <section class="group">
        <h2 class="group-title">Proof</h2>
        {proof ? (
          <p class="view-text">{win.source}</p>
        ) : (
          <button type="button" class="btn btn-outline" onClick={() => props.onEdit('source')}>
            + Add proof
          </button>
        )}
      </section>

      <section class="group">
        <h2 class="group-title">CV line</h2>
        <div class="card">
          <p class="cv-preview">
            <BulletText text={bullet.text} />
          </p>
          <div class="button-row">
            <button type="button" class="btn btn-soft" onClick={copy}>
              Copy for CV
            </button>
            {!result && (
              <button type="button" class="btn btn-outline" onClick={() => props.onEdit('before')}>
                + Add number
              </button>
            )}
          </div>
          <p class="muted small copy-msg" role="status" aria-live="polite">
            {copyMsg}
          </p>
        </div>
      </section>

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
