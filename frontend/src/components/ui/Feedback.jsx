import { RotateCw } from 'lucide-react';
import { errorMessage } from '../../lib/format';
import Button from './Button';

/** Shown when a list or page has nothing in it yet. */
export function EmptyState({ icon, title, children, action }) {
  const Icon = icon;
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
      {Icon && <Icon size={28} className="mb-4 text-muted" aria-hidden="true" />}
      <h2 className="text-lg font-bold">{title}</h2>
      {children && <p className="mt-1.5 max-w-md text-muted text-pretty">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Shown when something fails to load. */
export function LoadError({ error, onRetry, title = "This page didn't load" }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1.5 max-w-md text-muted">{errorMessage(error, 'Something went wrong on our side.')}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry} className="mt-6"><RotateCw size={16} /> Try again</Button>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status">
      <span className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
