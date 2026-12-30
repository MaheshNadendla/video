import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { BookOpen, GraduationCap, LayoutDashboard, LogOut } from 'lucide-react';
import useLogout from '../../hooks/useLogout';
import { isTeacher } from '../../lib/routes';
import Avatar from '../ui/Avatar';

export default function UserMenu() {
  const user = useSelector((state) => state.auth.user);
  const logout = useLogout();
  const { key } = useLocation();
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === key; // Moving to another page closes the menu.
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => { if (!ref.current?.contains(e.target)) setOpenAt(null); };
    const onKey = (e) => { if (e.key === 'Escape') setOpenAt(null); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const teaches = isTeacher(user);
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-raised';

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpenAt(open ? null : key)} aria-expanded={open} aria-label="Account menu" className="flex rounded-full">
        <Avatar name={user?.name} src={user?.avatar} />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-xl">
          <div className="mb-2 border-b border-line px-3 pt-1 pb-3">
            <p className="truncate font-semibold">{user?.name}</p>
            <p className="truncate text-sm text-muted">{user?.email}</p>
          </div>
          <Link to="/learning" className={item}><GraduationCap size={18} className="text-muted" /> My learning</Link>
          <Link to="/courses" className={item}><BookOpen size={18} className="text-muted" /> All courses</Link>
          {teaches && <Link to="/teacher/dashboard" className={item}><LayoutDashboard size={18} className="text-muted" /> Teaching</Link>}
          <button type="button" onClick={logout} className={item}><LogOut size={18} className="text-muted" /> Sign out</button>
        </div>
      )}
    </div>
  );
}
