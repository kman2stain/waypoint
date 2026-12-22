import { useEffect, useState } from 'preact/hooks';

export const TABS = ['home', 'roadmap', 'projects', 'notes', 'wins', 'reminders', 'more'] as const;
export type Tab = (typeof TABS)[number];

export interface Route {
  tab: Tab;
  /** Path segments after the tab, e.g. #/roadmap/m/abc → ['m', 'abc']. */
  params: string[];
}

export function parseHash(hash: string): Route {
  const parts = hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  const first = parts[0] as Tab | undefined;
  if (first && (TABS as readonly string[]).includes(first)) {
    return { tab: first, params: parts.slice(1) };
  }
  return { tab: 'home', params: [] };
}

export function href(tab: Tab, ...params: string[]): string {
  return '#/' + [tab, ...params].map(encodeURIComponent).join('/');
}

const DETAIL_KIND = { roadmap: 'm', notes: 'n', wins: 'w' } as const;

/** An item's own screen in its own tab, remembering the project it was opened from. */
export function hrefFromProject(tab: keyof typeof DETAIL_KIND, id: string, projectId: string, ...rest: string[]): string {
  return href(tab, DETAIL_KIND[tab], id, 'project', projectId, ...rest);
}

/** The project an item screen was opened from, if any, so Back can return to it. */
export function originProject(route: Route): string | undefined {
  const [kind, id, from, projectId] = route.params;
  const expected = (DETAIL_KIND as Partial<Record<Tab, string>>)[route.tab];
  return expected && kind === expected && id && from === 'project' && projectId ? projectId : undefined;
}

/** Milestones and wins opened from Home go back to Home. */
export function hrefFromHome(tab: 'roadmap' | 'wins', id: string, ...rest: string[]): string {
  return href(tab, DETAIL_KIND[tab], id, 'home', ...rest);
}

export function fromHome(route: Route): boolean {
  return (route.tab === 'roadmap' || route.tab === 'wins') && route.params[0] === DETAIL_KIND[route.tab] && route.params[2] === 'home';
}

/** The field to edit when a link opens a win straight in its form (…/edit/source), else undefined. */
export function editField(route: Route): string | undefined {
  const [, , a, b, c, d] = route.params;
  if (a === 'edit') return b ?? '';
  if (a === 'home' && b === 'edit') return c ?? '';
  if (a === 'project' && c === 'edit') return d ?? '';
  return undefined;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

// ---- leave guard: lets an edit screen ask "Discard changes?" before navigating away ----
type LeaveGuard = () => boolean | Promise<boolean>;
let leaveGuard: LeaveGuard | null = null;

/** Register a guard that returns true when it's OK to leave. Returns an unregister function. */
export function setLeaveGuard(fn: LeaveGuard): () => void {
  leaveGuard = fn;
  return () => {
    if (leaveGuard === fn) leaveGuard = null;
  };
}

/** True if there are no unsaved edits, or the user agreed to discard them. */
export async function canLeave(): Promise<boolean> {
  return !leaveGuard || (await leaveGuard());
}

export async function navigate(to: string): Promise<void> {
  if (!(await canLeave())) return;
  leaveGuard = null;
  if (location.hash !== to) location.hash = to;
}
