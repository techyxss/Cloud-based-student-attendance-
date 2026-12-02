import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import { Course } from '../../types';
import { Modal } from '../../components/common/Modal';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import { BookOpen, Users, Video, ClipboardCheck, Lock } from 'lucide-react';

export const LecturerCoursesPage: React.FC<{ setActiveTab: (tab: string) => void }> = ({
  setActiveTab,
}) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);

  const fetchAssignedCourses = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; courses: Course[] }>('/courses');
      if (res.success) setCourses(res.courses);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssignedCourses();
  }, [fetchAssignedCourses]);

  useRealtimeEvent(['course:updated'], () => {
    fetchAssignedCourses();
  });

  const openRosterModal = async (course: Course) => {
    setSelectedCourse(course);
    setLoadingRoster(true);
    try {
      const res = await api.get<{ success: boolean; students: any[] }>(
        `/courses/${course.course_id}/students`
      );
      if (res.success) setRoster(res.students);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRoster(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">My Assigned Courses</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Courses allocated to your teaching load by Institutional Administration
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 text-slate-400" />
          <span>Course creation & assignments are Admin-managed</span>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-400">
          Loading assigned courses...
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Courses Assigned</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            You do not currently have any courses assigned for this semester. Contact the System Administrator to assign courses to your profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => (
            <div
              key={course.course_id}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-emerald-900">{course.course_code}</span>
                  <span className="text-slate-500 tabular-nums">{course.credit_unit} Units</span>
                </div>
                <h2 className="mt-2 text-sm font-bold text-slate-900">{course.course_title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {course.department} · {course.academic_session} ({course.semester})
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Enrolled Students</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {course.enrolled_count || 0} registered
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => openRosterModal(course)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  <Users className="h-3.5 w-3.5" />
                  Roster
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('online-classes')}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold hover:bg-emerald-100"
                >
                  <Video className="h-3.5 w-3.5" />
                  Meet
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('record-attendance')}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-900 text-white font-semibold hover:bg-emerald-950"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Roll Call
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={`Enrolled Roster: ${selectedCourse?.course_code}`}
        subtitle={`${selectedCourse?.course_title} · Admin-registered students`}
        maxWidth="2xl"
      >
        <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
              <tr>
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">Matric No</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Department</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {loadingRoster ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Loading roster...
                  </td>
                </tr>
              ) : roster.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    No students enrolled in this course yet.
                  </td>
                </tr>
              ) : (
                roster.map((st, idx) => (
                  <tr key={st.enrolment_id || st.user_id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                      {st.matric_no || '—'}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900">{st.full_name}</td>
                    <td className="py-2 px-3 text-slate-500">{st.department}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
};
