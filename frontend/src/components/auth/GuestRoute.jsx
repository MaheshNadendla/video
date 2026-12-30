import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { homeFor } from '../../lib/routes';

/** Login and register. Signed-in users go to the page they wanted, or to their home page. */
export default function GuestRoute({ children }) {
  const user = useSelector((state) => state.auth.user);
  const { state } = useLocation();
  if (!user) return children;
  const from = state?.from;
  return <Navigate to={from ? `${from.pathname}${from.search || ''}` : homeFor(user)} replace />;
}
