import { describe, expect, it } from 'vitest';
import { editField, fromHome, href, hrefFromHome, hrefFromProject, originProject, parseHash } from '../src/router';

describe('parseHash', () => {
  it('defaults to home', () => {
    expect(parseHash('')).toEqual({ tab: 'home', params: [] });
    expect(parseHash('#/')).toEqual({ tab: 'home', params: [] });
  });

  it('reads tab and params', () => {
    expect(parseHash('#/notes')).toEqual({ tab: 'notes', params: [] });
    expect(parseHash('#/roadmap/milestone/abc')).toEqual({ tab: 'roadmap', params: ['milestone', 'abc'] });
  });

  it('falls back on unknown tabs and bad encoding', () => {
    expect(parseHash('#/nope')).toEqual({ tab: 'home', params: [] });
    expect(parseHash('#/notes/%E0%A4%A')).toEqual({ tab: 'notes', params: ['%E0%A4%A'] });
  });

  it('remembers the project an item was opened from', () => {
    for (const tab of ['roadmap', 'notes', 'wins'] as const) {
      const route = parseHash(hrefFromProject(tab, 'item', 'proj'));
      expect(route.tab).toBe(tab);
      expect(originProject(route)).toBe('proj');
    }
    expect(originProject(parseHash(href('notes', 'n', 'item')))).toBeUndefined();
    expect(originProject(parseHash(href('notes', 'new', 'item', 'project', 'proj')))).toBeUndefined();
  });

  it('knows when an item came from Home, and which field to edit', () => {
    expect(fromHome(parseHash(hrefFromHome('wins', 'a')))).toBe(true);
    expect(fromHome(parseHash(href('wins', 'w', 'a')))).toBe(false);
    expect(editField(parseHash(href('wins', 'w', 'a')))).toBeUndefined();
    expect(editField(parseHash(href('wins', 'w', 'a', 'edit', 'source')))).toBe('source');
    expect(editField(parseHash(hrefFromHome('wins', 'a', 'edit', 'source')))).toBe('source');
    const viaProject = parseHash(hrefFromProject('wins', 'a', 'edit', 'edit', 'before'));
    expect(editField(viaProject)).toBe('before');
    expect(originProject(viaProject)).toBe('edit');
  });

  it('round-trips through href', () => {
    expect(parseHash(href('wins', 'edit', 'a b/c'))).toEqual({ tab: 'wins', params: ['edit', 'a b/c'] });
  });
});
