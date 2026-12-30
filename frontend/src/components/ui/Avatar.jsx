import { useState } from 'react';

export default function Avatar({ name, src, className = 'size-9 text-sm' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (src && failedSrc !== src) {
    return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent uppercase ${className}`}>
      {(name || '?').trim().charAt(0)}
    </span>
  );
}
