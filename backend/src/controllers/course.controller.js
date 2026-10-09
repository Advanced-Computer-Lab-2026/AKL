/**
 * @file course.controller.js
 * @description HTTP handlers for the course catalogue (Req 19-22).
 */

const courses = require("../services/course.service");

const createCourse = async (req, res) => {
  res
    .status(201)
    .json({ success: true, data: await courses.createCourse(req.user, req.body) });
};

const listCourses = async (req, res) => {
  const { data, meta } = await courses.listCourses(req.query);
  res.json({ success: true, data, meta });
};

const getCourse = async (req, res) => {
  res.json({ success: true, data: await courses.getCourse(req.params.courseId) });
};

const updateCourse = async (req, res) => {
  res.json({
    success: true,
    data: await courses.updateCourse(req.user, req.params.courseId, req.body),
  });
};

const deleteCourse = async (req, res) => {
  res.json({
    success: true,
    data: await courses.deleteCourse(req.user, req.params.courseId),
  });
};

module.exports = { createCourse, listCourses, getCourse, updateCourse, deleteCourse };
