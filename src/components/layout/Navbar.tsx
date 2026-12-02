import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { Badge } from '../common/Badge';
import {
  Menu,
  GraduationCap,
  LogOut,
  User as UserIcon,
  ChevronDown,
  Sparkles,
} from 'lucide-react';

interface NavbarProps {
  onToggleSidebar: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  setActiveTab,
}) => {
  const { user, logout, quickLogin } = useAuth();
  const { isConnected } = useRealtime();
  const [showDemoMenu, setShowDemoMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleQuickSwitch = async (
    key: 'admin' | 'dr_okonkwo' | 'prof_adeyemi' | 'ibrahim_musa' | 'ngozi_eze'
  ) => {
    setShowDemoMenu(false);
    await quickLogin(key);
    setActiveTab('dashboard');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-emerald-900/80 bg-emerald-950 text-white px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="rounded-lg p-2 text-emerald-100 hover:bg-emerald-900 lg:hidden"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-white border border-emerald-700/60">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-white tracking-tight text-sm sm:text-base truncate block">
              Cloud-Based Attendance Management System
            </span>
            <p className="hidden md:block text-[11px] text-emerald-200/80 font-medium truncate">
              2025/2026 First Semester · Digital Roll Call &amp; Live Online Attendance
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {/* Live WebSocket Sync Status */}
        <div
          className="hidden sm:flex items-center gap-1.5 text-[11px] text-emerald-100/90 pr-2"
          title={isConnected ? 'Real-time updates connected' : 'Connecting real-time sync...'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span>{isConnected ? 'Live Sync' : 'Syncing'}</span>
        </div>

        {/* Quick Demo Switcher */}
        <div className="relative">
          <button
            onClick={() => {
              setShowDemoMenu(!showDemoMenu);
              setShowUserMenu(false);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-800 bg-emerald-900/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900 hover:text-white transition-colors"
            title="Switch demo role instantly"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            <span className="hidden sm:inline">Switch Role</span>
            <ChevronDown className="h-3 w-3 text-emerald-300" />
          </button>

          {showDemoMenu && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white py-2 shadow-xl z-50 text-slate-800">
              <div className="px-3 py-1.5 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-900">Quick Switch Demo Accounts</p>
                <p className="text-[11px] text-slate-500">Test Admin, Lecturer, and Student workflows</p>
              </div>
              <div className="p-1 space-y-0.5">
                <button
                  onClick={() => handleQuickSwitch('admin')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-emerald-50 ${
                    user?.role === 'admin' ? 'bg-emerald-100/70 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium">Administrator</p>
                    <p className="text-[10px] text-slate-500">Dr. Balogun (Assigns Courses)</p>
                  </div>
                  <Badge variant="admin" size="sm">Admin</Badge>
                </button>

                <button
                  onClick={() => handleQuickSwitch('dr_okonkwo')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-emerald-50 ${
                    user?.username === 'dr_okonkwo' ? 'bg-emerald-100/70 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium">Dr. C. Okonkwo</p>
                    <p className="text-[10px] text-slate-500">Lecturer (CSC 401 &amp; 303)</p>
                  </div>
                  <Badge variant="lecturer" size="sm">Lecturer</Badge>
                </button>

                <button
                  onClick={() => handleQuickSwitch('prof_adeyemi')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-emerald-50 ${
                    user?.username === 'prof_adeyemi' ? 'bg-emerald-100/70 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium">Prof. F. Adeyemi</p>
                    <p className="text-[10px] text-slate-500">Lecturer (SEN 405)</p>
                  </div>
                  <Badge variant="lecturer" size="sm">Lecturer</Badge>
                </button>

                <button
                  onClick={() => handleQuickSwitch('ibrahim_musa')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-emerald-50 ${
                    user?.username === 'ibrahim_musa' ? 'bg-emerald-100/70 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium">Ibrahim Musa</p>
                    <p className="text-[10px] text-slate-500">Student (SCI/2022/1001)</p>
                  </div>
                  <Badge variant="student" size="sm">Student</Badge>
                </button>

                <button
                  onClick={() => handleQuickSwitch('ngozi_eze')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-emerald-50 ${
                    user?.username === 'ngozi_eze' ? 'bg-emerald-100/70 font-semibold text-emerald-950' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-medium">Ngozi Eze</p>
                    <p className="text-[10px] text-slate-500">Student (SCI/2022/1002)</p>
                  </div>
                  <Badge variant="student" size="sm">Student</Badge>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Info & Menu */}
        {user && (
          <div className="relative">
            <button
              onClick={() => {
                setShowUserMenu(!showUserMenu);
                setShowDemoMenu(false);
              }}
              className="flex items-center gap-2 rounded-lg border border-emerald-800 bg-emerald-900/60 p-1.5 hover:bg-emerald-900 transition-colors text-white"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-700 text-xs font-semibold text-white">
                {user.full_name.charAt(0)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-white leading-tight truncate max-w-[130px]">
                  {user.full_name}
                </p>
                <span className="text-[10px] text-emerald-300 capitalize block">{user.role}</span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-emerald-300" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-50">
                <div className="border-b border-slate-100 px-4 py-2.5">
                  <p className="text-xs font-semibold text-slate-900 truncate">{user.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{user.department}</p>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('profile');
                    setShowUserMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <UserIcon className="h-4 w-4 text-slate-400" />
                  My Profile &amp; Password
                </button>
                <div className="border-t border-slate-100 my-1" />
                <button
                  onClick={() => logout()}
                  className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
