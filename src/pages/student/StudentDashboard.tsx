import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import { StatCard } from '../../components/common/StatCard';
import { Badge } from '../../components/common/Badge';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import { AttendanceCorrectionRequest, AttendanceStanding, OnlineClassSession } from '../../types';
import {
  formatJoinTime,
  formatMinutesOffset,
  formatTimeShort,
  getSafeExternalUrl,
} from '../../utils/urlUtils';
import {
  Percent,
  CheckCircle2,
  XCircle,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  BarChart2,
  Calendar,
  Video,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  ReferenceLine,
  Cell,
} from 'recharts';

interface StudentDashboardData {
  stats: {
    total_enrolled_courses: number;
    total_classes_recorded: number;
    present_count: number;
    late_count: number;
    absent_count: number;
    attended_count: number;
    overall_percentage: number;
    min_threshold: number;
    is_compliant_overall: boolean;
    compliant_courses_count?: number;
    warning_courses_count?: number;
    below_threshold_courses_count?: number;
    all_courses_compliant?: boolean;
  };
  courses: Array<{
    course_id: string;
    course_code: string;
    course_title: string;
    credit_unit: number;
    lecturer_name?: string;
    total_recorded: number;
    present: number;
    late: number;
    absent: number;
    percentage: number;
    standing: AttendanceStanding;
    classes_needed?: number;
    classes_can_miss?: number;
    min_threshold?: number;
    guidance_message?: string;
  }>;
  course_comparison?: Array<{
    name: string;
    percentage: number;
    threshold: number;
    status: string;
  }>;
  trends?: Array<{
    date: string;
    course_code: string;
    rate: number;
    threshold: number;
  }>;
  low_attendance_warnings: Array<{
    course_id: string;
    course_code: string;
    course_title: string;
    percentage: number;
    total_recorded: number;
  }>;
  recent_history: Array<{
    attendance_id: string;
    course_code: string;
    course_title: string;
    attendance_date: string;
    session_period: string;
    status: string;
  }>;
  corrections?: AttendanceCorrectionRequest[];
}

export const StudentDashboard: React.FC<{ setActiveTab: (tab: string) => void }> = ({
  setActiveTab,
}) => {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [onlineSessions, setOnlineSessions] = useState<OnlineClassSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<'trends' | 'comparison'>('trends');
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const [dashRes, onlineRes] = await Promise.all([
        api.get<{ success: boolean } & StudentDashboardData>('/dashboard/student'),
        api.get<{ success: boolean; sessions: OnlineClassSession[] }>('/online-classes'),
      ]);
      if (dashRes.success) setData(dashRes);
      if (onlineRes.success) setOnlineSessions(onlineRes.sessions);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useRealtimeEvent(
    [
      'attendance:updated',
      'correction:reviewed',
      'course:updated',
      'online_session:created',
      'online_session:updated',
      'online_session:participant_marked',
    ],
    (payload, msg) => {
      if (msg.event === 'correction:reviewed' && payload?.request) {
        setLiveNotice(
          `Lecturer ${payload.request.status.toLowerCase()} your correction request for ${payload.request.course_code} (${payload.request.attendance_date}).`
        );
      } else if (msg.event === 'online_session:created' && payload?.session) {
        setLiveNotice(`New live online class posted: ${payload.session.course_code} — ${payload.session.title}`);
      } else if (msg.event === 'attendance:updated') {
        setLiveNotice('Your attendance record was updated in real time.');
      }
      fetchDashboard();
    }
  );

  const handleJoinSession = async (sessionId: string) => {
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        `/online-classes/${sessionId}/join`,
        {}
      );
      if (res.success) {
        setLiveNotice(res.message);
        fetchDashboard();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        Loading student attendance portal...
      </div>
    );
  }

  const {
    stats,
    courses,
    low_attendance_warnings,
    recent_history,
    trends = [],
    course_comparison = [],
    corrections = [],
  } = data;

  const minReq = stats.min_threshold || 75;
  const compliantCount = stats.compliant_courses_count ?? courses.filter((c) => c.standing === 'Compliant').length;
  const warningCount = stats.warning_courses_count ?? courses.filter((c) => c.standing === 'Warning').length;
  const belowCount = stats.below_threshold_courses_count ?? courses.filter((c) => c.standing === 'Below Threshold').length;
  const isFullyCompliant = courses.length > 0 && belowCount === 0 && warningCount === 0;
  const activeOnline = onlineSessions.filter((s) => s.status !== 'Ended');

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Student Attendance Portal</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live online classes · Course attendance policy standing · Real-time lecturer responses
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isFullyCompliant ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-semibold tabular-nums">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Policy Standing: Compliant ({stats.overall_percentage}%)
            </div>
          ) : stats.is_compliant_overall ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-xs font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Policy Standing: {warningCount} Course(s) Warning
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-950 text-xs font-semibold tabular-nums">
              <ShieldAlert className="h-4 w-4 text-rose-700" />
              Policy Standing: Below {minReq}%
            </div>
          )}

          <button
            onClick={() => setActiveTab('student-online-classes')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-semibold transition-colors"
          >
            <Video className="h-4 w-4" />
            <span>Online Classes ({activeOnline.length})</span>
          </button>
        </div>
      </div>

      {liveNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span className="font-medium">{liveNotice}</span>
          </div>
          <button onClick={() => setLiveNotice(null)} className="font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Live & Upcoming Online Classes */}
      {activeOnline.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Active &amp; Scheduled Online Lectures</h2>
              <p className="text-xs text-slate-500">
                Click &quot;Join &amp; Record Arrival&quot; to log your exact join time for your lecturer
              </p>
            </div>
            <button
              onClick={() => setActiveTab('student-online-classes')}
              className="text-xs font-semibold text-emerald-900 hover:underline flex items-center gap-1"
            >
              All Online Sessions <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeOnline.slice(0, 4).map((sess) => {
              const safeUrl = getSafeExternalUrl(sess.meeting_url);
              const myPart = sess.my_participation;
              return (
                <div
                  key={sess.session_id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-emerald-900">
                        {sess.course_code} · {sess.platform}
                      </span>
                      <Badge status={sess.status} size="sm" />
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1">{sess.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      Start {formatTimeShort(sess.scheduled_start_time)} · {sess.grace_minutes}m punctuality grace
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                    {myPart?.joined_at ? (
                      <span className="font-mono text-[11px] text-emerald-800 font-semibold tabular-nums">
                        Joined {formatJoinTime(myPart.joined_at)} ·{' '}
                        {formatMinutesOffset(myPart.minutes_offset, sess.grace_minutes)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">Not joined yet</span>
                    )}

                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleJoinSession(sess.session_id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-semibold shrink-0"
                      >
                        Join Class
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Attendance Policy Summary Hero */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Semester Attendance Policy Compliance</h2>
            <p className="text-xs text-slate-500">
              Institutional policy requires at least <strong className="text-emerald-950">{minReq}%</strong> verified attendance per registered course.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <Badge
              status={isFullyCompliant ? 'Compliant' : warningCount > 0 && belowCount === 0 ? 'Warning' : 'Below Threshold'}
            />
            <button
              onClick={() => setActiveTab('my-attendance')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline"
            >
              Attendance Logs <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
            <span className="text-[11px] font-medium text-slate-500">Registered Courses</span>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{courses.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
            <span className="text-[11px] font-semibold text-emerald-900">Compliant (≥{minReq}%)</span>
            <p className="text-lg font-bold text-emerald-950 mt-0.5">{compliantCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
            <span className="text-[11px] font-semibold text-amber-900">Warning ({minReq - 10}–{minReq - 1}%)</span>
            <p className="text-lg font-bold text-amber-950 mt-0.5">{warningCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center">
            <span className="text-[11px] font-semibold text-rose-900">Below Policy (&lt;{minReq - 10}%)</span>
            <p className="text-lg font-bold text-rose-950 mt-0.5">{belowCount}</p>
          </div>
        </div>
      </div>

      {/* Onboarding Alert */}
      {courses.length === 0 && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-emerald-800 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm">Course Registration Required</h4>
              <p className="mt-0.5 text-emerald-800">
                Register for Admin-published courses this semester to join live online classes and appear on roll calls.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('student-courses')}
            className="shrink-0 px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-semibold rounded-lg text-xs inline-flex items-center gap-1.5"
          >
            Register Courses <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Low Attendance Advisory */}
      {low_attendance_warnings.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-bold">Low Attendance Advisory</h4>
            <p className="mt-0.5 text-amber-800">
              Your attendance is currently below the {minReq}% policy benchmark in:{' '}
              {low_attendance_warnings
                .map((c) => `${c.course_code} (${c.percentage}%)`)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Attendance"
          value={`${stats.overall_percentage}%`}
          subtitle={`Policy benchmark: ${minReq}%`}
          icon={Percent}
          color={stats.overall_percentage >= minReq ? 'emerald' : 'rose'}
          badge={{
            text: stats.overall_percentage >= minReq ? 'Compliant' : 'Below Policy',
            variant: stats.overall_percentage >= minReq ? 'positive' : 'negative',
          }}
        />
        <StatCard
          title="Classes Attended"
          value={stats.attended_count}
          subtitle={`${stats.present_count} on-time · ${stats.late_count} late`}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="Classes Missed"
          value={stats.absent_count}
          subtitle="Absent entries recorded"
          icon={XCircle}
          color="rose"
        />
        <StatCard
          title="Registered Courses"
          value={stats.total_enrolled_courses}
          subtitle="Active semester enrolments"
          icon={BookOpen}
          color="emerald"
        />
      </div>

      {/* Charts Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-900" />
              <h2 className="text-sm font-bold text-slate-900">Attendance Trajectory &amp; Course Rates</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cumulative attendance rate compared against the {minReq}% policy benchmark
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              onClick={() => setChartMode('trends')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                chartMode === 'trends' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Trajectory
            </button>
            <button
              onClick={() => setChartMode('comparison')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 ${
                chartMode === 'comparison' ? 'bg-emerald-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              Course Comparison
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          {chartMode === 'trends' ? (
            trends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No attendance session records available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="studentTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#047857" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#022c22',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '12px',
                      border: '1px solid #064e3b',
                    }}
                    formatter={(val: any) => [`${val}%`, 'Cumulative Rate']}
                  />
                  <ReferenceLine
                    y={minReq}
                    stroke="#059669"
                    strokeDasharray="4 4"
                    label={{ value: `${minReq}% Minimum`, fill: '#047857', fontSize: 10, position: 'top' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="rate"
                    stroke="#065f46"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#studentTrendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )
          ) : course_comparison.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No registered courses yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={course_comparison} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#022c22',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                    border: '1px solid #064e3b',
                  }}
                  formatter={(val: any) => [`${val}%`, 'Attendance Rate']}
                />
                <ReferenceLine
                  y={minReq}
                  stroke="#059669"
                  strokeDasharray="4 4"
                  label={{ value: `${minReq}% Policy`, fill: '#047857', fontSize: 10, position: 'top' }}
                />
                <Bar dataKey="percentage" radius={[4, 4, 0, 0]}>
                  {course_comparison.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={
                        entry.percentage >= minReq
                          ? '#065f46'
                          : entry.percentage >= minReq - 10
                          ? '#f59e0b'
                          : '#e11d48'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Course Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Course Attendance Standing</h2>
            <p className="text-xs text-slate-500">Breakdown by registered course</p>
          </div>
          <button
            onClick={() => setActiveTab('my-attendance')}
            className="text-xs font-semibold text-emerald-900 hover:underline flex items-center gap-1"
          >
            View Logs <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((course) => (
            <div
              key={course.course_id}
              className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-950">{course.course_code}</span>
                  <Badge status={course.standing} size="sm" />
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-1">
                  {course.course_title}
                </h3>
                <p className="text-[11px] text-slate-500">{course.lecturer_name || 'Unassigned'}</p>

                <div className="mt-3">
                  <div className="flex justify-between text-xs font-semibold mb-1 tabular-nums">
                    <span className="text-slate-600">Attendance</span>
                    <span className="text-slate-900">{course.percentage}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        course.standing === 'Compliant'
                          ? 'bg-emerald-700'
                          : course.standing === 'Warning'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, course.percentage)}%` }}
                    />
                  </div>
                </div>

                {course.guidance_message && (
                  <p className="mt-2.5 text-[11px] text-slate-600 leading-relaxed">
                    {course.guidance_message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 text-center text-[11px] pt-2.5 border-t border-slate-100 tabular-nums">
                <div>
                  <span className="text-slate-400">Recorded</span>
                  <p className="font-bold text-slate-800">{course.total_recorded}</p>
                </div>
                <div>
                  <span className="text-emerald-800">Attended</span>
                  <p className="font-bold text-emerald-950">{course.present + course.late}</p>
                </div>
                <div>
                  <span className="text-rose-600">Absent</span>
                  <p className="font-bold text-rose-700">{course.absent}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Grid: Recent History + Correction Responses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recent Attendance History</h2>
            <button
              onClick={() => setActiveTab('my-attendance')}
              className="text-xs font-semibold text-emerald-900 hover:underline"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-slate-100 tabular-nums">
            {recent_history.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No attendance entries yet.</p>
            ) : (
              recent_history.slice(0, 6).map((item) => (
                <div key={item.attendance_id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-bold text-emerald-900 mr-2">{item.course_code}</span>
                    <span className="font-medium text-slate-800">{item.course_title}</span>
                    <p className="text-[11px] text-slate-400">
                      {item.attendance_date} · {item.session_period}
                    </p>
                  </div>
                  <Badge status={item.status} size="sm" />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-900" />
              <h2 className="text-sm font-bold text-slate-900">Correction Requests &amp; Lecturer Responses</h2>
            </div>
            <button
              onClick={() => setActiveTab('student-corrections')}
              className="text-xs font-semibold text-emerald-900 hover:underline"
            >
              Manage →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {corrections.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No correction requests filed yet.
              </p>
            ) : (
              corrections.slice(0, 5).map((req) => (
                <div key={req.request_id} className="py-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">
                      {req.course_code} · {req.attendance_date}
                    </span>
                    <Badge status={req.status} size="sm" />
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Requested: {req.current_status} → <strong>{req.requested_status}</strong>
                  </p>
                  {req.admin_note && (
                    <p className="text-[11px] text-emerald-900 bg-emerald-50/70 px-2 py-1 rounded">
                      Lecturer Response ({req.reviewer_name || 'Lecturer'}): {req.admin_note}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
