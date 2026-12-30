import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CheckCircle2, Circle, Lock, PlayCircle } from 'lucide-react';
import api from '../../api/axiosInstance';
import CourseCover from '../../components/course/CourseCover';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError, PageLoader } from '../../components/ui/Feedback';
import ProgressBar from '../../components/ui/ProgressBar';
import useApi from '../../hooks/useApi';
import useTitle from '../../hooks/useTitle';
import { errorMessage, formatClock, formatDate, formatLength, plural } from '../../lib/format';

export default function CourseDetail() {
  const { courseId } = useParams();
  const user = useSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const location = useLocation();
  const [enrolling, setEnrolling] = useState(false);

  const { data, error, loading, reload } = useApi(`/courses/${courseId}`);
  const enrollment = useApi(user ? `/enrollments/check/${courseId}` : null);
  const enrolled = Boolean(enrollment.data?.enrolled);
  const progress = useApi(enrolled ? `/progress/${courseId}` : null);
  useTitle(data?.course?.title);

  if (loading) return <PageLoader />;
  const course = data?.course;
  const manages = user && (user.role === 'admin' || course?.instructor?._id === user.id);

  if (course && !course.isPublished && !manages) {
    return <div className="page pt-12"><EmptyState title="This course isn't available" action={<Button as={Link} to="/courses">Browse courses</Button>}>The teacher hasn't published it.</EmptyState></div>;
  }
  if (!course) {
    const missing = [400, 404, 500].includes(error?.response?.status);
    return (
      <div className="page pt-12">
        {missing
          ? <EmptyState title="We can't find this course" action={<Button as={Link} to="/courses">Browse courses</Button>}>It may have been removed.</EmptyState>
          : <LoadError error={error} onRetry={reload} title="This course didn't load" />}
      </div>
    );
  }

  const lectures = data.lectures.filter((l) => l.uploadStatus === 'completed');
  const length = lectures.reduce((sum, l) => sum + (l.duration || 0), 0);
  const doneIds = new Set((progress.data?.progress || []).filter((p) => p.isCompleted).map((p) => p.lecture));
  const done = lectures.filter((l) => doneIds.has(l._id)).length;
  const started = (progress.data?.progress || []).length > 0;
  const canWatch = enrolled || manages;
  const [summary] = (course.description || '').split('\n');
  const hasMore = course.description && (course.description.trim() !== summary || summary.length > 220);

  const enroll = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setEnrolling(true);
    try {
      await api.post(`/enrollments/${courseId}`);
      toast.success("You're enrolled");
      navigate(`/course/${courseId}`);
    } catch (err) {
      if (err.response?.status === 409) navigate(`/course/${courseId}`);
      else toast.error(errorMessage(err, "We couldn't enroll you. Try again."));
    } finally {
      setEnrolling(false);
    }
  };

  const action = canWatch ? (
    <Button as={Link} to={`/course/${courseId}`} size="lg" className="w-full">{started ? 'Continue watching' : 'Start watching'}</Button>
  ) : (
    <Button size="lg" className="w-full" onClick={enroll} loading={enrolling} disabled={lectures.length === 0 || enrollment.loading}>{user ? 'Enroll' : 'Sign in to enroll'}</Button>
  );

  return (
    <div className="page grid gap-x-14 gap-y-10 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <header>
        <p className="flex items-center gap-3 text-sm font-semibold text-accent">
          <Link to={`/courses?category=${encodeURIComponent(course.category)}`} className="hover:underline">{course.category}</Link>
          {!course.isPublished && <Badge tone="warning">Draft, only you can see this</Badge>}
        </p>
        <h1 className="mt-3 text-3xl leading-tight font-extrabold sm:text-5xl">{course.title}</h1>
        {summary && <p className="mt-5 line-clamp-4 max-w-2xl text-lg text-muted text-pretty">{summary}</p>}
        <div className="mt-6 flex items-center gap-3">
          <Avatar name={course.instructor?.name} src={course.instructor?.avatar} />
          <p className="text-sm"><span className="font-semibold">{course.instructor?.name || 'Teacher'}</span><br /><span className="text-muted">Updated {formatDate(course.updatedAt)}</span></p>
        </div>
      </header>

      <aside className="lg:row-span-2">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface lg:sticky lg:top-24">
          <CourseCover course={course} />
          <div className="p-5">
            {enrolled && lectures.length > 0 && (
              <div className="mb-5">
                <ProgressBar value={(done / lectures.length) * 100} label="Course progress" />
                <p className="mt-2 text-sm text-muted">{done} of {plural(lectures.length, 'lecture')} done</p>
              </div>
            )}
            {action}
            {manages && <Button as={Link} to={`/teacher/courses/${courseId}`} variant="secondary" className="mt-3 w-full">Edit course</Button>}
            <dl className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Lectures</dt><dd className="font-semibold tabular-nums">{lectures.length}</dd></div>
              {length > 0 && <div className="flex justify-between"><dt className="text-muted">Total length</dt><dd className="font-semibold">{formatLength(length)}</dd></div>}
              {course.enrollmentCount > 0 && <div className="flex justify-between"><dt className="text-muted">Students</dt><dd className="font-semibold tabular-nums">{course.enrollmentCount.toLocaleString()}</dd></div>}
            </dl>
          </div>
        </div>
      </aside>

      <div className="space-y-12">
        <section>
          <h2 className="text-2xl font-bold">Lectures</h2>
          {lectures.length === 0 ? <p className="mt-4 text-muted">The teacher hasn't added any lectures yet.</p> : (
            <ol className="mt-5 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {lectures.map((lecture, index) => {
                const open = canWatch || (user && lecture.isFree);
                const row = (
                  <>
                    <span className="w-6 shrink-0 text-sm text-muted tabular-nums">{index + 1}</span>
                    {doneIds.has(lecture._id) ? <CheckCircle2 size={19} className="shrink-0 text-accent" aria-label="Done" />
                      : open ? <PlayCircle size={19} className="shrink-0 text-muted" aria-hidden="true" />
                        : lecture.isFree ? <Circle size={19} className="shrink-0 text-muted" aria-hidden="true" /> : <Lock size={17} className="mx-px shrink-0 text-muted" aria-label="Enroll to watch" />}
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 font-medium">{lecture.title}{lecture.isFree && !canWatch && <Badge tone="accent">Free preview</Badge>}</span>
                    <span className="text-sm text-muted tabular-nums">{formatClock(lecture.duration)}</span>
                  </>
                );
                const style = 'flex items-center gap-3 px-4 py-3.5';
                return <li key={lecture._id}>{open ? <Link to={`/course/${courseId}/${lecture._id}`} className={`${style} hover:bg-raised`}>{row}</Link> : <div className={style}>{row}</div>}</li>;
              })}
            </ol>
          )}
        </section>

        {hasMore && (
          <section>
            <h2 className="text-2xl font-bold">About this course</h2>
            <p className="mt-4 max-w-[70ch] leading-relaxed whitespace-pre-line text-muted">{course.description}</p>
          </section>
        )}
      </div>
    </div>
  );
}
