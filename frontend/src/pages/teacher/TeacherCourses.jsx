import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Library, Plus } from 'lucide-react';
import CourseCover from '../../components/course/CourseCover';
import CreateCourseModal from '../../components/course/CreateCourseModal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError, PageLoader } from '../../components/ui/Feedback';
import useTitle from '../../hooks/useTitle';
import { formatDate, plural } from '../../lib/format';

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'published', label: 'Published', test: (c) => c.isPublished },
  { id: 'draft', label: 'Drafts', test: (c) => !c.isPublished }
];

export default function TeacherCourses() {
  const { data, error, loading, reload } = useOutletContext();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('all');
  useTitle('Your courses');

  if (loading) return <PageLoader />;
  if (!data) return <LoadError error={error} onRetry={reload} title="Your courses didn't load" />;
  const shown = data.filter(FILTERS.find((f) => f.id === filter).test);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Your courses</h1>
        <Button onClick={() => setCreating(true)}><Plus size={18} /> New course</Button>
      </div>

      {data.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={Library} title="No courses yet" action={<Button onClick={() => setCreating(true)}>New course</Button>}>Create one to start adding lectures.</EmptyState>
        </div>
      ) : (
        <>
          <div role="group" aria-label="Filter" className="mt-6 flex gap-6 border-b border-line">
            {FILTERS.map(({ id, label, test }) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`-mb-px border-b-2 pb-3 text-sm font-semibold ${filter === id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
                {label} <span className="ml-1 text-muted tabular-nums">{data.filter(test).length}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 && <p className="py-10 text-muted">{filter === 'draft' ? 'You have no drafts.' : 'Nothing is published yet.'}</p>}
          <ul className="divide-y divide-line">
            {shown.map((course) => (
              <li key={course._id} className="group relative flex items-center gap-4 py-4 sm:gap-6">
                <div className="w-28 shrink-0 overflow-hidden rounded-lg border border-line sm:w-40"><CourseCover course={course} /></div>
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 font-bold sm:text-lg"><Link to={`/teacher/courses/${course._id}`} className="after:absolute after:inset-0 group-hover:text-accent">{course.title}</Link></h2>
                  <p className="mt-1 text-sm text-muted">{plural(course.totalLectures, 'lecture')}, {plural(course.enrollmentCount, 'student')}</p>
                  <p className="mt-0.5 hidden text-sm text-muted sm:block">Updated {formatDate(course.updatedAt)}</p>
                </div>
                <Badge tone={course.isPublished ? 'success' : 'neutral'}>{course.isPublished ? 'Published' : 'Draft'}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
      {creating && <CreateCourseModal onClose={() => setCreating(false)} onCreated={reload} />}
    </>
  );
}
