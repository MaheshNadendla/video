import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Eye, ListVideo, Plus } from 'lucide-react';
import api from '../../api/axiosInstance';
import CourseForm from '../../components/course/CourseForm';
import LectureModal from '../../components/course/LectureModal';
import LectureRow from '../../components/course/LectureRow';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import { EmptyState, LoadError, PageLoader } from '../../components/ui/Feedback';
import useApi from '../../hooks/useApi';
import useTitle from '../../hooks/useTitle';
import { errorMessage, plural } from '../../lib/format';

const MAX_SIZE = 2 * 1024 * 1024 * 1024;
const TABS = [{ id: 'lectures', label: 'Lectures' }, { id: 'details', label: 'Details' }];

export default function ManageCourse() {
  // The key gives each course its own page state when switching between courses.
  const { id } = useParams();
  return <CourseEditor key={id} id={id} />;
}

function CourseEditor({ id }) {
  const navigate = useNavigate();
  const { reload: reloadList } = useOutletContext();
  const courseApi = useApi(`/courses/${id}`);
  const { data: lectures, error, reload, mutate } = useApi(`/courses/${id}/lectures`);

  const [tab, setTab] = useState('lectures');
  const [dialog, setDialog] = useState(null); // { type, lecture }
  const [uploads, setUploads] = useState({});
  const [publishing, setPublishing] = useState(false);
  const [dragId, setDragId] = useState(null);
  const controllers = useRef({});

  const course = courseApi.data?.course;
  const processing = (lectures || []).some((l) => l.uploadStatus === 'processing' || l.uploadStatus === 'uploading');
  const uploading = Object.keys(uploads).length > 0;
  useTitle(course?.title);

  // While videos are being processed, check on them every few seconds.
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(reload, 5000);
    return () => {
      clearInterval(timer);
      reloadList();
    };
  }, [processing, reload, reloadList]);

  // Closing the tab would cancel an upload, so ask first.
  useEffect(() => {
    if (!uploading) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [uploading]);

  // Stop uploads when leaving this page.
  useEffect(() => {
    const active = controllers.current;
    return () => Object.values(active).forEach((controller) => controller.abort());
  }, []);

  if (courseApi.loading || (!lectures && !error)) return <PageLoader />;
  if (!course || !lectures) return <LoadError error={courseApi.error || error} onRetry={() => { courseApi.reload(); reload(); }} title="This course didn't load" />;

  const ready = lectures.filter((l) => l.uploadStatus === 'completed').length;

  const uploadVideo = async (lecture, file) => {
    if (!file) return;
    if (file.size > MAX_SIZE) {
      toast.error('This file is over 2 GB. Export a smaller version and try again.');
      return;
    }
    const controller = new AbortController();
    controllers.current[lecture._id] = controller;
    const setPercent = (percent) => setUploads((prev) => ({ ...prev, [lecture._id]: { percent } }));
    const body = new FormData();
    body.append('video', file);
    setPercent(0);
    try {
      await api.post(`/courses/${id}/lectures/${lecture._id}/upload`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 0, // Large videos take longer than the usual limit
        signal: controller.signal,
        onUploadProgress: ({ loaded, total }) => setPercent(total ? Math.round((loaded / total) * 100) : 0)
      });
      toast.success('Uploaded. The video is being processed.');
    } catch (err) {
      if (!controller.signal.aborted) toast.error(errorMessage(err, "The upload didn't finish. Try again."));
    } finally {
      delete controllers.current[lecture._id];
      setUploads((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== lecture._id)));
      reload();
    }
  };

  const saveOrder = async (list) => {
    try {
      await api.put(`/courses/${id}/lectures/reorder`, { lectureIds: list.map((l) => l._id) });
    } catch (err) {
      toast.error(errorMessage(err, "The new order wasn't saved. Try again."));
      reload();
    }
  };
  const reordered = (from, to) => {
    const list = [...lectures];
    list.splice(to, 0, ...list.splice(from, 1));
    return list;
  };
  const move = (from, step) => {
    const list = reordered(from, from + step);
    mutate(() => list);
    saveOrder(list);
  };
  const dragOver = (index) => {
    const from = lectures.findIndex((l) => l._id === dragId);
    if (from === -1 || from === index) return;
    const list = reordered(from, index);
    mutate(() => list);
  };

  const togglePublish = async () => {
    setPublishing(true);
    try {
      await api.post(`/courses/${id}/publish`);
      toast.success(course.isPublished ? 'Course unpublished' : 'Course published');
      courseApi.reload();
      reloadList();
    } catch (err) {
      toast.error(errorMessage(err, "That didn't work. Try again."));
    } finally {
      setPublishing(false);
    }
  };

  const deleteLecture = async () => {
    try {
      await api.delete(`/courses/${id}/lectures/${dialog.lecture._id}`);
      toast.success('Lecture deleted');
      reload();
      reloadList();
    } catch (err) {
      toast.error(errorMessage(err, "The lecture wasn't deleted. Try again."));
    }
    setDialog(null);
  };

  const deleteCourse = async () => {
    try {
      await api.delete(`/courses/${id}`);
      toast.success('Course deleted');
      reloadList();
      navigate('/teacher/courses');
    } catch (err) {
      toast.error(errorMessage(err, "The course wasn't deleted. Try again."));
      setDialog(null);
    }
  };

  return (
    <>
      <Link to="/teacher/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} /> Your courses</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold break-words">{course.title}</h1>
          <p className="mt-2 flex items-center gap-3 text-sm text-muted">
            <Badge tone={course.isPublished ? 'success' : 'neutral'}>{course.isPublished ? 'Published' : 'Draft'}</Badge>
            {plural(ready, 'lecture')} ready, {plural(course.enrollmentCount, 'student')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button as={Link} to={`/courses/${id}`} variant="secondary"><Eye size={17} /> Preview</Button>
          <Button onClick={togglePublish} loading={publishing} disabled={!course.isPublished && ready === 0} variant={course.isPublished ? 'secondary' : 'primary'}>{course.isPublished ? 'Unpublish' : 'Publish'}</Button>
        </div>
      </div>
      {!course.isPublished && ready === 0 && <p className="mt-4 text-sm text-muted">You can publish once at least one lecture has a video ready.</p>}

      <div role="group" aria-label="Section" className="mt-8 mb-8 flex gap-6 border-b border-line">
        {TABS.map(({ id: tabId, label }) => (
          <button key={tabId} type="button" aria-pressed={tab === tabId} onClick={() => setTab(tabId)} className={`-mb-px border-b-2 pb-3 text-sm font-semibold ${tab === tabId ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      {tab === 'lectures' && (lectures.length === 0 ? (
        <EmptyState icon={ListVideo} title="Add your first lecture" action={<Button onClick={() => setDialog({ type: 'lecture' })}><Plus size={18} /> Add lecture</Button>}>
          Name the lecture, then upload its video.
        </EmptyState>
      ) : (
        <>
          <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line">
            {lectures.map((lecture, index) => (
              <LectureRow
                key={lecture._id} lecture={lecture} courseId={id} index={index} count={lectures.length}
                upload={uploads[lecture._id]} dragging={dragId === lecture._id}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', lecture._id); setDragId(lecture._id); }}
                onDragEnter={() => dragOver(index)}
                onDragEnd={() => { setDragId(null); saveOrder(lectures); }}
                onMove={(step) => move(index, step)}
                onUpload={(file) => uploadVideo(lecture, file)}
                onCancelUpload={() => controllers.current[lecture._id]?.abort()}
                onEdit={() => setDialog({ type: 'lecture', lecture })}
                onDelete={() => setDialog({ type: 'deleteLecture', lecture })}
              />
            ))}
          </ol>
          <Button variant="secondary" onClick={() => setDialog({ type: 'lecture' })} className="mt-4"><Plus size={18} /> Add lecture</Button>
        </>
      ))}

      {tab === 'details' && (
        <>
          <CourseForm course={course} onSaved={() => { courseApi.reload(); reloadList(); }} />
          <section className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
            <div><h2 className="font-bold">Delete this course</h2><p className="mt-1 text-sm text-muted">Removes its lectures and enrollments for everyone.</p></div>
            <Button variant="danger" onClick={() => setDialog({ type: 'deleteCourse' })}>Delete course</Button>
          </section>
        </>
      )}

      {dialog?.type === 'lecture' && <LectureModal courseId={id} lectureId={dialog.lecture?._id} onSaved={reload} onClose={() => setDialog(null)} />}
      {dialog?.type === 'deleteLecture' && (
        <ConfirmModal title="Delete this lecture?" confirmLabel="Delete lecture" onConfirm={deleteLecture} onClose={() => setDialog(null)}>
          Students will no longer be able to watch "{dialog.lecture.title}". This can't be undone.
        </ConfirmModal>
      )}
      {dialog?.type === 'deleteCourse' && (
        <ConfirmModal title="Delete this course?" confirmLabel="Delete course" onConfirm={deleteCourse} onClose={() => setDialog(null)}>
          "{course.title}", its {plural(lectures.length, 'lecture')} and {plural(course.enrollmentCount, 'enrollment')} will be removed. This can't be undone.
        </ConfirmModal>
      )}
    </>
  );
}
