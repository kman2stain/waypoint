import type { MilestoneStatus, ProjectStatus } from '../db/schema';

/** Shape differs per status (not just colour), so it reads without colour vision. */
export function StatusIcon(props: { status: MilestoneStatus }) {
  const common = { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': true, class: `status-icon status-${props.status}` };
  if (props.status === 'done') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="var(--surface)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    );
  }
  if (props.status === 'in_progress') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
        <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

export const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" class="chevron">
    <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

/** One shape per project status. No status yet = dashed ring. */
export function ProjectStatusIcon(props: { status: ProjectStatus | undefined }) {
  const common = { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, class: `pstatus pstatus-${props.status ?? 'none'}` };
  switch (props.status) {
    case 'live':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
        </svg>
      );
    case 'testing':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
        </svg>
      );
    case 'in_progress':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" />
        </svg>
      );
    case 'waiting':
      return (
        <svg {...common}>
          <path d="M5.5 3v10M10.5 3v10" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
      );
    case 'retired':
      return (
        <svg {...common}>
          <path d="M3 8h10" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2.3" />
        </svg>
      );
  }
}
