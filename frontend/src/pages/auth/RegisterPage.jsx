import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { GraduationCap, Presentation } from 'lucide-react';
import api from '../../api/axiosInstance';
import AuthLayout, { FormError } from '../../components/auth/AuthLayout';
import GoogleButton from '../../components/auth/GoogleButton';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import PasswordField from '../../components/ui/PasswordField';
import useTitle from '../../hooks/useTitle';
import { errorMessage } from '../../lib/format';
import { setCredentials } from '../../store/slices/authSlice';

const ROLES = [
  { value: 'student', label: 'I want to learn', icon: GraduationCap },
  { value: 'teacher', label: 'I want to teach', icon: Presentation }
];

export default function RegisterPage() {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: params.get('role') === 'teacher' ? 'teacher' : 'student' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useTitle('Create an account');

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const register = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/register', form);
      dispatch(setCredentials(data));
    } catch (err) {
      setError(errorMessage(err, "We couldn't create your account. Try again."));
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Create an account" subtitle="It's free and takes a minute.">
      <FormError>{error}</FormError>
      <form onSubmit={register} className="space-y-5">
        <fieldset>
          <legend className="sr-only">Account type</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(({ value, label, icon }) => {
              const Icon = icon;
              return (
                <label key={value} className="flex cursor-pointer flex-col gap-2 rounded-lg border border-line-strong p-3.5 text-sm font-semibold text-muted has-checked:border-accent has-checked:bg-accent-soft has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                  <input type="radio" name="role" value={value} checked={form.role === value} onChange={change} className="sr-only" />
                  <Icon size={20} aria-hidden="true" className={form.role === value ? 'text-accent' : ''} />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <Field label="Full name" name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={change} />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={change} />
        <PasswordField label="Password" name="password" autoComplete="new-password" required minLength={6} hint="At least 6 characters" value={form.password} onChange={change} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
      </form>
      {form.role === 'student' && <GoogleButton />}
      <p className="mt-8 text-sm text-muted">Already have an account? <Link to="/login" state={state} className="font-semibold text-accent hover:underline">Sign in</Link></p>
    </AuthLayout>
  );
}
