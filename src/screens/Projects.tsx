import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { applyProjectFields, ProjectModal, type ProjectFields } from '../components/ProjectModal';
import { Chevron, ProjectStatusIcon } from '../components/StatusIcon';
import { put } from '../db/db';
import { useAll } from '../db/hooks';
import { PROJECT_STATUS_LABELS, type Milestone, type Note, type Project, type ProjectStatus, type Win } from '../db/schema';
import { plural } from '../lib/format';
import { newId } from '../lib/ids';
import { groupProjects, projectItems, type ProjectItems } from '../lib/projects';
import { rankWins, winResult } from '../lib/wins';
import { href, navigate } from '../router';

/** Its best number if there is one, else the user's own summary, else what's linked. */
function subline(p: Project, items: ProjectItems): string {
  if (p.summary) return p.summary;
  const best = rankWins(items.wins)[0];
  const result = best && winResult(best);
  if (result) return [result, best.unit].filter(Boolean).join(' ');
  const parts: string[] = [];
  if (items.notes.length) parts.push(plural(items.notes.length, 'note'));
  if (items.wins.length) parts.push(plural(items.wins.length, 'win'));
  return parts.join(', ') || 'Nothing linked yet';
}

const groupLabel = (s: ProjectStatus | undefined) => (s ? PROJECT_STATUS_LABELS[s] : 'Set a status');

export function Projects(props: { adding?: boolean }) {
  const projects = useAll<Project>('projects');
  const milestones = useAll<Milestone>('milestones');
  const notes = useAll<Note>('notes');
  const wins = useAll<Win>('wins');

  if (!projects || !milestones || !notes || !wins) return <p class="muted">Loading…</p>;

  const add = async (fields: ProjectFields) => {
    const now = new Date().toISOString();
    const project = applyProjectFields({ id: newId(), name: fields.name, archived: false, createdAt: now, updatedAt: now }, fields);
    await put('projects', project);
    await navigate(href('projects', 'p', project.id));
  };

  return (
    <div>
      {projects.length === 0 ? (
        <EmptyState title="No projects yet">
          Tap + to add one, or choose "+ New project…" while editing a milestone, note or win.
        </EmptyState>
      ) : (
        groupProjects(projects).map((g) => (
          <section class="group" key={g.status ?? 'none'}>
            <h2 class="group-title">
              <ProjectStatusIcon status={g.status} />
              {groupLabel(g.status)} <span class="muted">{g.projects.length}</span>
            </h2>
            <ul class="list">
              {g.projects.map((p) => (
                <li key={p.id}>
                  <Link class="row" href={href('projects', 'p', p.id)}>
                    <span class="row-main">
                      <strong class="row-title">{p.name}</strong>
                      <span class="row-sub clamp-2">{subline(p, projectItems(p.id, { milestones, notes, wins }))}</span>
                    </span>
                    <Chevron />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <ProjectModal open={!!props.adding} projects={projects} onClose={() => navigate(href('projects'))} onSave={add} />
    </div>
  );
}
