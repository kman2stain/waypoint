import type { FunctionComponent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { HomeIcon, MoreIcon, NotesIcon, ProjectsIcon, WinsIcon } from './components/Icons';
import { Link } from './components/Link';
import { UpdateToast } from './components/UpdateToast';
import { ensureSeeded } from './db/seed';
import { requestPersistentStorage } from './lib/device';
import { editField, fromHome, href, navigate, originProject, type Route, type Tab, useRoute } from './router';
import { Home } from './screens/Home';
import { MilestoneDetail } from './screens/MilestoneDetail';
import { REMINDER_KINDS, type Reminder } from './db/schema';
import { More } from './screens/More';
import { ReminderDetail } from './screens/ReminderDetail';
import { Reminders } from './screens/Reminders';
import { MilestoneForm } from './screens/MilestoneForm';
import { NoteDetail } from './screens/NoteDetail';
import { NoteForm, noteBackHref } from './screens/NoteForm';
import { Notes } from './screens/Notes';
import { WinDetail } from './screens/WinDetail';
import { WinForm } from './screens/WinForm';
import { Wins } from './screens/Wins';
import { ProjectDetail } from './screens/ProjectDetail';
import { Projects } from './screens/Projects';
import { Roadmap } from './screens/Roadmap';
import { startAutoSync } from './sync/sync';

const NAV: { tab: Tab; label: string; Icon: FunctionComponent }[] = [
  { tab: 'home', label: 'Home', Icon: HomeIcon },
  { tab: 'projects', label: 'Projects', Icon: ProjectsIcon },
  { tab: 'wins', label: 'Wins', Icon: WinsIcon },
  { tab: 'notes', label: 'Notes', Icon: NotesIcon },
  { tab: 'more', label: 'More', Icon: MoreIcon },
];

/** Screens reached from another tab keep that tab highlighted. */
const NAV_PARENT: Partial<Record<Tab, Tab>> = { roadmap: 'home', reminders: 'more' };

const STORAGE_LABELS = { persistent: 'Persistent', 'best-effort': 'Best effort', unknown: 'Unknown' } as const;

interface Sub {
  title: string;
  back: string;
  backLabel: string;
  /** Show the title in the bar. Item pages show their own heading instead. */
  heading?: boolean;
}

/** Sub-screen title + back target, or null for a tab's root screen. */
function subScreen(route: Route): Sub | null {
  const [kind, id] = route.params;
  const from = originProject(route);
  const item = { roadmap: 'Milestone', notes: 'Note', wins: 'Win' }[route.tab as string] ?? '';
  if (from) return { title: item, back: href('projects', 'p', from), backLabel: 'Project' };
  if (fromHome(route)) return { title: item, back: href('home'), backLabel: 'Home' };
  if (route.tab === 'projects' && kind === 'p') return { title: 'Project', back: href('projects'), backLabel: 'Projects' };
  if (route.tab === 'roadmap') {
    if (kind === 'm' || kind === 'new') return { title: item, back: href('roadmap'), backLabel: 'Roadmap' };
    return { title: 'Roadmap', back: href('home'), backLabel: 'Home', heading: true };
  }
  if (route.tab === 'reminders') {
    if (kind === 'r') return { title: 'Reminder', back: href('reminders'), backLabel: 'Reminders', heading: true };
    if (kind === 'new') return { title: 'New reminder', back: href('reminders'), backLabel: 'Reminders', heading: true };
    return { title: 'Reminders', back: href('more'), backLabel: 'More', heading: true };
  }
  if (route.tab === 'wins' && (kind === 'w' || kind === 'new')) return { title: item, back: href('wins'), backLabel: 'Wins' };
  if (route.tab === 'notes' && kind === 'n') return { title: item, back: href('notes'), backLabel: 'Notes' };
  if (route.tab === 'notes' && kind === 'new') return { title: item, back: noteBackHref(id), backLabel: id ? 'Milestone' : 'Notes' };
  return null;
}

function Screen(props: { route: Route; storage: string }) {
  const { tab, params } = props.route;
  const from = originProject(props.route);
  const back = from ? href('projects', 'p', from) : fromHome(props.route) ? href('home') : undefined;
  switch (tab) {
    case 'home':
      return <Home />;
    case 'roadmap':
      if (params[0] === 'm' && params[1]) return <MilestoneDetail key={params[1]} id={params[1]} back={back} />;
      if (params[0] === 'new' && params[1]) {
        return <MilestoneForm key={`new-${params[1]}`} newInPhase={params[1]} onDone={() => navigate(href('roadmap'))} />;
      }
      return <Roadmap />;
    case 'projects':
      if (params[0] === 'p' && params[1]) return <ProjectDetail key={params[1]} id={params[1]} />;
      return <Projects adding={params[0] === 'new'} />;
    case 'notes':
      if (params[0] === 'n' && params[1]) return <NoteDetail key={params[1]} id={params[1]} back={back} />;
      if (params[0] === 'new') {
        return (
          <NoteForm
            key={`new-${params[1] ?? ''}`}
            isNew
            forMilestone={params[1]}
            onDone={() => navigate(noteBackHref(params[1]))}
          />
        );
      }
      return <Notes />;
    case 'reminders':
      if (params[0] === 'r' && params[1]) return <ReminderDetail key={params[1]} id={params[1]} />;
      if (params[0] === 'new' && (REMINDER_KINDS as readonly string[]).includes(params[1] ?? '')) {
        return <ReminderDetail key={`new-${params[1]}`} newKind={params[1] as Reminder['kind']} />;
      }
      return <Reminders />;
    case 'wins':
      if (params[0] === 'w' && params[1]) {
        const field = editField(props.route);
        return <WinDetail key={`${params[1]}-${field ?? 'view'}`} id={params[1]} back={back} editField={field} />;
      }
      if (params[0] === 'new') return <WinForm key="new" isNew onDone={() => navigate(href('wins'))} />;
      return <Wins />;
    case 'more':
      return <More storage={props.storage} />;
  }
}

// Remember scroll position per screen so going back lands where you were.
const scrollPositions = new Map<string, number>();

export function App() {
  const route = useRoute();
  const activeTab = NAV_PARENT[route.tab] ?? route.tab;
  const current = NAV.find((n) => n.tab === activeTab)!;
  const sub = subScreen(route);
  const [storage, setStorage] = useState('Checking…');
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    requestPersistentStorage().then((s) => setStorage(STORAGE_LABELS[s]));
    let stopSync: (() => void) | undefined;
    ensureSeeded()
      .then(() => {
        setReady(true);
        stopSync = startAutoSync(__APP_VERSION__);
      })
      .catch((e: unknown) => setDbError(e instanceof Error ? e.message : String(e)));
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    return () => stopSync?.();
  }, []);

  const title = sub?.title ?? current.label;
  useEffect(() => {
    document.title = `${title} · Waypoint`;
  }, [title]);

  const key = location.hash || '#/home';
  const keyRef = useRef(key);
  useLayoutEffect(() => {
    keyRef.current = key;
    window.scrollTo(0, scrollPositions.get(key) ?? 0);
  }, [key, ready]);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => scrollPositions.set(keyRef.current, window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (e: MouseEvent, to: string) => {
    e.preventDefault();
    navigate(to);
  };

  return (
    <div class="app">
      {route.tab !== 'home' && <header class="topbar">
        {sub && (
          <a class="back" href={sub.back} onClick={(e) => go(e, sub.back)}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {sub.backLabel}
          </a>
        )}
        {(!sub || sub.heading) && (
          <div class="topbar-row">
            <h1>{title}</h1>
            {!sub && (route.tab === 'wins' || route.tab === 'projects') && (
              <Link class="btn btn-primary btn-icon" href={href(route.tab, 'new')} label={route.tab === 'wins' ? 'Add win' : 'Add project'}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
                </svg>
              </Link>
            )}
          </div>
        )}
      </header>}

      <main class={route.tab === 'home' ? 'content content-home' : 'content'} id="main">
        {dbError ? (
          <div class="card" role="alert">
            <h2 style={{ fontSize: '1.1rem' }}>Storage isn't available</h2>
            <p class="muted">{dbError}</p>
            <p class="muted" style={{ marginBottom: 0 }}>
              Private Browsing blocks storage. Open Waypoint from its home-screen icon, or in a normal Safari tab.
            </p>
          </div>
        ) : ready ? (
          <Screen route={route} storage={storage} />
        ) : (
          <p class="muted">Loading…</p>
        )}
      </main>

      <nav class="tabbar" aria-label="Main">
        {NAV.map(({ tab, label, Icon }) => (
          <a
            key={tab}
            class="tab"
            href={href(tab)}
            aria-current={tab === activeTab ? 'page' : undefined}
            onClick={(e) => go(e, href(tab))}
          >
            <Icon />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <UpdateToast />
    </div>
  );
}
