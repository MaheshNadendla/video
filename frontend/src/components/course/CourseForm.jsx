import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus } from 'lucide-react';
import api from '../../api/axiosInstance';
import { CATEGORIES } from '../../config/categories';
import { errorMessage } from '../../lib/format';
import { toThumbnail } from '../../lib/image';
import Button from '../ui/Button';
import Field from '../ui/Field';
import CourseCover from './CourseCover';

export default function CourseForm({ course, onSaved }) {
  const [saved, setSaved] = useState({ title: course.title, category: course.category, description: course.description || '', thumbnailUrl: course.thumbnailUrl || '' });
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const changed = Object.keys(form).some((key) => form[key] !== saved[key]);
  const categories = CATEGORIES.includes(form.category) ? CATEGORIES : [form.category, ...CATEGORIES];

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const thumbnailUrl = await toThumbnail(file);
      setForm((prev) => ({ ...prev, thumbnailUrl }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/courses/${course._id}`, form);
      setSaved(form);
      toast.success('Changes saved');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err, "Your changes weren't saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-5">
        <Field label="Title" name="title" required maxLength={200} value={form.title} onChange={change} />
        <Field label="Category" name="category" as="select" value={form.category} onChange={change}>
          {categories.map((name) => <option key={name}>{name}</option>)}
        </Field>
        <Field label="Description" name="description" as="textarea" rows={8} maxLength={5000} hint="Say what students will be able to do at the end, and what they should know first." value={form.description} onChange={change} />
        <Button type="submit" loading={saving} disabled={!changed}>Save changes</Button>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Thumbnail</p>
        <div className="overflow-hidden rounded-xl border border-line"><CourseCover course={{ ...course, thumbnailUrl: form.thumbnailUrl }} /></div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickImage} aria-label="Thumbnail image" />
        <div className="mt-3 flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => fileRef.current.click()}><ImagePlus size={16} /> {form.thumbnailUrl ? 'Change' : 'Add image'}</Button>
          {form.thumbnailUrl && <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, thumbnailUrl: '' })}>Remove</Button>}
        </div>
        <p className="mt-3 text-sm text-muted">Wide images work best. It's cropped to 16:9.</p>
      </div>
    </form>
  );
}
