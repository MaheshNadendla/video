import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import courseReducer from './slices/courseSlice.js';

const store = configureStore({
  reducer: {
    auth: authReducer,
    courses: courseReducer
  },
  devTools: import.meta.env.DEV
});

export default store;
