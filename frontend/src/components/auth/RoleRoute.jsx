import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Lock } from 'lucide-react';
import Button from '../ui/Button';
import { EmptyState } from '../ui/Feedback';

export default function RoleRoute({ children, allowedRoles }) {
  const { user, accessToken } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!accessToken) return <Navigate to="/login" state={{ from: location }} replace />;

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="page flex min-h-screen items-center justify-center">
        <EmptyState icon={Lock} title="This page is for teachers" action={<Button as={Link} to="/courses">Browse courses</Button>}>
          Your account is a student account, so you can't open the teaching pages.
        </EmptyState>
      </div>
    );
  }
  return children;
}
