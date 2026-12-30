import { useEffect, useState } from 'react';
import api from '../api/axiosInstance';
import useApi from './useApi';

/** The signed-in student's courses, each with how many lectures they've finished. */
export default function useLearning(enabled = true) {
  const { data, error, loading, reload } = useApi(enabled ? '/enrollments/my' : null);
  const [progress, setProgress] = useState({ source: null, byCourse: {} });

  useEffect(() => {
    if (!data) return;
    let active = true;
    const ids = data.filter((e) => e.course).map((e) => e.course._id);
    Promise.all(ids.map((id) => api.get(`/progress/${id}`).then((res) => [id, res.data.progress]).catch(() => [id, []])))
      .then((entries) => active && setProgress({ source: data, byCourse: Object.fromEntries(entries) }));
    return () => { active = false; };
  }, [data]);

  const items = (data || []).filter((e) => e.course).map(({ _id, course, enrolledAt }) => {
    const records = progress.byCourse[course._id] || [];
    const total = course.totalLectures || 0;
    const completed = Math.min(records.filter((r) => r.isCompleted).length, total);
    return {
      id: _id, course, enrolledAt, total, completed,
      started: records.length > 0,
      percent: total ? Math.round((completed / total) * 100) : 0
    };
  });

  return { items, error, reload, loading: loading || (Boolean(data) && progress.source !== data) };
}
