import { Link, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, Play } from 'lucide-react';
import CourseCard, { CourseCardSkeleton, CourseGrid } from '../components/course/CourseCard';
import CourseCover from '../components/course/CourseCover';
import SearchBox from '../components/layout/SearchBox';
import Button from '../components/ui/Button';
import useApi from '../hooks/useApi';
import useTitle from '../hooks/useTitle';
import { plural } from '../lib/format';
import { homeFor } from '../lib/routes';

export default function HomePage() {
  const user = useSelector((state) => state.auth.user);
  const { data, loading } = useApi(user ? null : '/courses?limit=5');
  useTitle('');

  if (user) return <Navigate to={homeFor(user)} replace />;

  const [featured, ...others] = data?.courses || [];

  return (
    <>
      <section className="page grid items-center gap-12 pt-12 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20 lg:pb-24">
        <div>
          <h1 className="text-4xl leading-[1.08] font-extrabold sm:text-5xl lg:text-6xl">Learn to code from start to finish, on video</h1>
          <p className="mt-5 max-w-xl text-lg text-muted text-pretty">
            Full courses split into short lectures. Watch on your phone or computer, and pick up at the exact second you stopped.
          </p>
          <SearchBox large className="mt-8 max-w-lg" />
          <div className="mt-6 flex flex-wrap gap-3">
            <Button as={Link} to="/register" size="lg">Create a free account</Button>
            <Button as={Link} to="/courses" size="lg" variant="secondary">See all courses</Button>
          </div>
        </div>

        <Link to={featured ? `/courses/${featured._id}` : '/courses'} className="group relative block overflow-hidden rounded-2xl border border-line">
          <CourseCover course={featured || { title: 'Nexus Stream' }} className="transition-transform duration-500 group-hover:scale-[1.02]" />
          {featured && (
            <div className="flex items-center gap-4 border-t border-line bg-surface p-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">Newest course</p>
                <p className="mt-0.5 truncate text-xl font-bold">{featured.title}</p>
                <p className="mt-0.5 truncate text-sm text-muted">{[featured.instructor?.name, plural(featured.totalLectures, 'lecture')].filter(Boolean).join(', ')}</p>
              </div>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent"><Play size={20} fill="currentColor" className="ml-0.5" /></span>
            </div>
          )}
        </Link>
      </section>

      {(loading || others.length > 0) && (
        <section className="page">
          <div className="mb-7 flex items-end justify-between gap-4">
            <h2 className="text-2xl font-bold sm:text-3xl">More courses</h2>
            <Link to="/courses" className="flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">All courses <ArrowRight size={16} /></Link>
          </div>
          <CourseGrid>
            {loading ? [1, 2, 3, 4].map((n) => <CourseCardSkeleton key={n} />) : others.map((course) => <CourseCard key={course._id} course={course} />)}
          </CourseGrid>
        </section>
      )}

      <section className="page mt-20 lg:mt-28">
        <div className="flex flex-col gap-8 rounded-2xl bg-accent-soft p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold sm:text-3xl">Have something to teach?</h2>
            <p className="mt-3 text-lg text-muted text-pretty">Open a teacher account, upload your lectures and publish when you're ready. Videos are prepared for streaming automatically.</p>
          </div>
          <Button as={Link} to="/register?role=teacher" size="lg">Start teaching</Button>
        </div>
      </section>
    </>
  );
}
