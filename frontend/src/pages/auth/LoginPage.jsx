import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import api from '../../api/axiosInstance';
import AuthLayout, { FormError } from '../../components/auth/AuthLayout';
import GoogleButton from '../../components/auth/GoogleButton';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import PasswordField from '../../components/ui/PasswordField';
import useTitle from '../../hooks/useTitle';
import { errorMessage } from '../../lib/format';
import { setCredentials } from '../../store/slices/authSlice';

export default function LoginPage() {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useTitle('Sign in');

  // GuestRoute sends the user to the right page once they're signed in.
  const signIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', { email, password });
      dispatch(setCredentials(data));
    } catch (err) {
      setError(errorMessage(err, "We couldn't sign you in. Try again."));
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Pick up where you stopped.">
      <FormError>{error}</FormError>
      <form onSubmit={signIn} className="space-y-5">
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Sign in</Button>
      </form>
      <GoogleButton />
      <p className="mt-8 text-sm text-muted">New here? <Link to="/register" state={state} className="font-semibold text-accent hover:underline">Create an account</Link></p>
    </AuthLayout>
  );
}
