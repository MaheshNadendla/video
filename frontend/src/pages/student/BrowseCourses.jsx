import { useMemo } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { SearchX, Video } from 'lucide-react';
import CourseCard, { CourseCardSkeleton, CourseGrid } from '../../components/course/CourseCard';
import SearchBox from '../../components/layout/SearchBox';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError } from '../../components/ui/Feedback';
import useApi from '../../hooks/useApi';
import useLearning from '../../hooks/useLearning';
import useTitle from '../../hooks/useTitle';
import { plural } from '../../lib/format';

const SORTS = {
  newest: { label: 'Newest', compare: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
  popular: { label: 'Most students', compare: (a, b) => b.enrollmentCount - a.enrollmentCount },
  title: { label: 'Title, A to Z', compare: (a, b) => a.title.localeCompare(b.title) }
};

export default function BrowseCourses() {
  const user = useSelector((state) => state.auth.user);
  const { data, error, loading, reload } = useApi('/courses?limit=100');
  const { items: learning } = useLearning(Boolean(user));
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  useTitle('Courses');

  const query = (params.get('q') || '').trim().toLowerCase();
  const category = params.get('category') || '';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';

  const categories = useMemo(() => [...new Set((data?.courses || []).map((c) => c.category).filter(Boolean))].sort(), [data]);
  const courses = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean);
    return (data?.courses || [])
      .filter((c) => !category || c.category === category)
      .filter((c) => {
        const text = `${c.title} ${c.description} ${c.category} ${c.instructor?.name || ''}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort(SORTS[sort].compare);
  }, [data, query, category, sort]);

  const setParam = (name, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true, state });
  };
  const clearFilters = () => navigate('/courses', { replace: true, state: { reset: String(Date.now()) } });

  const inProgress = learning.filter((item) => item.started && item.percent < 100).slice(0, 4);
  const filtering = Boolean(query || category);

  return (
    <div className="page pt-8 sm:pt-12">
      {inProgress.length > 0 && !filtering && (
        <section className="mb-14">
          <h2 className="mb-6 text-2xl font-bold">Continue learning</h2>
          <CourseGrid>
            {inProgress.map((item) => <CourseCard key={item.id} course={item.course} to={`/course/${item.course._id}`} progress={item} />)}
          </CourseGrid>
        </section>
      )}

      <div className="mb-8">
        <h1 className="text-3xl font-bold sm:text-4xl">Courses</h1>
        <SearchBox key={state?.reset || 'search'} className="mt-5 md:hidden" />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Category" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {categories.length > 1 && ['', ...categories].map((name) => (
              <button
                key={name || 'all'} type="button" aria-pressed={category === name} onClick={() => setParam('category', name)}
                className={`h-9 shrink-0 rounded-lg border px-3.5 text-sm font-semibold transition-colors ${category === name ? 'border-accent bg-accent text-on-accent' : 'border-line-strong text-muted hover:text-ink'}`}
              >
                {name || 'All'}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            Sort by
            <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)} className="field h-9 w-auto pr-2 text-sm font-semibold">
              {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {filtering && !loading && !error && <p className="mb-6 text-sm text-muted" aria-live="polite">{plural(courses.length, 'course')} found</p>}

      {loading ? (
        <CourseGrid>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <CourseCardSkeleton key={n} />)}</CourseGrid>
      ) : error && !data ? (
        <LoadError error={error} onRetry={reload} title="Courses didn't load" />
      ) : courses.length > 0 ? (
        <CourseGrid>{courses.map((course) => <CourseCard key={course._id} course={course} />)}</CourseGrid>
      ) : filtering ? (
        <EmptyState icon={SearchX} title="No courses match" action={<Button variant="secondary" onClick={clearFilters}>Clear search and filters</Button>}>
          Try a shorter word, or look in another category.
        </EmptyState>
      ) : (
        <EmptyState icon={Video} title="No courses yet" action={!user && <Button as={Link} to="/register?role=teacher">Start teaching</Button>}>
          New courses appear here as soon as a teacher publishes them.
        </EmptyState>
      )}
    </div>
  );
}
