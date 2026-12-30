import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import CourseCard, { CourseCardSkeleton, CourseGrid } from '../../components/course/CourseCard';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError } from '../../components/ui/Feedback';
import useLearning from '../../hooks/useLearning';
import useTitle from '../../hooks/useTitle';

const TABS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'active', label: 'In progress', test: (item) => item.started && item.percent < 100 },
  { id: 'done', label: 'Completed', test: (item) => item.percent === 100 }
];

export default function MyLearning() {
  const { items, error, loading, reload } = useLearning();
  const [tab, setTab] = useState('all');
  useTitle('My learning');
  const shown = items.filter(TABS.find((t) => t.id === tab).test);

  return (
    <div className="page pt-8 sm:pt-12">
      <h1 className="text-3xl font-bold sm:text-4xl">My learning</h1>

      {loading ? (
        <div className="mt-8"><CourseGrid>{[1, 2, 3, 4].map((n) => <CourseCardSkeleton key={n} />)}</CourseGrid></div>
      ) : error && items.length === 0 ? (
        <div className="mt-8"><LoadError error={error} onRetry={reload} title="Your courses didn't load" /></div>
      ) : items.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={GraduationCap} title="You haven't joined a course yet" action={<Button as={Link} to="/courses">Browse courses</Button>}>
            Courses you enroll in are kept here, along with how far you've got.
          </EmptyState>
        </div>
      ) : (
        <>
          <div role="group" aria-label="Filter" className="mt-6 mb-8 flex gap-6 border-b border-line">
            {TABS.map(({ id, label, test }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`-mb-px border-b-2 pb-3 text-sm font-semibold ${tab === id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
                {label} <span className="ml-1 text-muted tabular-nums">{items.filter(test).length}</span>
              </button>
            ))}
          </div>
          {shown.length > 0
            ? <CourseGrid>{shown.map((item) => <CourseCard key={item.id} course={item.course} to={`/course/${item.course._id}`} progress={item} />)}</CourseGrid>
            : <p className="py-10 text-muted">{tab === 'done' ? "Courses you finish will show here." : "Nothing in progress. Open a course to start watching."}</p>}
        </>
      )}
    </div>
  );
}
