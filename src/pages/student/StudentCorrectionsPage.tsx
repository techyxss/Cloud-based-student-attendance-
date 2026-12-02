import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import { AttendanceCorrectionRequest, AttendanceStatus, Course } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import { MessageSquarePlus, CheckCircle2, AlertCircle } from 'lucide-react';

export const StudentCorrectionsPage: React.FC = () => {
  const [requests, setRequests] = useState<AttendanceCorrectionRequest[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New Correction Request Modal
  const [showModal, setShowModal] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [currentStatus, setCurrentStatus] = useState<AttendanceStatus>('Absent');
  const [requestedStatus, setRequestedStatus] = useState<AttendanceStatus>('Present');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [reqRes, crsRes] = await Promise.all([
        api.get<{ success: boolean; requests: AttendanceCorrectionRequest[] }>(
          '/attendance/correction-requests'
        ),
        api.get<{ success: boolean; courses: Course[] }>('/courses'),
      ]);
      if (reqRes.success) setRequests(reqRes.requests);
      if (crsRes.success) {
        setCourses(crsRes.courses);
        setCourseId((prev) => prev || crsRes.courses[0]?.course_id || '');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useRealtimeEvent(['correction:reviewed', 'attendance:updated'], (payload, msg) => {
    if (msg.event === 'correction:reviewed' && payload?.request) {
      const updatedReq: AttendanceCorrectionRequest = payload.request;
      setFeedback({
        type: 'success',
        message: `Lecturer ${updatedReq.status.toLowerCase()} your correction appeal for ${updatedReq.course_code} (${updatedReq.attendance_date}).`,
      });
    }
    fetchData();
  });

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !reason.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/attendance/correction-request', {
        course_id: courseId,
        attendance_date: attendanceDate,
        current_status: currentStatus,
        requested_status: requestedStatus,
        reason: reason.trim(),
      });
      setFeedback({
        type: 'success',
        message: 'Correction appeal submitted. Your course lecturer has been notified in real time.',
      });
      setShowModal(false);
      setReason('');
      fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">My Correction Appeals</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Submit attendance disputes and view real-time lecturer responses and attendance updates
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          disabled={courses.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-semibold disabled:opacity-50"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Correction Request
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Class Date</th>
                <th className="py-3 px-4">Transition</th>
                <th className="py-3 px-4">Reason Given</th>
                <th className="py-3 px-4">Review Status</th>
                <th className="py-3 px-4">Lecturer Response &amp; Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading your requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    You have not submitted any attendance correction requests yet.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.request_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-emerald-900">{r.course_code}</span>
                      {r.course_title && (
                        <p className="text-[11px] text-slate-500">{r.course_title}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{r.attendance_date}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <Badge status={r.current_status} size="sm" />
                        <span className="text-slate-400">→</span>
                        <Badge status={r.requested_status} size="sm" />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">{r.reason}</td>
                    <td className="py-3 px-4">
                      <Badge status={r.status} />
                    </td>
                    <td className="py-3 px-4">
                      {r.status === 'Pending' ? (
                        <span className="text-slate-400 italic">Awaiting lecturer review</span>
                      ) : (
                        <div className="space-y-0.5">
                          <p className="text-slate-800 font-medium">
                            {r.admin_note || 'No additional remarks provided'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Reviewed by {r.reviewer_name || 'Lecturer'}
                          </p>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Submit Attendance Correction Appeal"
        subtitle="Your course lecturer receives this appeal immediately."
      >
        <form onSubmit={handleSubmitAppeal} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700">Registered Course</label>
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg mt-1 bg-white"
            >
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700">Class Date</label>
              <input
                type="date"
                required
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700">Current Mark</label>
              <select
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value as AttendanceStatus)}
                className="w-full p-2 border border-slate-300 rounded-lg mt-1 bg-white"
              >
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700">Requested Mark</label>
              <select
                value={requestedStatus}
                onChange={(e) => setRequestedStatus(e.target.value as AttendanceStatus)}
                className="w-full p-2 border border-slate-300 rounded-lg mt-1 bg-white font-semibold text-emerald-800"
              >
                <option value="Present">Present</option>
                <option value="Late">Late</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700">Reason / Explanation</label>
            <textarea
              required
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why your attendance record should be updated (e.g., joined Google Meet with personal email, roll call missed)..."
              className="w-full p-2.5 border border-slate-300 rounded-lg mt-1"
            />
          </div>

          <div className="pt-3 border-t flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-semibold rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Appeal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
