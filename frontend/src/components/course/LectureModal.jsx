import { useState } from 'react';
import api from '../../api/axiosInstance';
import useApi from '../../hooks/useApi';
import { errorMessage } from '../../lib/format';
import { FormError } from '../auth/AuthLayout';
import Button from '../ui/Button';
import Field from '../ui/Field';
import { PageLoader } from '../ui/Feedback';
import Modal from '../ui/Modal';

function LectureForm({ initial, submitLabel, onSubmit, onClose }) {
  const [form, setForm] = useState({ title: initial?.title || '', description: initial?.description || '', isFree: Boolean(initial?.isFree) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "The lecture wasn't saved. Try again."));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      <Field label="Title" required maxLength={300} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
      <Field label="Description" as="textarea" hint="Optional. Shown under the video." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={form.isFree} onChange={(e) => setForm({ ...form, isFree: e.target.checked })} className="mt-1 size-4 accent-(--accent)" />
        <span><span className="font-semibold">Free preview</span><br /><span className="text-sm text-muted">Signed-in students can watch it before they enroll.</span></span>
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={saving}>{submitLabel}</Button>
      </div>
    </form>
  );
}

/** Adds a lecture, or edits one when lectureId is given. */
export default function LectureModal({ courseId, lectureId, onSaved, onClose }) {
  const base = `/courses/${courseId}/lectures`;
  const { data, error, loading } = useApi(lectureId ? `${base}/${lectureId}` : null);

  const save = async (form) => {
    if (lectureId) await api.put(`${base}/${lectureId}`, form);
    else await api.post(base, form);
    onSaved();
  };

  return (
    <Modal title={lectureId ? 'Edit lecture' : 'New lecture'} onClose={onClose}>
      {loading ? <PageLoader /> : error ? <p className="text-muted">{errorMessage(error, "This lecture didn't load. Close this and try again.")}</p>
        : <LectureForm initial={data} submitLabel={lectureId ? 'Save changes' : 'Add lecture'} onSubmit={save} onClose={onClose} />}
    </Modal>
  );
}
