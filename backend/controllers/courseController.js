import Course from '../models/Course.js';
import Lecture from '../models/Lecture.js';
import Enrollment from '../models/Enrollment.js';
import asyncHandler from '../utils/asyncHandler.js';

// ==========================================
// GET ALL COURSES — Public (paginated)
// GET /api/courses?page=1&limit=12&search=react
// ==========================================
export const getAllCourses = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 12;
  const skip = (page - 1) * limit;
  const search = req.query.search || '';

  let query = { isPublished: true };

  // Text search if provided
  if (search) {
    query.$text = { $search: search };
  }

  const [courses, total] = await Promise.all([
    Course.find(query)
      .populate('instructor', 'name avatar')
      .select('title slug description category thumbnailUrl totalLectures totalDuration enrollmentCount isFree createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Course.countDocuments(query)
  ]);

  res.json({
    courses,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// ==========================================
// GET SINGLE COURSE — Public
// GET /api/courses/:id
// ==========================================
export const getCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id)
    .populate('instructor', 'name avatar email');

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  // Get lectures (only title/order/duration for public view)
  const lectures = await Lecture.find({ courseId: course._id })
    .select('title order duration uploadStatus isFree thumbnail')
    .sort({ order: 1 });

  res.json({ course, lectures });
});

// ==========================================
// CREATE COURSE — Teacher/Admin only
// POST /api/courses
// ==========================================
export const createCourse = asyncHandler(async (req, res) => {
  const { title, description, category, tags, thumbnailUrl, isFree } = req.body;

  if (!title) {
    return res.status(400).json({ message: 'Course title is required' });
  }

  const course = await Course.create({
    title,
    description: description || '',
    category: category || 'General',
    tags: tags || [],
    thumbnailUrl: thumbnailUrl || '',
    isFree: isFree !== false,
    instructor: req.user._id
  });

  res.status(201).json(course);
});

// ==========================================
// UPDATE COURSE — Owner teacher or admin
// PUT /api/courses/:id
// ==========================================
export const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  // Check ownership (teacher can only edit own courses, admin can edit any)
  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to edit this course' });
  }

  const allowedFields = ['title', 'description', 'category', 'tags', 'thumbnailUrl', 'isFree'];
  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      course[field] = req.body[field];
    }
  });

  await course.save();
  res.json(course);
});

// ==========================================
// DELETE COURSE — Owner teacher or admin
// DELETE /api/courses/:id
// ==========================================
export const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to delete this course' });
  }

  // Delete all related lectures
  await Lecture.deleteMany({ courseId: course._id });
  await Enrollment.deleteMany({ course: course._id });
  await Course.findByIdAndDelete(course._id);

  res.json({ message: 'Course deleted successfully' });
});

// ==========================================
// PUBLISH/UNPUBLISH COURSE
// POST /api/courses/:id/publish
// ==========================================
export const publishCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized' });
  }

  course.isPublished = !course.isPublished;
  await course.save();

  res.json({ message: `Course ${course.isPublished ? 'published' : 'unpublished'}`, course });
});

// ==========================================
// GET MY COURSES — Teacher's own courses
// GET /api/courses/my
// ==========================================
export const getMyCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ instructor: req.user._id })
    .sort({ createdAt: -1 });

  res.json(courses);
});
