import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Play } from 'lucide-react';
import api from '../../api/axiosInstance';
import UpNext from '../../components/player/UpNext';
import VideoPlayer from '../../components/player/VideoPlayer';
import Button from '../../components/ui/Button';
import { EmptyState, LoadError, PageLoader } from '../../components/ui/Feedback';
import ProgressBar from '../../components/ui/ProgressBar';
import ThemeToggle from '../../components/ui/ThemeToggle';
import useApi from '../../hooks/useApi';
import useFullscreen from '../../hooks/useFullscreen';
import useTitle from '../../hooks/useTitle';
import { errorMessage, formatClock } from '../../lib/format';

const SAVE_EVERY = 10; // seconds

const Centered = ({ children }) => <div className="page flex min-h-screen flex-col justify-center py-12">{children}</div>;

export default function PlayerPage() {
  const { courseId, lectureId } = useParams();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);

  const course = useApi(`/courses/${courseId}`);
  const enrollment = useApi(`/enrollments/check/${courseId}`);
  const saved = useApi(`/progress/${courseId}`);
  const resume = useApi(lectureId ? null : `/progress/resume/${courseId}`);
  const lecture = useApi(lectureId ? `/courses/${courseId}/lectures/${lectureId}` : null);

  const [local, setLocal] = useState({}); // Progress made during this visit, by lecture ID
  const [endedId, setEndedId] = useState(null);
  const lastSaved = useRef({ id: null, time: 0 });
  const activeRef = useRef(null);
  const stageRef = useRef(null); // Stays in place between lectures, so full screen isn't lost
  const { fullscreen, expanded, toggle: toggleFullscreen } = useFullscreen(stageRef);
  useTitle(lecture.data?.title);

  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest' }); }, [lectureId, course.data]);

  const lectures = (course.data?.lectures || []).filter((l) => l.uploadStatus === 'completed');
  const index = lectures.findIndex((l) => l._id === lectureId);
  const current = lectures[index];
  const next = lectures[index + 1];
  const previous = lectures[index - 1];

  const recordFor = (id) => local[id] || (saved.data?.progress || []).find((p) => p.lecture === id);
  const isDone = (id) => Boolean(recordFor(id)?.isCompleted);
  const doneCount = lectures.filter((l) => isDone(l._id)).length;

  const save = async (time, duration, finished = false) => {
    const before = recordFor(lectureId);
    // Watching a finished lecture again must not mark it as unfinished.
    const watched = finished || before?.isCompleted ? duration : Math.max(before?.watchedDuration || 0, time);
    lastSaved.current = { id: lectureId, time };
    setLocal((prev) => ({ ...prev, [lectureId]: { watchedDuration: watched, lastPosition: time, isCompleted: watched / duration >= 0.9 } }));
    await api.post('/progress', { courseId, lectureId, watchedDuration: watched, totalDuration: duration, lastPosition: time });
  };

  const handleProgress = (time, duration, force) => {
    const last = lastSaved.current;
    const moved = last.id !== lectureId || Math.abs(time - last.time) >= (force ? 1 : SAVE_EVERY);
    if (moved && time >= 1) save(time, duration).catch(() => { /* Saved again in a few seconds. */ });
  };

  const handleEnded = () => {
    const { duration } = videoLength(lecture.data);
    save(0, duration, true).catch(() => {});
    if (next) setEndedId(lectureId);
    else toast.success("That was the last lecture");
  };

  const markDone = async () => {
    try {
      await save(recordFor(lectureId)?.lastPosition || 0, videoLength(lecture.data).duration, true);
      toast.success('Marked as done');
    } catch (err) {
      toast.error(errorMessage(err, "Your progress didn't save. Try again."));
    }
  };

  const nextId = next?._id;
  const playNext = () => navigate(`/course/${courseId}/${nextId}`);

  if (course.loading || enrollment.loading || saved.loading || resume.loading) return <PageLoader />;

  if (!course.data) {
    return <Centered><LoadError error={course.error} onRetry={course.reload} title="This course didn't load" /></Centered>;
  }

  const details = course.data.course;
  const manages = user?.role === 'admin' || details.instructor?._id === user?.id;
  if (!manages && enrollment.data && !enrollment.data.enrolled && !current?.isFree) return <Navigate to={`/courses/${courseId}`} replace />;

  if (lectures.length === 0) {
    return <Centered><EmptyState title="No lectures to watch yet" action={<Button as={Link} to={`/courses/${courseId}`}>Back to the course</Button>}>The teacher is still adding videos.</EmptyState></Centered>;
  }

  if (!current) {
    const resumeId = resume.data?.lecture?._id;
    const target = lectures.find((l) => l._id === resumeId) || lectures.find((l) => !isDone(l._id)) || lectures[0];
    return <Navigate to={`/course/${courseId}/${target._id}`} replace />;
  }

  const record = recordFor(lectureId);
  const nearEnd = record?.lastPosition > current.duration * 0.95;
  const startAt = record && !nearEnd ? record.lastPosition || 0 : 0;

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-3 sm:px-5">
        <Button as={Link} to={`/courses/${courseId}`} variant="ghost" size="icon" aria-label="Back to the course"><ArrowLeft size={20} /></Button>
        <p className="min-w-0 flex-1 truncate font-bold">{details.title}</p>
        <div className="hidden w-52 items-center gap-3 sm:flex">
          <ProgressBar value={(doneCount / lectures.length) * 100} label="Course progress" className="flex-1" />
          <span className="text-sm whitespace-nowrap text-muted tabular-nums">{doneCount} of {lectures.length}</span>
        </div>
        <ThemeToggle />
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-w-0 lg:flex-1 lg:overflow-y-auto">
          <div className="mx-auto max-w-[calc((100vh-13rem)*16/9)] min-w-0 sm:p-5 lg:min-w-[60%]">
            <div ref={stageRef} className={expanded ? 'fixed inset-0 z-[70] bg-black' : fullscreen ? 'bg-black' : ''}>
            {lecture.data ? (
              <VideoPlayer key={lectureId} lecture={lecture.data} startAt={startAt} onProgress={handleProgress} onEnded={handleEnded} fullscreen={fullscreen} onToggleFullscreen={toggleFullscreen}>
                {endedId === lectureId && next && <UpNext lecture={next} onPlay={playNext} onCancel={() => setEndedId(null)} />}
              </VideoPlayer>
            ) : lecture.error ? (
              <LoadError error={lecture.error} onRetry={lecture.reload} title="This lecture didn't load" />
            ) : <div className={`skeleton w-full rounded-none ${fullscreen ? 'h-full bg-black' : 'aspect-video sm:rounded-xl'}`} />}
            </div>

            <div className="px-4 py-6 sm:px-0">
              <h1 className="text-2xl font-bold">{current.title}</h1>
              <div className="mt-5 flex flex-wrap gap-2">
                {previous && <Button as={Link} to={`/course/${courseId}/${previous._id}`} variant="secondary"><ChevronLeft size={18} /> Previous</Button>}
                {next && <Button as={Link} to={`/course/${courseId}/${nextId}`} variant="secondary">Next <ChevronRight size={18} /></Button>}
                {isDone(lectureId)
                  ? <span className="flex h-11 items-center gap-2 px-3 text-sm font-semibold text-accent"><CheckCircle2 size={18} /> Done</span>
                  : <Button variant="ghost" onClick={markDone} disabled={!lecture.data}><Check size={18} /> Mark as done</Button>}
              </div>
              {lecture.data?.description && <p className="mt-6 max-w-[70ch] leading-relaxed whitespace-pre-line text-muted">{lecture.data.description}</p>}
            </div>
          </div>
        </main>

        <aside className="flex shrink-0 flex-col border-t border-line lg:w-96 lg:border-t-0 lg:border-l">
          <h2 className="px-5 pt-5 pb-3 text-lg font-bold">Lectures</h2>
          <ol className="flex-1 px-2 pb-6 lg:overflow-y-auto">
            {lectures.map((item, i) => {
              const active = item._id === lectureId;
              return (
                <li key={item._id} ref={active ? activeRef : null}>
                  <Link to={`/course/${courseId}/${item._id}`} aria-current={active ? 'true' : undefined} className={`flex items-start gap-3 rounded-lg px-3 py-3 ${active ? 'bg-accent-soft' : 'hover:bg-raised'}`}>
                    <span className={`mt-0.5 shrink-0 ${active || isDone(item._id) ? 'text-accent' : 'text-muted'}`}>
                      {isDone(item._id) ? <CheckCircle2 size={19} aria-label="Done" /> : active ? <Play size={19} fill="currentColor" aria-label="Playing" /> : <Circle size={19} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`line-clamp-2 text-sm leading-snug ${active ? 'font-bold' : 'font-medium'}`}>{i + 1}. {item.title}</span>
                      <span className="mt-1 block text-sm text-muted tabular-nums">{formatClock(item.duration)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}

// Very short clips can be stored with a length of 0, which would break the percentage.
function videoLength(lecture) {
  return { duration: Math.max(1, lecture?.duration || 0) };
}
