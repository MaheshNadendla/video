import { Suspense } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, Library } from 'lucide-react';
import useApi from '../../hooks/useApi';
import { PageLoader } from '../ui/Feedback';
import ThemeToggle from '../ui/ThemeToggle';
import Brand from './Brand';
import UserMenu from './UserMenu';

const sideLink = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-raised hover:text-ink'}`;
const tabLink = ({ isActive }) => `flex flex-1 flex-col items-center gap-1 py-2 text-xs font-semibold ${isActive ? 'text-accent' : 'text-muted'}`;

/** Loads the teacher's courses once and shares them with every teaching page. */
export default function DashboardLayout() {
  const myCourses = useApi('/courses/my');
  const recent = (myCourses.data || []).slice(0, 6);

  return (
    <div className="min-h-screen pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <Brand to="/teacher/dashboard" />
          <span className="hidden border-l border-line-strong pl-3 text-sm font-semibold text-muted sm:inline">Teaching</span>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>

      <div className="lg:flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col overflow-y-auto border-r border-line p-4 lg:flex">
          <nav aria-label="Teaching" className="space-y-1">
            <NavLink to="/teacher/dashboard" className={sideLink}><LayoutDashboard size={18} /> Overview</NavLink>
            <NavLink to="/teacher/courses" end className={sideLink}><Library size={18} /> Your courses</NavLink>
          </nav>
          {recent.length > 0 && (
            <nav aria-label="Recent courses" className="mt-6 border-t border-line pt-6">
              <p className="mb-2 px-3 text-sm font-semibold">Recent</p>
              {recent.map((course) => (
                <NavLink key={course._id} to={`/teacher/courses/${course._id}`} className={({ isActive }) => `block truncate rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-muted hover:bg-raised hover:text-ink'}`}>
                  {course.title}
                </NavLink>
              ))}
            </nav>
          )}
          <Link to="/courses" className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-muted hover:bg-raised hover:text-ink"><ArrowLeft size={18} /> Student view</Link>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-5xl">
            <Suspense fallback={<PageLoader />}><Outlet context={myCourses} /></Suspense>
          </div>
        </main>
      </div>

      <nav aria-label="Teaching" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <NavLink to="/teacher/dashboard" className={tabLink}><LayoutDashboard size={21} /> Overview</NavLink>
        <NavLink to="/teacher/courses" className={tabLink}><Library size={21} /> Your courses</NavLink>
        <NavLink to="/courses" className={tabLink}><ArrowLeft size={21} /> Student view</NavLink>
      </nav>
    </div>
  );
}
