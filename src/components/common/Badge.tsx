import React from 'react';
import { AttendanceStatus, AttendanceStanding, OnlineSessionStatus, UserRole, UserStatus } from '../../types';

interface BadgeProps {
  children?: React.ReactNode;
  variant?:
    | 'present'
    | 'absent'
    | 'late'
    | 'compliant'
    | 'warning'
    | 'below'
    | 'active'
    | 'inactive'
    | 'admin'
    | 'lecturer'
    | 'student'
    | 'live'
    | 'scheduled'
    | 'ended'
    | 'default';
  status?: AttendanceStatus | AttendanceStanding | OnlineSessionStatus | UserRole | UserStatus | string;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ children, variant, status, size = 'md' }) => {
  let v = variant;

  if (!v && status) {
    const s = String(status).toLowerCase();
    if (s === 'present' || s === 'compliant') v = 'compliant';
    else if (s === 'absent' || s === 'below threshold' || s === 'rejected') v = 'below';
    else if (s === 'late' || s === 'warning' || s === 'pending') v = 'warning';
    else if (s === 'active' || s === 'approved') v = 'active';
    else if (s === 'inactive') v = 'inactive';
    else if (s === 'live') v = 'live';
    else if (s === 'scheduled') v = 'scheduled';
    else if (s === 'ended') v = 'ended';
    else if (s === 'admin') v = 'admin';
    else if (s === 'lecturer') v = 'lecturer';
    else if (s === 'student') v = 'student';
    else v = 'default';
  }

  const styles: Record<string, string> = {
    present: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    absent: 'bg-rose-50 text-rose-700 border border-rose-200',
    late: 'bg-amber-50 text-amber-700 border border-amber-200',
    compliant: 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold',
    warning: 'bg-amber-50 text-amber-700 border border-amber-200 font-semibold',
    below: 'bg-rose-50 text-rose-700 border border-rose-200 font-semibold',
    active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    inactive: 'bg-slate-100 text-slate-600 border border-slate-200',
    live: 'bg-emerald-600 text-white border border-emerald-700 font-semibold',
    scheduled: 'bg-sky-50 text-sky-800 border border-sky-200 font-semibold',
    ended: 'bg-slate-100 text-slate-600 border border-slate-200 font-medium',
    admin: 'bg-emerald-950 text-white border border-emerald-900 font-medium',
    lecturer: 'bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold',
    student: 'bg-emerald-50 text-emerald-900 border border-emerald-200 font-medium',
    default: 'bg-slate-100 text-slate-700 border border-slate-200',
  };

  const sizeCls = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md tracking-wide font-medium ${sizeCls} ${
        styles[v || 'default']
      }`}
    >
      {children || status}
    </span>
  );
};
