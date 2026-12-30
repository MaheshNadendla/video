import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosInstance';
import { logout } from '../store/slices/authSlice';

export default function useLogout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const refreshToken = useSelector((state) => state.auth.refreshToken);

  return async () => {
    try {
      // Cancels the session on the server, so the saved token can't be reused.
      await api.post('/auth/logout', { refreshToken }, { timeout: 4000 });
    } catch {
      // Sign out on this device even if the server can't be reached.
    }
    dispatch(logout());
    navigate('/');
  };
}
