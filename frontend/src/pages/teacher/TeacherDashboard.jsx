import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, Library, Plus } from 'lucide-react';
import CreateCourseModal from '../../components/course/CreateCourseModal';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError, PageLoader } from '../../components/ui/Feedback';
import useTitle from '../../hooks/useTitle';
import { firstName, plural } from '../../lib/format';

// What each course still needs, most important first.
const nextStep = (course) => {
  if (!course.totalLectures) return 'Add the first lecture';
  if (!course.isPublished) return `Publish it. ${plural(course.totalLectures, 'lecture')} ready`;
  if (!course.description) return 'Add a description';
  if (!course.thumbnailUrl) return 'Add a thumbnail';
  return null;
};

export default function TeacherDashboard() {
  const user = useSelector((state) => state.auth.user);
  const { data, error, loading, reload } = useOutletContext();
  const [creating, setCreating] = useState(false);
  useTitle('Teaching');

  if (loading) return <PageLoader />;
  if (!data) return <LoadError error={error} onRetry={reload} title="Your courses didn't load" />;

  const sum = (field) => data.reduce((total, course) => total + (course[field] || 0), 0);
  const stats = [
    { label: 'Students enrolled', value: sum('enrollmentCount') },
    { label: 'Published courses', value: data.filter((c) => c.isPublished).length },
    { label: 'Drafts', value: data.filter((c) => !c.isPublished).length },
    { label: 'Lectures ready', value: sum('totalLectures') }
  ];
  const todo = data.map((course) => ({ course, step: nextStep(course) })).filter((item) => item.step).slice(0, 5);
  const ranked = data.filter((c) => c.isPublished).sort((a, b) => b.enrollmentCount - a.enrollmentCount).slice(0, 5);
  const most = Math.max(1, ...ranked.map((c) => c.enrollmentCount));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Hello, {firstName(user?.name)}</h1>
        <Button onClick={() => setCreating(true)}><Plus size={18} /> New course</Button>
      </div>

      {data.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={Library} title="Create your first course" action={<Button onClick={() => setCreating(true)}>New course</Button>}>
            Give it a title, upload your lectures, then publish it for students.
          </EmptyState>
        </div>
      ) : (
        <>
          <dl className="mt-8 grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-4">
            {stats.map(({ label, value }, i) => (
              <div key={label} className={`border-line p-5 ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-3xl font-bold tabular-nums">{value.toLocaleString()}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-12 grid gap-12 lg:grid-cols-2">
            <section>
              <h2 className="text-xl font-bold">To do</h2>
              {todo.length === 0 ? <p className="mt-4 text-muted">All your courses are published and complete.</p> : (
                <ul className="mt-3 divide-y divide-line">
                  {todo.map(({ course, step }) => (
                    <li key={course._id}>
                      <Link to={`/teacher/courses/${course._id}`} className="group flex items-center gap-4 py-3.5">
                        <span className="min-w-0 flex-1"><span className="block truncate font-semibold group-hover:text-accent">{course.title}</span><span className="text-sm text-muted">{step}</span></span>
                        <ArrowRight size={18} className="shrink-0 text-muted group-hover:text-accent" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className="text-xl font-bold">Students by course</h2>
              {ranked.length === 0 ? <p className="mt-4 text-muted">Publish a course to start getting students.</p> : (
                <ul className="mt-5 space-y-4">
                  {ranked.map((course) => (
                    <li key={course._id}>
                      <div className="flex justify-between gap-4 text-sm"><span className="truncate font-semibold">{course.title}</span><span className="text-muted tabular-nums">{course.enrollmentCount.toLocaleString()}</span></div>
                      <div className="mt-2 h-2 rounded-full bg-raised"><div className="h-full rounded-full bg-accent" style={{ width: `${(course.enrollmentCount / most) * 100}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
      {creating && <CreateCourseModal onClose={() => setCreating(false)} onCreated={reload} />}
    </>
  );
}
