import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { BookOpen, GraduationCap, Home, LayoutDashboard, LogIn } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isTeacher } from '../../lib/routes';
import Button from '../ui/Button';
import { PageLoader } from '../ui/Feedback';
import ThemeToggle from '../ui/ThemeToggle';
import Brand from './Brand';
import SearchBox from './SearchBox';
import UserMenu from './UserMenu';

const topLink = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'text-accent' : 'text-muted hover:text-ink'}`;
const tabLink = ({ isActive }) => `flex flex-1 flex-col items-center gap-1 py-2 text-xs font-semibold ${isActive ? 'text-accent' : 'text-muted'}`;

export default function SiteLayout() {
  const user = useSelector((state) => state.auth.user);
  const { state } = useLocation();
  const teaches = isTeacher(user);

  return (
    <div className="flex min-h-screen flex-col pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">Skip to content</a>

      <header className="sticky top-0 z-40 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="page flex h-16 items-center gap-4">
          <Brand to={user ? '/courses' : '/'} />
          <nav aria-label="Main" className="hidden items-center md:flex">
            <NavLink to="/courses" end className={topLink}>Courses</NavLink>
            {user && <NavLink to="/learning" className={topLink}>My learning</NavLink>}
            {teaches && <NavLink to="/teacher/dashboard" className={topLink}>Teaching</NavLink>}
          </nav>
          <SearchBox key={state?.reset || 'search'} className="ml-auto hidden w-full max-w-sm md:block" />
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <ThemeToggle />
            {user ? <UserMenu /> : (
              <>
                <Button as={Link} to="/login" variant="ghost" size="sm" className="max-md:hidden">Sign in</Button>
                <Button as={Link} to="/register" size="sm">Join free</Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
      </main>

      <footer className="mt-24 border-t border-line">
        <div className="page flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-8 text-sm text-muted">
          <p>{BRAND.name}. {BRAND.tagline}.</p>
          <nav aria-label="Footer" className="flex gap-6">
            <Link to="/courses" className="hover:text-ink">Courses</Link>
            {!user && <Link to="/register" className="hover:text-ink">Create an account</Link>}
            {teaches && <Link to="/teacher/courses" className="hover:text-ink">Your courses</Link>}
          </nav>
        </div>
      </footer>

      {/* Phone navigation */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {!user && <NavLink to="/" end className={tabLink}><Home size={21} /> Home</NavLink>}
        <NavLink to="/courses" end className={tabLink}><BookOpen size={21} /> Courses</NavLink>
        {user && <NavLink to="/learning" className={tabLink}><GraduationCap size={21} /> My learning</NavLink>}
        {teaches && <NavLink to="/teacher/dashboard" className={tabLink}><LayoutDashboard size={21} /> Teaching</NavLink>}
        {!user && <NavLink to="/login" className={tabLink}><LogIn size={21} /> Sign in</NavLink>}
      </nav>
    </div>
  );
}
