import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  Settings,
  History,
  CheckSquare,
  UserCheck,
  FolderKanban,
  FileSpreadsheet,
  FlaskConical,
  Building2,
  Video,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

interface NavSection {
  title: string;
  items: Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeTab,
  setActiveTab,
}) => {
  const { user } = useAuth();
  if (!user) return null;

  const handleSelect = (tab: string) => {
    setActiveTab(tab);
    onClose();
  };

  const adminSections: NavSection[] = [
    {
      title: 'Overview',
      items: [
        { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
        { id: 'reports', label: 'Institutional Reports', icon: FileSpreadsheet },
      ],
    },
    {
      title: 'Academic Governance',
      items: [
        { id: 'courses', label: 'Courses & Assignments', icon: BookOpen },
        { id: 'departments', label: 'Departments', icon: Building2 },
        { id: 'users', label: 'User Accounts', icon: Users },
        { id: 'attendance-history', label: 'Attendance Registers', icon: ClipboardCheck },
      ],
    },
    {
      title: 'System & Security',
      items: [
        { id: 'audit-logs', label: 'Security & Audit Logs', icon: ShieldCheck },
        { id: 'evaluation', label: 'System Evaluation', icon: FlaskConical },
        { id: 'settings', label: 'Institutional Settings', icon: Settings },
      ],
    },
  ];

  const lecturerSections: NavSection[] = [
    {
      title: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Lecturer Dashboard', icon: LayoutDashboard },
        { id: 'online-classes', label: 'Online Classes (Live)', icon: Video },
        { id: 'record-attendance', label: 'Record Roll Call', icon: ClipboardCheck },
      ],
    },
    {
      title: 'Assigned Teaching',
      items: [
        { id: 'my-courses', label: 'My Assigned Courses', icon: BookOpen },
        { id: 'attendance-history', label: 'Attendance History', icon: History },
        { id: 'course-reports', label: 'Course Reports', icon: FileText },
        { id: 'corrections', label: 'Correction Requests', icon: CheckSquare },
      ],
    },
  ];

  const studentSections: NavSection[] = [
    {
      title: 'Attendance Portal',
      items: [
        { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
        { id: 'student-online-classes', label: 'Online Classes', icon: Video },
        { id: 'my-attendance', label: 'My Attendance Logs', icon: UserCheck },
      ],
    },
    {
      title: 'Courses & Appeals',
      items: [
        { id: 'student-courses', label: 'Course Registration', icon: FolderKanban },
        { id: 'student-corrections', label: 'Correction Requests', icon: CheckSquare },
      ],
    },
  ];

  const sections =
    user.role === 'admin'
      ? adminSections
      : user.role === 'lecturer'
      ? lecturerSections
      : studentSections;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100 lg:hidden">
          <span className="font-bold text-slate-900 text-sm">Navigation</span>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation list */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs transition-colors ${
                        isActive
                          ? 'bg-emerald-900 text-white font-semibold'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-medium'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-emerald-200' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Institutional profile footer */}
        <div className="p-4 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80 text-[11px]">
            <p className="font-bold text-slate-900 truncate">{user.department}</p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate font-mono">
              {user.matric_no ? user.matric_no : user.email}
            </p>
            <p className="mt-1.5 text-[10px] text-emerald-800 font-semibold capitalize">
              {user.role} Portal · Active
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
