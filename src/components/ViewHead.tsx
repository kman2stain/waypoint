import type { ComponentChildren } from 'preact';

/** Heading of a reading page: the item's own name, with Edit beside it. */
export function ViewHead(props: { title: ComponentChildren; long?: boolean; onEdit: () => void }) {
  return (
    <div class="view-head">
      <h1 class={props.long ? 'view-title view-title-long' : 'view-title'}>{props.title}</h1>
      <button type="button" class="btn btn-soft" onClick={props.onEdit}>
        Edit
      </button>
    </div>
  );
}
