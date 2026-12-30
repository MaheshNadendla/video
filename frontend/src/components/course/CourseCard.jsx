import { Link } from 'react-router-dom';
import { formatLength, plural } from '../../lib/format';
import ProgressBar from '../ui/ProgressBar';
import CourseCover from './CourseCover';

export function CourseGrid({ children }) {
  return <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</ul>;
}

export default function CourseCard({ course, to = `/courses/${course._id}`, progress }) {
  const facts = [
    plural(course.totalLectures, 'lecture'),
    course.totalDuration > 0 && formatLength(course.totalDuration),
    !progress && course.enrollmentCount > 0 && plural(course.enrollmentCount, 'student')
  ].filter(Boolean);

  return (
    <li className="group relative flex flex-col">
      <div className="overflow-hidden rounded-xl border border-line">
        <CourseCover course={course} className="transition-transform duration-300 group-hover:scale-[1.03]" />
      </div>
      <h3 className="mt-3.5 line-clamp-2 text-lg leading-snug font-bold">
        <Link to={to} className="after:absolute after:inset-0 after:rounded-xl group-hover:text-accent">{course.title}</Link>
      </h3>
      {course.instructor?.name && <p className="mt-1 truncate text-sm text-muted">{course.instructor.name}</p>}
      {progress ? (
        <div className="mt-3">
          <ProgressBar value={progress.percent} label={`${course.title} progress`} />
          <p className="mt-2 text-sm text-muted">{progress.completed} of {plural(progress.total, 'lecture')} done</p>
        </div>
      ) : (
        <p className="mt-1.5 text-sm text-muted">{facts.join(', ')}</p>
      )}
    </li>
  );
}

export function CourseCardSkeleton() {
  return (
    <li aria-hidden="true">
      <div className="skeleton aspect-video rounded-xl" />
      <div className="skeleton mt-4 h-5 w-4/5" />
      <div className="skeleton mt-2.5 h-4 w-1/2" />
    </li>
  );
}
