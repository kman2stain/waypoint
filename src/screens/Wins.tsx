import { useState } from 'preact/hooks';
import { EmptyState } from '../components/EmptyState';
import { Link } from '../components/Link';
import { useAll } from '../db/hooks';
import type { Win } from '../db/schema';
import { copyText } from '../lib/clipboard';
import { buildCvBullet } from '../lib/cvBullet';
import { hasProof, rankWins, winResult } from '../lib/wins';
import { href } from '../router';

const FILTERS = { all: 'All', result: 'Results', proof: 'Needs proof' } as const;
type Filter = keyof typeof FILTERS;
const matches: Record<Filter, (w: Win) => boolean> = {
  all: () => true,
  result: (w) => winResult(w) !== null,
  proof: (w) => !hasProof(w),
};

// Kept between visits, so opening a win and coming back keeps the filter.
let lastFilter: Filter = 'all';

export function Wins() {
  const wins = useAll<Win>('wins');
  const [filter, setFilter] = useState<Filter>(lastFilter);
  const [copied, setCopied] = useState<{ id: string; msg: string } | null>(null);

  if (!wins) return <p class="muted">Loading…</p>;

  const sorted = rankWins(wins);
  const shown = sorted.filter(matches[filter]);
  const pick = (f: Filter) => {
    lastFilter = f;
    setFilter(f);
  };

  const all = sorted.map((w) => buildCvBullet(w));
  const allText = all.map((b) => `• ${b.text}`).join('\n');
  const allPlaceholders = all.reduce((n, b) => n + b.missing.length, 0);

  const copy = async (id: string, text: string, placeholders: number, unproven = false) => {
    const ok = await copyText(text);
    const msg = !ok
      ? "Couldn't copy. Press and hold the text to copy it."
      : placeholders
        ? `Copied. Fill in the ${placeholders === 1 ? 'placeholder' : `${placeholders} placeholders`} before using it.`
        : unproven
          ? 'Copied. It includes a number with no proof yet, so check it before using it.'
          : 'Copied.';
    setCopied({ id, msg });
    setTimeout(() => setCopied((c) => (c?.id === id && c.msg === msg ? null : c)), placeholders || unproven ? 6000 : 2500);
  };

  return (
    <div>
      {wins.length === 0 ? (
        <div>
          <EmptyState title="No wins yet">
            A win is any change you can point to: a report that now takes 30 minutes instead of 6 hours, fewer errors, a
            tool people use. Add it with the before and after numbers when you have them.
          </EmptyState>
        </div>
      ) : (
        <>
          <div class="seg-options" role="group" aria-label="Show">
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                class={filter === f ? 'seg-option checked' : 'seg-option'}
                aria-pressed={filter === f}
                onClick={() => pick(f)}
              >
                {FILTERS[f]} {wins.filter(matches[f]).length}
              </button>
            ))}
          </div>

          {shown.length === 0 && (
            <p class="muted">{filter === 'proof' ? 'Every win has proof.' : 'No wins with a number yet. Open a win and add its before and after.'}</p>
          )}

          <ul class="win-list">
            {shown.map((w) => {
              const bullet = buildCvBullet(w);
              const result = winResult(w);
              const proof = hasProof(w);
              return (
                <li key={w.id} class="win-card">
                  <Link class="win-main" href={href('wins', 'w', w.id)}>
                    {result && (
                      <span class={proof ? 'win-result' : 'win-result win-result-unproven'}>
                        {result} {w.unit && <span class="win-unit">{w.unit}</span>}
                      </span>
                    )}
                    <strong class="win-title">{w.title}</strong>
                    {proof ? <span class="win-proof">Proof: {w.source}</span> : <span class="small warn-ink">No proof yet</span>}
                  </Link>
                  <div class="win-actions">
                    {!proof && (
                      <Link class="btn btn-outline" href={href('wins', 'w', w.id, 'edit', 'source')}>
                        + Proof
                      </Link>
                    )}
                    {!result && (
                      <Link class="btn btn-outline" href={href('wins', 'w', w.id, 'edit', 'before')}>
                        + Number
                      </Link>
                    )}
                    <button
                      type="button"
                      class="btn btn-soft"
                      onClick={() => copy(w.id, bullet.text, bullet.missing.length, !!result && !proof)}
                    >
                      {copied?.id === w.id ? 'Copied' : 'Copy for CV'}
                    </button>
                  </div>
                  {copied?.id === w.id && copied.msg !== 'Copied.' && (
                    <p class="muted small win-copy-msg" role="status">
                      {copied.msg}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {wins.length > 1 && (
            <div class="capture-row" style={{ marginTop: '1rem' }}>
              <span class="muted small" role="status" aria-live="polite">
                {copied?.id === 'all' ? copied.msg : ''}
              </span>
              <button type="button" class="btn" onClick={() => copy('all', allText, allPlaceholders, sorted.some((w) => winResult(w) && !hasProof(w)))}>
                Copy all {wins.length} for CV
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
