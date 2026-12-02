import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import { OnlineClassSession } from '../../types';
import { Badge } from '../../components/common/Badge';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import {
  formatJoinTime,
  formatMinutesOffset,
  formatTimeShort,
  getSafeExternalUrl,
} from '../../utils/urlUtils';
import {
  Video,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  Radio,
} from 'lucide-react';

export const StudentOnlineClassesPage: React.FC = () => {
  const [sessions, setSessions] = useState<OnlineClassSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; sessions: OnlineClassSession[] }>('/online-classes');
      if (res.success) setSessions(res.sessions);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Unable to load online classes' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useRealtimeEvent(
    [
      'online_session:created',
      'online_session:updated',
      'online_session:participant_marked',
      'attendance:updated',
    ],
    () => {
      fetchSessions();
    }
  );

  const handleRecordJoin = async (sessionId: string) => {
    setJoiningId(sessionId);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        `/online-classes/${sessionId}/join`,
        {}
      );
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        await fetchSessions();
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Online Classes & Live Roll Call</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Join scheduled Google Meet, Zoom, or external lectures · Your exact arrival timestamp is sent to your lecturer in real time
        </p>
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

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          Loading your online class schedule...
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Video className="h-8 w-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No Online Class Sessions Yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            When your course lecturers schedule or start a live Google Meet or Zoom lecture, it will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sessions.map((s) => {
            const safeUrl = getSafeExternalUrl(s.meeting_url);
            const myPart = s.my_participation;
            const canJoin = s.status !== 'Ended' && Boolean(safeUrl);
            return (
              <div
                key={s.session_id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-900">
                      {s.course_code} · {s.platform}
                    </span>
                    <div className="flex items-center gap-2">
                      {s.status === 'Live' && (
                        <Radio className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
                      )}
                      <Badge status={s.status} size="sm" />
                    </div>
                  </div>

                  <h2 className="text-base font-bold text-slate-900">{s.title}</h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {s.course_title} · Lecturer: {s.lecturer_name}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {s.attendance_date} ({s.session_period}) · Start {formatTimeShort(s.scheduled_start_time)} ·{' '}
                    {s.grace_minutes}m punctuality window
                  </p>
                </div>

                {/* Arrival & Lecturer Status */}
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Recorded Arrival Time</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {myPart?.joined_at ? formatJoinTime(myPart.joined_at) : 'Not checked in'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Punctuality Check</span>
                    <span
                      className={`font-semibold ${
                        !myPart?.joined_at
                          ? 'text-slate-400'
                          : myPart.is_late_by_join_time
                          ? 'text-amber-700'
                          : 'text-emerald-800'
                      }`}
                    >
                      {formatMinutesOffset(myPart?.minutes_offset, s.grace_minutes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Attendance Status</span>
                    {myPart?.marked_status ? (
                      <Badge status={myPart.marked_status} size="sm" />
                    ) : (
                      <span className="text-slate-500">Awaiting lecturer mark</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {canJoin && safeUrl ? (
                    <>
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleRecordJoin(s.session_id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-950 transition-colors"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Join &amp; Record Arrival
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        disabled={joiningId === s.session_id}
                        onClick={() => handleRecordJoin(s.session_id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {myPart?.joined_at ? 'Update Check-In' : 'Check In Only'}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Session has ended — arrival log finalized.
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
