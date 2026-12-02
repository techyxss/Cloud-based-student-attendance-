import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import {
  AttendanceStatus,
  Course,
  OnlineClassSession,
  OnlinePlatform,
  SessionPeriod,
} from '../../types';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import {
  connectGoogleMeet,
  disconnectGoogleMeet,
  getMeetAccessToken,
  invalidateMeetToken,
  MeetAuthState,
  subscribeMeetAuth,
} from '../../services/googleMeetAuth';
import {
  formatJoinTime,
  formatMinutesOffset,
  formatTimeShort,
  getSafeExternalUrl,
} from '../../utils/urlUtils';
import {
  Video,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
  Copy,
  Check,
  Wand2,
  Send,
  Play,
  Square,
  Users,
  Link2,
} from 'lucide-react';

function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

function getDefaultDateTimeLocal() {
  const now = new Date();
  now.setSeconds(0, 0);
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export const LiveOnlineClassPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<OnlineClassSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Google Meet Auth State
  const [meetAuth, setMeetAuth] = useState<MeetAuthState>({
    isConnected: false,
    email: null,
    displayName: null,
    hasToken: false,
  });
  const [connectingMeet, setConnectingMeet] = useState(false);

  // Create Online Class Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<OnlinePlatform>('Google Meet');
  const [meetMode, setMeetMode] = useState<'api' | 'manual'>('api');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(getTodayDateString());
  const [sessionPeriod, setSessionPeriod] = useState<SessionPeriod>('Morning');
  const [scheduledStart, setScheduledStart] = useState(getDefaultDateTimeLocal());
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [submitting, setSubmitting] = useState(false);

  // Google API Confirmation Modals
  const [confirmMeetAction, setConfirmMeetAction] = useState<
    | { type: 'create_space' }
    | { type: 'sync_meet'; session: OnlineClassSession }
    | null
  >(null);

  // Feedback & action states
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [syncingMeet, setSyncingMeet] = useState(false);
  const [unmatchedAttendees, setUnmatchedAttendees] = useState<
    Array<{ displayName: string; earliestStartTime?: string }>
  >([]);
  const [committing, setCommitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeMeetAuth(setMeetAuth);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [crsRes, sessRes] = await Promise.all([
        api.get<{ success: boolean; courses: Course[] }>('/courses'),
        api.get<{ success: boolean; sessions: OnlineClassSession[] }>('/online-classes'),
      ]);
      if (crsRes.success) {
        setCourses(crsRes.courses);
        if (crsRes.courses.length > 0 && !courseId) {
          setCourseId(crsRes.courses[0].course_id);
        }
      }
      if (sessRes.success) {
        setSessions(sessRes.sessions);
        setSelectedSessionId((prev) => {
          if (prev && sessRes.sessions.some((s) => s.session_id === prev)) return prev;
          const liveFirst = sessRes.sessions.find((s) => s.status === 'Live') || sessRes.sessions[0];
          return liveFirst ? liveFirst.session_id : '';
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load online class sessions' });
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Real-time WebSocket updates when students join or marks update
  useRealtimeEvent(
    [
      'online_session:created',
      'online_session:updated',
      'online_session:participant_joined',
      'online_session:participant_marked',
    ],
    (payload) => {
      if (payload?.session) {
        const incoming: OnlineClassSession = payload.session;
        setSessions((prev) => {
          const exists = prev.some((s) => s.session_id === incoming.session_id);
          if (exists) {
            return prev.map((s) => (s.session_id === incoming.session_id ? incoming : s));
          }
          return [incoming, ...prev];
        });

        if (payload.participant) {
          setFeedback({
            type: 'success',
            message: `${payload.participant.full_name} joined ${incoming.course_code} at ${formatJoinTime(
              payload.participant.joined_at
            )} (${formatMinutesOffset(payload.participant.minutes_offset, incoming.grace_minutes)})`,
          });
        }
      }
    }
  );

  const selectedSession = sessions.find((s) => s.session_id === selectedSessionId) || null;

  const handleConnectGoogleMeet = async () => {
    setConnectingMeet(true);
    setFeedback(null);
    try {
      const state = await connectGoogleMeet();
      setFeedback({
        type: 'success',
        message: `Connected Google Meet (${state.email || 'Workspace account'}). You can now create live Meet spaces and sync attendee timestamps.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Google Meet sign-in was cancelled or blocked.',
      });
    } finally {
      setConnectingMeet(false);
    }
  };

  const handleDisconnectGoogleMeet = async () => {
    await disconnectGoogleMeet();
    setFeedback({ type: 'success', message: 'Disconnected Google Meet account from this session.' });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !title.trim()) return;

    if (platform === 'Google Meet' && meetMode === 'api') {
      if (!getMeetAccessToken()) {
        setFeedback({
          type: 'error',
          message: 'Please sign in with Google first to create a room via the Google Meet API, or switch to "Attach Existing URL".',
        });
        return;
      }
      setConfirmMeetAction({ type: 'create_space' });
      return;
    }

    submitManualSession();
  };

  const executeCreateMeetSpace = async () => {
    const token = getMeetAccessToken();
    if (!token) {
      setConfirmMeetAction(null);
      invalidateMeetToken();
      setFeedback({ type: 'error', message: 'Google Meet authorization expired. Please sign in with Google again.' });
      return;
    }

    setSubmitting(true);
    setConfirmMeetAction(null);
    setFeedback(null);
    try {
      // 1. Call Google Meet API v2 directly from the browser using standard Bearer header
      let spaceData: { name?: string; meetingUri?: string; meetingCode?: string } | null = null;
      let directErrorMessage: string | null = null;

      try {
        const meetRes = await fetch('https://meet.googleapis.com/v2/spaces', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        });
        const parsed: any = await meetRes.json().catch(() => ({}));
        if (meetRes.ok && parsed?.meetingUri) {
          spaceData = parsed;
        } else {
          if (meetRes.status === 401) {
            invalidateMeetToken();
          }
          directErrorMessage = parsed?.error?.message || `Google Meet API returned status ${meetRes.status}`;
        }
      } catch {
        // Network/CORS fallback handled via backend JSON body
      }

      if (spaceData?.meetingUri) {
        // Save the created Google Meet space as an active online class session
        const saved = await api.post<{ success: boolean; message: string; session: OnlineClassSession }>(
          '/online-classes',
          {
            course_id: courseId,
            title: title.trim(),
            platform: 'Google Meet',
            meeting_url: spaceData.meetingUri,
            meet_space_name: spaceData.name,
            meet_code: spaceData.meetingCode,
            attendance_date: attendanceDate,
            session_period: sessionPeriod,
            scheduled_start_time: new Date(scheduledStart).toISOString(),
            grace_minutes: Number(graceMinutes),
            status: 'Live',
          }
        );

        if (saved.session) {
          setSessions((prev) => [saved.session, ...prev.filter((s) => s.session_id !== saved.session.session_id)]);
          setSelectedSessionId(saved.session.session_id);
        }
        setShowCreateModal(false);
        setTitle('');
        setMeetingUrl('');
        setFeedback({
          type: 'success',
          message: `Google Meet room (${spaceData.meetingCode || 'Live'}) created and shared with students in real time.`,
        });
        return;
      }

      if (directErrorMessage) {
        throw new Error(directErrorMessage);
      }

      // 2. Backend fallback passing google_access_token inside JSON body (never stripped by proxies)
      const data = await api.post<{ success: boolean; message: string; session?: OnlineClassSession }>(
        '/online-classes/meet/create-space',
        {
          google_access_token: token,
          course_id: courseId,
          title: title.trim(),
          attendance_date: attendanceDate,
          session_period: sessionPeriod,
          scheduled_start_time: new Date(scheduledStart).toISOString(),
          grace_minutes: Number(graceMinutes),
        }
      );

      if (data.session) {
        setSessions((prev) => [data.session!, ...prev.filter((s) => s.session_id !== data.session!.session_id)]);
        setSelectedSessionId(data.session.session_id);
      }
      setShowCreateModal(false);
      setTitle('');
      setMeetingUrl('');
      setFeedback({ type: 'success', message: data.message });
    } catch (err: any) {
      setShowCreateModal(false);
      setFeedback({ type: 'error', message: err.message || 'Unable to create Google Meet space.' });
    } finally {
      setSubmitting(false);
    }
  };

  const submitManualSession = async () => {
    if (!getSafeExternalUrl(meetingUrl)) {
      setFeedback({ type: 'error', message: 'Please enter a valid https:// or http:// meeting link.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<{ success: boolean; message: string; session: OnlineClassSession }>(
        '/online-classes',
        {
          course_id: courseId,
          title: title.trim(),
          platform,
          meeting_url: meetingUrl.trim(),
          attendance_date: attendanceDate,
          session_period: sessionPeriod,
          scheduled_start_time: new Date(scheduledStart).toISOString(),
          grace_minutes: Number(graceMinutes),
          status: 'Live',
        }
      );
      if (res.success && res.session) {
        setSessions((prev) => [res.session, ...prev.filter((s) => s.session_id !== res.session.session_id)]);
        setSelectedSessionId(res.session.session_id);
        setShowCreateModal(false);
        setTitle('');
        setMeetingUrl('');
        setFeedback({ type: 'success', message: res.message });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const executeSyncGoogleMeet = async (session: OnlineClassSession) => {
    const token = getMeetAccessToken();
    setConfirmMeetAction(null);
    if (!token) {
      invalidateMeetToken();
      setFeedback({ type: 'error', message: 'Please sign in with Google first before syncing participants.' });
      return;
    }

    setSyncingMeet(true);
    setUnmatchedAttendees([]);
    try {
      // Pass google_access_token inside JSON body so intermediate proxies never strip headers
      const data = await api.post<{
        success: boolean;
        message: string;
        session?: OnlineClassSession;
        unmatched_participants?: Array<{ displayName: string; earliestStartTime?: string }>;
      }>(`/online-classes/${session.session_id}/sync-meet`, {
        google_access_token: token,
      });

      if (data.session) {
        setSessions((prev) => prev.map((s) => (s.session_id === data.session!.session_id ? data.session! : s)));
      }
      if (Array.isArray(data.unmatched_participants) && data.unmatched_participants.length > 0) {
        setUnmatchedAttendees(data.unmatched_participants);
      }
      setFeedback({ type: 'success', message: data.message });
    } catch (err: any) {
      if (err?.status === 401) {
        invalidateMeetToken();
      }
      setFeedback({ type: 'error', message: err.message || 'Meet participant sync failed' });
    } finally {
      setSyncingMeet(false);
    }
  };

  const handleMarkParticipant = async (studentId: string, status: AttendanceStatus) => {
    if (!selectedSession) return;
    try {
      const res = await api.patch<{ success: boolean; session: OnlineClassSession }>(
        `/online-classes/${selectedSession.session_id}/mark`,
        { student_id: studentId, status }
      );
      if (res.success && res.session) {
        setSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleAutoMarkByJoinTime = async () => {
    if (!selectedSession) return;
    const records = selectedSession.participants.map((p) => {
      let status: AttendanceStatus = 'Absent';
      if (p.joined_at) {
        status = p.is_late_by_join_time ? 'Late' : 'Present';
      }
      return { student_id: p.student_id, status };
    });

    try {
      const res = await api.patch<{ success: boolean; session: OnlineClassSession }>(
        `/online-classes/${selectedSession.session_id}/mark`,
        { records }
      );
      if (res.success && res.session) {
        setSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
        setFeedback({
          type: 'success',
          message: `Auto-marked ${records.length} student(s) using the ${selectedSession.grace_minutes}-minute punctuality window.`,
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleStatusChange = async (status: 'Scheduled' | 'Live' | 'Ended') => {
    if (!selectedSession) return;
    try {
      const res = await api.patch<{ success: boolean; message: string; session: OnlineClassSession }>(
        `/online-classes/${selectedSession.session_id}/status`,
        { status }
      );
      if (res.success && res.session) {
        setSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
        setFeedback({ type: 'success', message: res.message });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleCommitAttendance = async () => {
    if (!selectedSession) return;
    setCommitting(true);
    try {
      const res = await api.post<{ success: boolean; message: string; session: OnlineClassSession }>(
        `/online-classes/${selectedSession.session_id}/commit`,
        {}
      );
      if (res.success && res.session) {
        setSessions((prev) => prev.map((s) => (s.session_id === res.session.session_id ? res.session : s)));
        setFeedback({ type: 'success', message: res.message });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setCommitting(false);
    }
  };

  const copyUrl = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const joinedCount = selectedSession ? selectedSession.participants.filter((p) => p.joined_at).length : 0;
  const punctualCount = selectedSession
    ? selectedSession.participants.filter((p) => p.joined_at && !p.is_late_by_join_time).length
    : 0;
  const lateJoinCount = selectedSession
    ? selectedSession.participants.filter((p) => p.joined_at && p.is_late_by_join_time).length
    : 0;
  const safeSelectedUrl = getSafeExternalUrl(selectedSession?.meeting_url);

  return (
    <div className="space-y-6">
      {/* Header & Google Meet Connect Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Live Online Classes & Attendance</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Host classes on Google Meet, Zoom, or external rooms · Monitor live student join times · Decide punctual vs. late marks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {meetAuth.isConnected ? (
            <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="font-semibold text-emerald-950 truncate max-w-[190px]">
                Google Meet: {meetAuth.email}
              </span>
              <button
                onClick={handleDisconnectGoogleMeet}
                className="text-[11px] font-semibold text-slate-600 hover:text-rose-700 underline ml-1"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnectGoogleMeet}
              disabled={connectingMeet}
              className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#747775] px-3.5 py-2 text-xs font-medium text-[#1F1F1F] hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.73-2.47 1.16-4.23 1.16-3.25 0-6.01-2.19-6.99-5.15H1.01v3.14C3.03 21.15 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.01 14c-.25-.73-.39-1.51-.39-2.32 0-.81.14-1.59.39-2.32V6.22H1.01C.37 7.5 0 8.95 0 10.5c0 1.55.37 3 1.01 4.28L5.01 14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.15 15.3 0 12 0 7.21 0 3.03 2.85 1.01 7.22l4 3.14c.98-2.96 3.74-5.61 6.99-5.61Z"
                />
              </svg>
              <span>{connectingMeet ? 'Authorizing...' : 'Sign in with Google for Meet'}</span>
            </button>
          )}

          <button
            onClick={() => {
              setScheduledStart(getDefaultDateTimeLocal());
              setShowCreateModal(true);
            }}
            disabled={courses.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-950 transition-colors disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Launch Online Class
          </button>
        </div>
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

      {courses.length === 0 && !loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          You have no assigned courses yet. Ask the Administrator to assign courses to your account before launching online classes.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Sessions List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Your Online Sessions ({sessions.length})
              </h2>
              <button
                onClick={fetchData}
                className="text-xs text-emerald-800 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-400">
                Loading sessions...
              </div>
            ) : sessions.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 text-center space-y-2">
                <Video className="h-7 w-7 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No Online Classes Scheduled</p>
                <p className="text-[11px] text-slate-500">
                  Launch a Google Meet, Zoom, or external lecture room to track live student arrival timestamps.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((s) => {
                  const active = s.session_id === selectedSessionId;
                  const sJoined = s.participants.filter((p) => p.joined_at).length;
                  return (
                    <button
                      key={s.session_id}
                      onClick={() => {
                        setSelectedSessionId(s.session_id);
                        setUnmatchedAttendees([]);
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        active
                          ? 'bg-emerald-950 text-white border-emerald-950'
                          : 'bg-white border-slate-200 hover:border-emerald-300 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            active ? 'text-emerald-300' : 'text-emerald-900'
                          }`}
                        >
                          {s.course_code} · {s.platform}
                        </span>
                        <Badge status={s.status} size="sm" />
                      </div>
                      <p className="text-sm font-semibold mt-1 line-clamp-1">{s.title}</p>
                      <p
                        className={`text-[11px] mt-1 tabular-nums ${
                          active ? 'text-emerald-200/80' : 'text-slate-500'
                        }`}
                      >
                        {s.attendance_date} · Start {formatTimeShort(s.scheduled_start_time)} · {sJoined}/
                        {s.participants.length} joined
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Live Session Inspector & Join Time Roster */}
          <div className="lg:col-span-8">
            {!selectedSession ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
                Select an online class session or launch a new class to monitor live student join times.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {/* Session Header */}
                <div className="p-5 border-b border-slate-100 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-emerald-900">
                          {selectedSession.course_code}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-600">{selectedSession.platform}</span>
                        <span className="text-slate-300">·</span>
                        <Badge status={selectedSession.status} size="sm" />
                        {selectedSession.attendance_committed && (
                          <span className="text-[11px] font-semibold text-emerald-800">
                            · Register Committed
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">{selectedSession.title}</h2>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Date: {selectedSession.attendance_date} ({selectedSession.session_period}) · Scheduled Start:{' '}
                        <strong className="text-slate-800">
                          {formatTimeShort(selectedSession.scheduled_start_time)}
                        </strong>{' '}
                        · Punctuality Grace:{' '}
                        <strong className="text-slate-800">{selectedSession.grace_minutes} min</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedSession.status !== 'Live' && (
                        <button
                          onClick={() => handleStatusChange('Live')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Set Live
                        </button>
                      )}
                      {selectedSession.status !== 'Ended' && (
                        <button
                          onClick={() => handleStatusChange('Ended')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold hover:bg-slate-200"
                        >
                          <Square className="h-3.5 w-3.5" />
                          End Class
                        </button>
                      )}
                      {safeSelectedUrl && (
                        <a
                          href={safeSelectedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-950"
                        >
                          Open Room
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Meeting URL Copy Bar & Meet Sync */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-[11px] text-slate-700 truncate">
                        {selectedSession.meeting_url}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyUrl(selectedSession.meeting_url, selectedSession.session_id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {copiedId === selectedSession.session_id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-700" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Link
                          </>
                        )}
                      </button>

                      {selectedSession.platform === 'Google Meet' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!getMeetAccessToken()) {
                              setFeedback({
                                type: 'error',
                                message: 'Sign in with Google above first to sync conference participants from Google Meet.',
                              });
                              return;
                            }
                            setConfirmMeetAction({ type: 'sync_meet', session: selectedSession });
                          }}
                          disabled={syncingMeet}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${syncingMeet ? 'animate-spin' : ''}`} />
                          {syncingMeet ? 'Syncing Meet...' : 'Sync Meet Participants'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Counters */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
                      <span className="text-[11px] text-slate-500">Enrolled</span>
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {selectedSession.participants.length}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                      <span className="text-[11px] text-emerald-900">Joined Live</span>
                      <p className="text-base font-bold text-emerald-950 tabular-nums">{joinedCount}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-emerald-50/40 border border-emerald-200/60">
                      <span className="text-[11px] text-emerald-800">Punctual (≤{selectedSession.grace_minutes}m)</span>
                      <p className="text-base font-bold text-emerald-900 tabular-nums">{punctualCount}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80">
                      <span className="text-[11px] text-amber-900">Late Arrivals</span>
                      <p className="text-base font-bold text-amber-950 tabular-nums">{lateJoinCount}</p>
                    </div>
                  </div>

                  {/* Unmatched Meet Participants Info if any */}
                  {unmatchedAttendees.length > 0 && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                      <p className="font-semibold">
                        External Meet attendees not auto-matched to matric records ({unmatchedAttendees.length}):
                      </p>
                      <p className="text-[11px] text-amber-800">
                        {unmatchedAttendees
                          .map((u) => `${u.displayName} (${formatJoinTime(u.earliestStartTime)})`)
                          .join(' · ')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Bar for Roster */}
                <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Users className="h-4 w-4 text-slate-400" />
                    <span>
                      Review each student&apos;s exact join time below to decide <strong>Present</strong>,{' '}
                      <strong>Late</strong>, or <strong>Absent</strong>.
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoMarkByJoinTime}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Wand2 className="h-3.5 w-3.5 text-emerald-800" />
                      Auto-Mark by Join Time
                    </button>
                    <button
                      type="button"
                      onClick={handleCommitAttendance}
                      disabled={committing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-950 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {committing ? 'Committing...' : 'Commit Official Attendance'}
                    </button>
                  </div>
                </div>

                {/* Student Join Time Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Join Time</th>
                        <th className="py-3 px-4">Punctuality</th>
                        <th className="py-3 px-4">Source</th>
                        <th className="py-3 px-4 text-right">Lecturer Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {selectedSession.participants.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400">
                            No students enrolled in this course yet.
                          </td>
                        </tr>
                      ) : (
                        selectedSession.participants.map((p) => {
                          const effectiveStatus = p.marked_status;
                          return (
                            <tr key={p.student_id} className="hover:bg-slate-50/80">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900">{p.full_name}</p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {p.matric_no || p.email}
                                </p>
                              </td>
                              <td className="py-3 px-4">
                                {p.joined_at ? (
                                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                                    <Clock className="h-3.5 w-3.5 text-emerald-700" />
                                    {formatJoinTime(p.joined_at)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Not joined yet</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {p.joined_at ? (
                                  <span
                                    className={`font-semibold ${
                                      p.is_late_by_join_time ? 'text-amber-700' : 'text-emerald-800'
                                    }`}
                                  >
                                    {formatMinutesOffset(p.minutes_offset, selectedSession.grace_minutes)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {p.detected_via || '—'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {(['Present', 'Late', 'Absent'] as AttendanceStatus[]).map((st) => {
                                    const active = effectiveStatus === st;
                                    const styles =
                                      st === 'Present'
                                        ? active
                                          ? 'bg-emerald-800 text-white border-emerald-800'
                                          : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                                        : st === 'Late'
                                        ? active
                                          ? 'bg-amber-500 text-white border-amber-500'
                                          : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'
                                        : active
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-rose-400';
                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        onClick={() => handleMarkParticipant(p.student_id, st)}
                                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${styles}`}
                                      >
                                        {st}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Launch Online Class Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Launch Online Class Session"
        subtitle="Students enrolled in the selected course receive the session immediately in real time."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assigned Course</label>
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
            >
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lecture Topic / Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Week 8 Live Lecture: Distributed Transactions"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as OnlinePlatform)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Google Meet">Google Meet</option>
                <option value="Zoom">Zoom</option>
                <option value="Other">Other Platform</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class Date</label>
              <input
                type="date"
                required
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Session Period</label>
              <select
                value={sessionPeriod}
                onChange={(e) => setSessionPeriod(e.target.value as SessionPeriod)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Scheduled Start Time</label>
              <input
                type="datetime-local"
                required
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Punctuality Grace Window (minutes)</label>
              <input
                type="number"
                min={0}
                max={60}
                required
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(Number(e.target.value))}
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {platform === 'Google Meet' && (
            <div className="space-y-2">
              <label className="block font-semibold text-slate-700">Google Meet Link Setup</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMeetMode('api')}
                  className={`p-2.5 rounded-lg border text-left font-medium ${
                    meetMode === 'api'
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Create New Google Meet Space (API)
                </button>
                <button
                  type="button"
                  onClick={() => setMeetMode('manual')}
                  className={`p-2.5 rounded-lg border text-left font-medium ${
                    meetMode === 'manual'
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Attach Existing Meet URL
                </button>
              </div>
              {meetMode === 'api' && !meetAuth.isConnected && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  <span>
                    Sign in with Google first to generate a live Google Meet space automatically.
                  </span>
                  <button
                    type="button"
                    onClick={handleConnectGoogleMeet}
                    disabled={connectingMeet}
                    className="shrink-0 inline-flex items-center justify-center rounded-md bg-white border border-amber-300 px-2.5 py-1 font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {connectingMeet ? 'Authorizing...' : 'Sign in with Google'}
                  </button>
                </div>
              )}
            </div>
          )}

          {(platform !== 'Google Meet' || meetMode === 'manual') && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {platform} Meeting Join URL
              </label>
              <input
                type="url"
                required
                placeholder={
                  platform === 'Google Meet'
                    ? 'https://meet.google.com/abc-defg-hij'
                    : platform === 'Zoom'
                    ? 'https://zoom.us/j/1234567890'
                    : 'https://teams.microsoft.com/l/meetup-join/...'
                }
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-semibold rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Online Session'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Google Meet API Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmMeetAction)}
        onClose={() => setConfirmMeetAction(null)}
        title={
          confirmMeetAction?.type === 'create_space'
            ? 'Confirm Creating Google Meet Space'
            : 'Confirm Google Meet Participant Sync'
        }
        subtitle="Authorization notice for Google Workspace Meet API"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs text-slate-700">
          {confirmMeetAction?.type === 'create_space' ? (
            <p>
              This will create a live <strong>Google Meet space</strong> using your connected Google account (
              <strong>{meetAuth.email}</strong>) and share the join link with all students enrolled in this course.
            </p>
          ) : (
            <p>
              This will query <strong>Google Meet API v2</strong> conference records for{' '}
              <strong>{confirmMeetAction?.session.course_code}</strong> to import participant join timestamps.
            </p>
          )}
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmMeetAction(null)}
              className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmMeetAction?.type === 'create_space') {
                  executeCreateMeetSpace();
                } else if (confirmMeetAction?.type === 'sync_meet') {
                  executeSyncGoogleMeet(confirmMeetAction.session);
                }
              }}
              className="px-4 py-1.5 bg-emerald-900 hover:bg-emerald-950 text-white font-semibold rounded-lg"
            >
              Confirm & Continue
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
