import { useId } from 'react';

/** Label, input and hint together. Use as="textarea" or as="select" for other inputs. */
export default function Field({ label, hint, error, as = 'input', className = '', children, trailing, ...props }) {
  const id = useId();
  const Tag = as;
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <Tag
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`field ${as === 'textarea' ? 'min-h-32 py-2.5' : 'h-11'} ${trailing ? 'pr-12' : ''}`}
          {...props}
        >
          {children}
        </Tag>
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {note && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{note}</p>}
    </div>
  );
}
