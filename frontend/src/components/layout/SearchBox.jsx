import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';

/** On the course catalogue this filters as you type. Elsewhere it opens the catalogue on Enter. */
export default function SearchBox({ className = '', large = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const onCatalogue = location.pathname === '/courses';
  const [value, setValue] = useState(onCatalogue ? params.get('q') || '' : '');

  const change = (next) => {
    setValue(next);
    if (!onCatalogue) return;
    const updated = new URLSearchParams(params);
    if (next) updated.set('q', next);
    else updated.delete('q');
    setParams(updated, { replace: true, state: location.state });
  };

  const submit = (e) => {
    e.preventDefault();
    if (!onCatalogue) navigate(value.trim() ? `/courses?q=${encodeURIComponent(value.trim())}` : '/courses');
  };

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
      <input
        type="text"
        enterKeyHint="search"
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder="Search courses"
        aria-label="Search courses"
        className={`field pr-10 pl-10 ${large ? 'h-13 text-lg' : 'h-10 text-sm'}`}
      />
      {value && (
        <button type="button" onClick={() => change('')} aria-label="Clear search" className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-ink">
          <X size={16} />
        </button>
      )}
    </form>
  );
}
