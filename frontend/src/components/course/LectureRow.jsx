import { useRef } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2, Upload, X } from 'lucide-react';
import useApi from '../../hooks/useApi';
import { formatClock } from '../../lib/format';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import ProgressBar from '../ui/ProgressBar';

const STATUS = {
  pending: { tone: 'neutral', label: 'No video' },
  uploading: { tone: 'warning', label: 'Waiting to process' },
  processing: { tone: 'accent', label: 'Processing' },
  completed: { tone: 'success', label: 'Ready' },
  failed: { tone: 'danger', label: 'Failed' }
};

function FailureReason({ path }) {
  const { data } = useApi(path);
  const noSound = /does not contain any stream|matches no streams/i.test(data?.error || '');
  return (
    <p className="mt-2 text-sm text-danger">
      {noSound ? 'This video has no sound track. Add one, then upload it again.' : "We couldn't process this video. Upload it again, or try exporting it as an MP4."}
    </p>
  );
}

export default function LectureRow({ lecture, courseId, index, count, upload, dragging, onDragStart, onDragEnter, onDragEnd, onMove, onUpload, onCancelUpload, onEdit, onDelete }) {
  const fileRef = useRef(null);
  const status = STATUS[lecture.uploadStatus] || STATUS.pending;
  const busy = Boolean(upload) || ['uploading', 'processing'].includes(lecture.uploadStatus);

  return (
    <li
      onDragEnter={onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      className={`flex flex-wrap items-center gap-x-3 gap-y-3 bg-surface px-3 py-3.5 sm:flex-nowrap sm:px-4 ${dragging ? 'opacity-40' : ''}`}
    >
      <span draggable onDragStart={onDragStart} onDragEnd={onDragEnd} title="Drag to reorder" className="hidden cursor-grab text-muted active:cursor-grabbing sm:block"><GripVertical size={18} aria-hidden="true" /></span>
      <span className="w-5 shrink-0 text-sm text-muted tabular-nums">{index + 1}</span>

      <div className="min-w-0 flex-1 basis-3/5 sm:basis-auto">
        <p className="font-semibold break-words">{lecture.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
          {upload ? <Badge tone="accent">Uploading {upload.percent}%</Badge>
            : <Badge tone={status.tone}>{status.label}{lecture.uploadStatus === 'processing' && ` ${lecture.processingProgress || 0}%`}</Badge>}
          {lecture.isFree && <Badge>Free preview</Badge>}
          {lecture.duration > 0 && <span className="tabular-nums">{formatClock(lecture.duration)}</span>}
        </div>
        {upload && <ProgressBar value={upload.percent} label={`Uploading ${lecture.title}`} className="mt-3 max-w-md" />}
        {!upload && lecture.uploadStatus === 'processing' && <ProgressBar value={lecture.processingProgress} label={`Processing ${lecture.title}`} className="mt-3 max-w-md" />}
        {!upload && lecture.uploadStatus === 'failed' && <FailureReason path={`/courses/${courseId}/lectures/${lecture._id}/status`} />}
      </div>

      <div className="flex w-full items-center justify-end gap-0.5 sm:w-auto">
        <input ref={fileRef} type="file" accept="video/*" className="hidden" aria-label={`Video for ${lecture.title}`} onChange={(e) => { onUpload(e.target.files[0]); e.target.value = ''; }} />
        {upload
          ? <Button variant="secondary" size="sm" onClick={onCancelUpload}><X size={16} /> Cancel</Button>
          : <Button variant={lecture.uploadStatus === 'completed' ? 'ghost' : 'secondary'} size="sm" disabled={busy} onClick={() => fileRef.current.click()} className="mr-auto sm:mr-1"><Upload size={16} /> {lecture.uploadStatus === 'completed' ? 'Replace' : 'Upload video'}</Button>}
        <Button variant="ghost" size="icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${lecture.title} up`}><ArrowUp size={17} /></Button>
        <Button variant="ghost" size="icon" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${lecture.title} down`}><ArrowDown size={17} /></Button>
        <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Edit ${lecture.title}`}><Pencil size={17} /></Button>
        <Button variant="ghost" size="icon" disabled={busy} onClick={onDelete} aria-label={`Delete ${lecture.title}`}><Trash2 size={17} /></Button>
      </div>
    </li>
  );
}
