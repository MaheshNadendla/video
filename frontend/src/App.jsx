import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from './store/slices/authSlice';
import api from './api/axiosInstance';

import GuestRoute from './components/auth/GuestRoute';
import ProtectedRoute from './components/auth/ProtectedRoute';
import RoleRoute from './components/auth/RoleRoute';
import SiteLayout from './components/layout/SiteLayout';
import { PageLoader } from './components/ui/Feedback';

import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import BrowseCourses from './pages/student/BrowseCourses';
import CourseDetail from './pages/student/CourseDetail';
import MyLearning from './pages/student/MyLearning';

// Loaded only when opened, which keeps the first visit fast.
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const PlayerPage = lazy(() => import('./pages/student/PlayerPage'));
const DashboardLayout = lazy(() => import('./components/layout/DashboardLayout'));
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const TeacherCourses = lazy(() => import('./pages/teacher/TeacherCourses'));
const ManageCourse = lazy(() => import('./pages/teacher/ManageCourse'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const userId = useSelector((state) => state.auth.user?.id);
  const dispatch = useDispatch();

  // Check the saved session on load. Only a rejected session signs the user out,
  // not a slow connection or a busy server.
  useEffect(() => {
    if (!userId) return;
    api.get('/auth/me').catch((err) => {
      if (err.response?.status === 401) dispatch(logout());
    });
  }, [dispatch, userId]);

  return (
    <Suspense fallback={<PageLoader />}>
      <ScrollToTop />
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/courses" element={<BrowseCourses />} />
          <Route path="/courses/:courseId" element={<CourseDetail />} />
          <Route path="/learning" element={<ProtectedRoute><MyLearning /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />

        <Route path="/course/:courseId/:lectureId?" element={<ProtectedRoute><PlayerPage /></ProtectedRoute>} />

        <Route element={<RoleRoute allowedRoles={['teacher', 'admin']}><DashboardLayout /></RoleRoute>}>
          <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
          <Route path="/teacher/courses" element={<TeacherCourses />} />
          <Route path="/teacher/courses/:id" element={<ManageCourse />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
