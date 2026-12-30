import { createSlice } from '@reduxjs/toolkit';

const courseSlice = createSlice({
  name: 'courses',
  initialState: {
    courses: [],
    currentCourse: null,
    lectures: [],
    currentLecture: null,
    myCourses: [], // Teacher's own courses
    myEnrollments: [], // Student's enrolled courses
    loading: false,
    error: null
  },
  reducers: {
    setLoading: (state, action) => { state.loading = action.payload; },
    setCourses: (state, action) => { state.courses = action.payload; state.loading = false; },
    setCurrentCourse: (state, action) => { state.currentCourse = action.payload; },
    setLectures: (state, action) => { state.lectures = action.payload; state.loading = false; },
    setCurrentLecture: (state, action) => { state.currentLecture = action.payload; },
    setMyCourses: (state, action) => { state.myCourses = action.payload; state.loading = false; },
    setMyEnrollments: (state, action) => { state.myEnrollments = action.payload; state.loading = false; },
    addCourse: (state, action) => { state.myCourses.unshift(action.payload); },
    updateCourseInList: (state, action) => {
      const idx = state.myCourses.findIndex(c => c._id === action.payload._id);
      if (idx !== -1) state.myCourses[idx] = action.payload;
    },
    removeCourse: (state, action) => {
      state.myCourses = state.myCourses.filter(c => c._id !== action.payload);
    },
    addLecture: (state, action) => { state.lectures.push(action.payload); },
    updateLecture: (state, action) => {
      const idx = state.lectures.findIndex(l => l._id === action.payload._id);
      if (idx !== -1) state.lectures[idx] = { ...state.lectures[idx], ...action.payload };
    },
    removeLecture: (state, action) => {
      state.lectures = state.lectures.filter(l => l._id !== action.payload);
    },
    setError: (state, action) => { state.error = action.payload; state.loading = false; }
  }
});

export const {
  setLoading, setCourses, setCurrentCourse, setLectures, setCurrentLecture,
  setMyCourses, setMyEnrollments, addCourse, updateCourseInList, removeCourse,
  addLecture, updateLecture, removeLecture, setError
} = courseSlice.actions;
export default courseSlice.reducer;
