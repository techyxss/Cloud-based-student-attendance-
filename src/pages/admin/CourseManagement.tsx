import React, { useState, useEffect } from 'react';
import { api } from '../../api';
import { Course, User, SemesterType, Department } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  BookOpen,
  PlusCircle,
  Users,
  UserCheck,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  X,
  UserPlus,
} from 'lucide-react';

export const CourseManagement: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [lecturers, setLecturers] = useState<User[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showEnrolModal, setShowEnrolModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  // Enrolment view
  const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);
  const [loadingEnrolled, setLoadingEnrolled] = useState(false);
  const [studentToEnrol, setStudentToEnrol] = useState('');

  // Course Form
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [creditUnit, setCreditUnit] = useState(3);
  const [department, setDepartment] = useState('Computer Science');
  const [lecturerId, setLecturerId] = useState('');
  const [academicSession, setAcademicSession] = useState('2025/2026');
  const [semester, setSemester] = useState<SemesterType>('First');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [assigningCourseId, setAssigningCourseId] = useState<string | null>(null);

  // Quick Add Department Modal
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [quickDeptName, setQuickDeptName] = useState('');
  const [quickDeptCode, setQuickDeptCode] = useState('');
  const [quickDeptFaculty, setQuickDeptFaculty] = useState('School of Computing');
  const [submittingDept, setSubmittingDept] = useState(false);

  const handleQuickCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDeptName.trim() || !quickDeptCode.trim()) return;
    setSubmittingDept(true);
    try {
      const res = await api.post<{ success: boolean; message: string; department: Department }>('/system/departments', {
        name: quickDeptName.trim(),
        code: quickDeptCode.trim().toUpperCase(),
        faculty: quickDeptFaculty.trim() || 'School of Computing',
      });
      if (res.success && res.department) {
        setDepartments((prev) => [...prev, res.department]);
        setDepartment(res.department.name);
        setShowAddDeptModal(false);
        setQuickDeptName('');
        setQuickDeptCode('');
        setQuickDeptFaculty('School of Computing');
        setFeedback({ type: 'success', message: `Department "${res.department.name}" added and selected!` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create department' });
    } finally {
      setSubmittingDept(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [crsRes, lecRes, stdRes, deptRes] = await Promise.all([
        api.get<{ success: boolean; courses: Course[] }>('/courses'),
        api.get<{ success: boolean; lecturers: User[] }>('/users/lecturers'),
        api.get<{ success: boolean; students: User[] }>('/users/students'),
        api.get<{ success: boolean; departments: Department[] }>('/system/departments'),
      ]);
      if (crsRes.success) setCourses(crsRes.courses);
      if (lecRes.success) setLecturers(lecRes.lecturers);
      if (stdRes.success) setStudents(stdRes.students);
      if (deptRes.success && deptRes.departments.length > 0) {
        setDepartments(deptRes.departments);
        if (!department) setDepartment(deptRes.departments[0].name);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/courses', {
        course_code: courseCode,
        course_title: courseTitle,
        credit_unit: creditUnit,
        department,
        lecturer_id: lecturerId || undefined,
        academic_session: academicSession,
        semester,
      });
      setFeedback({ type: 'success', message: `Course ${courseCode} created successfully!` });
      setShowCreateModal(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleUpdateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      await api.put(`/courses/${selectedCourse.course_id}`, {
        course_code: courseCode,
        course_title: courseTitle,
        credit_unit: creditUnit,
        department,
        lecturer_id: lecturerId || undefined,
        academic_session: academicSession,
        semester,
      });
      setFeedback({ type: 'success', message: `Course ${courseCode} updated successfully!` });
      setShowEditModal(false);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleQuickAssignLecturer = async (course: Course, newLecturerId: string) => {
    setAssigningCourseId(course.course_id);
    try {
      await api.put(`/courses/${course.course_id}`, {
        lecturer_id: newLecturerId || '',
      });
      const assignedLec = lecturers.find((l) => l.user_id === newLecturerId);
      setFeedback({
        type: 'success',
        message: assignedLec
          ? `${course.course_code} assigned to ${assignedLec.full_name}.`
          : `${course.course_code} lecturer assignment cleared.`,
      });
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setAssigningCourseId(null);
    }
  };

  const confirmDeleteCourse = async () => {
    if (!courseToDelete) return;
    try {
      await api.delete(`/courses/${courseToDelete.course_id}`);
      setFeedback({ type: 'success', message: `Course ${courseToDelete.course_code} deleted.` });
      setCourseToDelete(null);
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const openEnrolmentManager = async (course: Course) => {
    setSelectedCourse(course);
    setLoadingEnrolled(true);
    setShowEnrolModal(true);
    setStudentToEnrol('');
    try {
      const [res, stdRes] = await Promise.all([
        api.get<{ success: boolean; students: any[] }>(`/courses/${course.course_id}/students`),
        api.get<{ success: boolean; students: User[] }>('/users/students'),
      ]);
      if (res.success) setEnrolledStudents(res.students);
      if (stdRes.success) setStudents(stdRes.students);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoadingEnrolled(false);
    }
  };

  const handleEnrolStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !studentToEnrol) return;
    try {
      await api.post(`/courses/${selectedCourse.course_id}/enrol`, {
        student_id: studentToEnrol,
        session: selectedCourse.academic_session,
        semester: selectedCourse.semester,
      });
      setFeedback({ type: 'success', message: 'Student successfully enrolled in course.' });
      // refresh enrolled list
      const res = await api.get<{ success: boolean; students: any[] }>(`/courses/${selectedCourse.course_id}/students`);
      if (res.success) setEnrolledStudents(res.students);
      setStudentToEnrol('');
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleRemoveEnrolment = async (enrolmentId: string) => {
    if (!selectedCourse) return;
    try {
      await api.delete(`/courses/${selectedCourse.course_id}/enrol/${enrolmentId}`);
      setEnrolledStudents(enrolledStudents.filter((s) => s.enrolment_id !== enrolmentId));
      setFeedback({ type: 'success', message: 'Enrolment removed.' });
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const openEditModal = (c: Course) => {
    setSelectedCourse(c);
    setCourseCode(c.course_code);
    setCourseTitle(c.course_title);
    setCreditUnit(c.credit_unit);
    setDepartment(c.department);
    setLecturerId(c.lecturer_id || '');
    setAcademicSession(c.academic_session);
    setSemester(c.semester);
    setShowEditModal(true);
  };

  const resetForm = () => {
    setCourseCode('');
    setCourseTitle('');
    setCreditUnit(3);
    setDepartment('Computer Science');
    setLecturerId('');
    setAcademicSession('2025/2026');
    setSemester('First');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Course Catalog &amp; Lecturer Assignment</h1>
          <p className="text-xs text-slate-500">
            Admin-exclusive catalog creation, lecturer teaching assignments, and student course enrolments.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-950 transition-colors shadow-xs"
        >
          <PlusCircle className="h-4 w-4" />
          Create New Course
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-xs font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Course Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full py-12 text-center text-sm text-slate-400">
            Loading courses...
          </div>
        ) : courses.length === 0 ? (
          <div className="col-span-full py-12 text-center text-sm text-slate-400">
            No courses found. Create one above.
          </div>
        ) : (
          courses.map((course) => (
            <div
              key={course.course_id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                    {course.course_code}
                  </span>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {course.credit_unit} Units
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-bold text-slate-900 leading-snug">
                  {course.course_title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{course.department}</p>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Assigned Lecturer</label>
                    <select
                      value={course.lecturer_id || ''}
                      disabled={assigningCourseId === course.course_id}
                      onChange={(e) => handleQuickAssignLecturer(course, e.target.value)}
                      className="w-full text-xs p-1.5 border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-800"
                    >
                      <option value="">-- Unassigned --</option>
                      {lecturers.map((lec) => (
                        <option key={lec.user_id} value={lec.user_id}>
                          {lec.full_name} ({lec.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Session/Semester:</span>
                    <span className="text-slate-700">
                      {course.academic_session} ({course.semester})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Enrolled Students:</span>
                    <span className="font-semibold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-full text-[11px] border border-emerald-200">
                      {course.enrolled_count || 0} enrolled
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => openEnrolmentManager(course)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100/70 px-2.5 py-1.5 rounded-lg border border-emerald-200 transition-colors"
                >
                  <Users className="h-3.5 w-3.5" />
                  Manage Enrolments
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(course)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
                    title="Edit Course"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setCourseToDelete(course)}
                    className="p-1.5 text-rose-500 hover:text-rose-700 rounded hover:bg-rose-50"
                    title="Delete Course"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Course Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Add Academic Course"
        subtitle="Establish a new curriculum offering for attendance tracking"
      >
        <form onSubmit={handleCreateCourse} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Course Code</label>
              <input
                type="text"
                required
                placeholder="e.g. CSC 401"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1 font-mono uppercase"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Credit Units</label>
              <input
                type="number"
                min={1}
                max={6}
                required
                value={creditUnit}
                onChange={(e) => setCreditUnit(Number(e.target.value))}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Course Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Advanced Database Systems"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Department</label>
              <button
                type="button"
                onClick={() => setShowAddDeptModal(true)}
                className="text-[11px] font-bold text-emerald-900 hover:text-emerald-950 hover:underline"
              >
                + Add Department
              </button>
            </div>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Assigned Lecturer</label>
            <select
              value={lecturerId}
              onChange={(e) => setLecturerId(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            >
              <option value="">-- Leave Unassigned for now --</option>
              {lecturers.map((lec) => (
                <option key={lec.user_id} value={lec.user_id}>
                  {lec.full_name} ({lec.department})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Academic Session</label>
              <input
                type="text"
                required
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterType)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              >
                <option value="First">First Semester</option>
                <option value="Second">Second Semester</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-950 rounded-lg shadow-xs"
            >
              Create Course
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Course Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={`Edit Course: ${selectedCourse?.course_code}`}
        subtitle="Modify curriculum parameters and lecturer assignment"
      >
        <form onSubmit={handleUpdateCourse} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Course Code</label>
              <input
                type="text"
                required
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1 font-mono uppercase"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Credit Units</label>
              <input
                type="number"
                min={1}
                max={6}
                required
                value={creditUnit}
                onChange={(e) => setCreditUnit(Number(e.target.value))}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Course Title</label>
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Department</label>
              <button
                type="button"
                onClick={() => setShowAddDeptModal(true)}
                className="text-[11px] font-bold text-emerald-900 hover:text-emerald-950 hover:underline"
              >
                + Add Department
              </button>
            </div>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Assigned Lecturer</label>
            <select
              value={lecturerId}
              onChange={(e) => setLecturerId(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            >
              <option value="">-- Unassigned --</option>
              {lecturers.map((lec) => (
                <option key={lec.user_id} value={lec.user_id}>
                  {lec.full_name} ({lec.department})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Academic Session</label>
              <input
                type="text"
                required
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterType)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              >
                <option value="First">First Semester</option>
                <option value="Second">Second Semester</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-950 rounded-lg shadow-xs"
            >
              Save Course
            </button>
          </div>
        </form>
      </Modal>

      {/* Enrolment Manager Modal */}
      <Modal
        isOpen={showEnrolModal}
        onClose={() => setShowEnrolModal(false)}
        title={`Student Enrolments: ${selectedCourse?.course_code}`}
        subtitle={`${selectedCourse?.course_title} • Session ${selectedCourse?.academic_session}`}
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {/* Enrol new student form */}
          <form onSubmit={handleEnrolStudent} className="flex gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <select
              value={studentToEnrol}
              onChange={(e) => setStudentToEnrol(e.target.value)}
              className="flex-1 text-xs p-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Select a registered student to enrol --</option>
              {students
                .filter((st) => !enrolledStudents.some((e) => e.user_id === st.user_id))
                .map((st) => (
                  <option key={st.user_id} value={st.user_id}>
                    {st.full_name} ({st.matric_no || st.username}) - {st.department}
                  </option>
                ))}
            </select>
            <button
              type="submit"
              disabled={!studentToEnrol}
              className="px-3 py-2 bg-emerald-900 text-white rounded-lg text-xs font-semibold hover:bg-emerald-950 disabled:opacity-50 flex items-center gap-1 shadow-xs"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Enrol Student
            </button>
          </form>

          {/* Enrolled students list */}
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 sticky top-0 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Matric No</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingEnrolled ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      Loading enrolments...
                    </td>
                  </tr>
                ) : enrolledStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      No students currently enrolled in this course.
                    </td>
                  </tr>
                ) : (
                  enrolledStudents.map((st, idx) => (
                    <tr key={st.enrolment_id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-medium text-slate-700">
                        {st.matric_no || '—'}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{st.full_name}</td>
                      <td className="py-2 px-3 text-slate-500">{st.department}</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          onClick={() => handleRemoveEnrolment(st.enrolment_id)}
                          className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                          title="Remove student from course"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Quick Add Department Modal */}
      <Modal
        isOpen={showAddDeptModal}
        onClose={() => setShowAddDeptModal(false)}
        title="Add New Academic Department"
        subtitle="Quickly register a new department to assign courses"
      >
        <form onSubmit={handleQuickCreateDept} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Cyber Security, Software Engineering"
              value={quickDeptName}
              onChange={(e) => setQuickDeptName(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-emerald-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Code / Acronym <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={8}
              placeholder="e.g. CYS, SEN, MECH"
              value={quickDeptCode}
              onChange={(e) => setQuickDeptCode(e.target.value.toUpperCase())}
              className="w-full p-2.5 font-mono uppercase border border-slate-300 rounded-lg focus:outline-emerald-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Faculty / School
            </label>
            <select
              value={quickDeptFaculty}
              onChange={(e) => setQuickDeptFaculty(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:outline-emerald-800"
            >
              <option value="School of Computing">School of Computing</option>
              <option value="School of Engineering and Engineering Technology">School of Engineering and Engineering Technology</option>
              <option value="School of Sciences">School of Sciences</option>
              <option value="School of Environmental Technology">School of Environmental Technology</option>
              <option value="School of Agriculture and Agricultural Technology">School of Agriculture and Agricultural Technology</option>
              <option value="School of Health and Health Technology">School of Health and Health Technology</option>
              <option value="School of Management Sciences">School of Management Sciences</option>
            </select>
          </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddDeptModal(false)}
                className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingDept}
                className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-bold rounded-lg shadow-xs transition-colors"
              >
                {submittingDept ? 'Creating...' : 'Create & Select'}
              </button>
            </div>
          </form>
        </Modal>

      {/* Delete Course Confirmation Modal */}
      <Modal
        isOpen={Boolean(courseToDelete)}
        onClose={() => setCourseToDelete(null)}
        title={`Delete ${courseToDelete?.course_code}?`}
        subtitle={courseToDelete?.course_title}
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs text-slate-700">
          <p>
            Deleting <strong>{courseToDelete?.course_code}</strong> will remove associated enrolments and attendance records for this course.
          </p>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCourseToDelete(null)}
              className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteCourse}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
