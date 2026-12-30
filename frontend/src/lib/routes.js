export const isTeacher = (user) => user?.role === 'teacher' || user?.role === 'admin';

/** Where each kind of user lands after signing in. */
export const homeFor = (user) => (isTeacher(user) ? '/teacher/dashboard' : '/courses');
