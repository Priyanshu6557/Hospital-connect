import { useLang } from '../context/LangContext';

const STATUS_STYLE = {
  waiting: 'badge-warning',
  serving: 'badge-primary',
  completed: 'badge-success',
  skipped: 'badge-neutral',
  cancelled: 'badge-danger',
  active: 'badge-success',
  paused: 'badge-warning',
  closed: 'badge-neutral',
  requested: 'badge-danger',
  dispatched: 'badge-warning',
  arrived: 'badge-info',
  resolved: 'badge-success',
  critical: 'badge-danger',
  urgent: 'badge-warning',
  moderate: 'badge-info',
};

export function StatusBadge({ status, label }) {
  const { t } = useLang();
  const cls = STATUS_STYLE[status] || 'badge-neutral';
  const text = label || t.common.status[status] || status;
  return <span className={`badge ${cls}`}>{text}</span>;
}
