import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../api';
import { StatCard } from '../../components/common/StatCard';
import { useRealtimeEvent } from '../../context/RealtimeContext';
import {
  BookOpen,
  Users,
  ClipboardCheck,
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  BarChart2,
  Calendar,
  Video,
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

interface LecturerDashboardData {
  stats: {
    assigned_courses_count: number;
    total_enrolled_students: number;
    total_sessions_recorded: number;
    pending_corrections: number;
  };
  courses: Array<{
    course_id: string;
    course_code: string;
    course_title: string;
    enrolled_count: number;
    classes_recorded: number;
    total_records: number;
    attendance_rate: number;
  }>;
  course_comparison?: Array<{
    name: string;
    rate: number;
    enrolled: number;
    classes: number;
  }>;
  trends?: Array<{
    date: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number;
  }>;
  recent_sessions: Array<{
    course_code: string;
    date: string;
    period: string;
    count: number;
  }>;
}

export const LecturerDashboard: React.FC<{ setActiveTab: (tab: string) => void }> = ({
  setActiveTab,
}) => {
  const [data, setData] = useState<LecturerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<'timeline' | 'courses'>('timeline');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean } & LecturerDashboardData>('/dashboard/lecturer');
      if (res.success) setData(res);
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
    ['correction:created', 'correction:reviewed', 'attendance:updated', 'course:updated'],
    () => {
      fetchDashboard();
    }
  );

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        Loading lecturer dashboard...
      </div>
    );
  }

  const { stats, courses, recent_sessions, trends = [], course_comparison = [] } = data;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Lecturer Workspace</h1>
          <p className="text-xs text-slate-500">
            Assigned course attendance registers, live online classes, and policy compliance monitoring.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('online-classes')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/25 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100 transition-colors"
          >
            <Video className="h-4 w-4 text-emerald-800" />
            Host Online Class
          </button>
          <button
            onClick={() => setActiveTab('record-attendance')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-950 transition-colors"
          >
            <ClipboardCheck className="h-4 w-4" />
            Take Roll Call
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Assigned Courses"
          value={stats.assigned_courses_count}
          subtitle="Curriculum teaching load"
          icon={BookOpen}
          color="emerald"
        />
        <StatCard
          title="Total Enrolled"
          value={stats.total_enrolled_students}
          subtitle="Students across your classes"
          icon={Users}
          color="emerald"
        />
        <StatCard
          title="Recorded Class Sessions"
          value={stats.total_sessions_recorded}
          subtitle="Official lecture registers filed"
          icon={ClipboardCheck}
          color="emerald"
        />
        <StatCard
          title="Pending Corrections"
          value={stats.pending_corrections}
          subtitle="Student appeals awaiting review"
          icon={AlertTriangle}
          color={stats.pending_corrections > 0 ? 'amber' : 'slate'}
          badge={
            stats.pending_corrections > 0
              ? { text: 'Needs Review', variant: 'warning' }
              : undefined
          }
        />
      </div>

      {/* Attendance Trends Chart Component */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-900" />
              <h2 className="text-sm font-bold text-slate-900">Attendance Trends & Course Analytics</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualize roll call turnout over time and assess which course cohorts meet the mandatory 75% attendance policy benchmark.
            </p>
          </div>

          {/* Toggle buttons */}
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              onClick={() => setChartMode('timeline')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
                chartMode === 'timeline'
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Turnout Over Time</span>
            </button>
            <button
              onClick={() => setChartMode('courses')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
                chartMode === 'courses'
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              <span>Course Rate vs 75% Threshold</span>
            </button>
          </div>
        </div>

        {chartMode === 'timeline' ? (
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Lecture Date Turnout Percentage</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-800" />
                  Turnout Rate (%)
                </span>
                <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                  <span className="h-0.5 w-4 bg-emerald-600" />
                  75% Attendance Policy
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              {trends.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No attendance trends recorded yet. Take attendance to visualize patterns.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="lecturerTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#065f46" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#065f46" stopOpacity={0.0} />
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
                      formatter={(val: any, name?: any) => [`${val}%`, name === 'rate' ? 'Attendance Rate' : String(name || '')]}
                    />
                    <ReferenceLine
                      y={75}
                      stroke="#059669"
                      strokeDasharray="4 4"
                      label={{
                        value: '75% Policy Standard',
                        fill: '#047857',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="rate"
                      name="Attendance Rate"
                      stroke="#065f46"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#lecturerTrendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Class Attendance Rate by Assigned Course</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-900" />
                  Eligible (≥75%)
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                  At Risk (&lt;75%)
                </span>
                <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                  <span className="h-0.5 w-4 bg-emerald-600" />
                  75% Requirement
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              {course_comparison.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No course attendance comparisons available yet.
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
                      y={75}
                      stroke="#059669"
                      strokeDasharray="4 4"
                      label={{
                        value: '75% Policy Benchmark',
                        fill: '#047857',
                        fontSize: 10,
                        position: 'top',
                      }}
                    />
                    <Bar dataKey="rate" name="Attendance Rate" radius={[4, 4, 0, 0]}>
                      {course_comparison.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={entry.rate >= 75 ? '#065f46' : '#f59e0b'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Courses Overview & Quick Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Assigned Courses & Attendance Rates</h2>
            <button
              onClick={() => setActiveTab('course-reports')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 flex items-center gap-1"
            >
              Detailed Reports <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {courses.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              No courses have been assigned to you yet. Once your Institutional Administrator assigns courses to your profile, they will appear here automatically.
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {courses.map((course) => (
              <div
                key={course.course_id}
                className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {course.course_code}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        course.attendance_rate >= 75 ? 'text-emerald-800' : 'text-amber-700'
                      }`}
                    >
                      {course.attendance_rate}% Rate
                    </span>
                  </div>
                  <h3 className="mt-2 text-xs font-bold text-slate-900 line-clamp-1">
                    {course.course_title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{course.enrolled_count} Students Enrolled</span>
                    <span>{course.classes_recorded} Classes Held</span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        course.attendance_rate >= 75 ? 'bg-emerald-700' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, course.attendance_rate)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => setActiveTab('record-attendance')}
                    className="text-xs font-semibold text-emerald-900 hover:text-emerald-950 hover:underline"
                  >
                    Open Register →
                  </button>
                  <button
                    onClick={() => setActiveTab('course-reports')}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    View Stats
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>

        {/* Recent Lecture Sessions */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">Recent Attendance Sessions</h2>
            <p className="text-xs text-slate-500 mb-4">Latest filed attendance registers</p>

            <div className="space-y-3">
              {recent_sessions.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No sessions recorded yet.</p>
              ) : (
                recent_sessions.map((sess, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{sess.course_code}</span>
                      <p className="text-[11px] text-slate-500">{sess.date} • {sess.period}</p>
                    </div>
                    <span className="font-semibold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                      {sess.count} Records
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <button
              onClick={() => setActiveTab('attendance-history')}
              className="w-full py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-50 rounded-lg transition-colors"
            >
              View Full Attendance History
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
