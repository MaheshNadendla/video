import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';

export default function Brand({ to = '/', compact = false }) {
  return (
    <Link to={to} aria-label={`${BRAND.name} home`} className="flex shrink-0 items-center gap-2.5 rounded-lg">
      <img src={BRAND.mark} alt="" width="36" height="36" className="size-9 rounded-lg" />
      <span className={`text-lg font-bold tracking-tight ${compact ? 'hidden sm:inline' : ''}`}>{BRAND.name}</span>
    </Link>
  );
}
