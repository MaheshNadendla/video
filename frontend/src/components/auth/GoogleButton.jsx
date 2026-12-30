import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import api from '../../api/axiosInstance';
import useTheme from '../../hooks/useTheme';
import { errorMessage } from '../../lib/format';
import { setCredentials } from '../../store/slices/authSlice';
import { FormError } from './AuthLayout';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Google sign-in. Hidden when no client ID is set. */
export default function GoogleButton() {
  const dispatch = useDispatch();
  const { theme } = useTheme();
  const [error, setError] = useState('');
  if (!clientId) return null;

  const signIn = async ({ credential }) => {
    setError('');
    try {
      const { data } = await api.post('/auth/google', { credential });
      dispatch(setCredentials(data));
    } catch (err) {
      setError(errorMessage(err, "Google sign-in didn't work. Try again, or use your email."));
    }
  };

  return (
    <div className="mt-6">
      <div className="mb-6 flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
      </div>
      <FormError>{error}</FormError>
      <div className="flex min-h-11 justify-center" style={{ colorScheme: 'light' }}>
        <GoogleOAuthProvider clientId={clientId}>
          <GoogleLogin key={theme} onSuccess={signIn} onError={() => setError("Google sign-in didn't work. Try again, or use your email.")} theme={theme === 'dark' ? 'filled_black' : 'outline'} text="continue_with" size="large" width="320" />
        </GoogleOAuthProvider>
      </div>
    </div>
  );
}
