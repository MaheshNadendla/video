const TONES = {
  neutral: 'text-muted bg-raised',
  accent: 'text-accent bg-accent-soft',
  success: 'text-success bg-success/12',
  warning: 'text-warning bg-warning/12',
  danger: 'text-danger bg-danger-soft'
};

export default function Badge({ tone = 'neutral', children }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}
