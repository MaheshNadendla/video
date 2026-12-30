import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosInstance';
import { CATEGORIES } from '../../config/categories';
import { errorMessage } from '../../lib/format';
import { FormError } from '../auth/AuthLayout';
import Button from '../ui/Button';
import Field from '../ui/Field';
import Modal from '../ui/Modal';

export default function CreateCourseModal({ onClose, onCreated }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', category: CATEGORIES[0], description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/courses', form);
      onCreated();
      navigate(`/teacher/courses/${data._id}`);
    } catch (err) {
      setError(errorMessage(err, "The course wasn't created. Try again."));
      setSaving(false);
    }
  };

  return (
    <Modal title="New course" onClose={onClose}>
      <FormError>{error}</FormError>
      <form onSubmit={create} className="space-y-5">
        <Field label="Title" name="title" required maxLength={200} placeholder="SQL for beginners" value={form.title} onChange={change} autoFocus />
        <Field label="Category" name="category" as="select" value={form.category} onChange={change}>
          {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
        </Field>
        <Field label="Description" name="description" as="textarea" maxLength={5000} hint="Optional. You can change all of this later." value={form.description} onChange={change} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Create course</Button>
        </div>
      </form>
    </Modal>
  );
}
