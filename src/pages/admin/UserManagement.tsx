import React, { useState, useEffect } from 'react';
import { api } from '../../api';
import { User, UserRole, UserStatus, Department } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import {
  Search,
  UserPlus,
  KeyRound,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Copy,
  Check,
} from 'lucide-react';

export const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Feedback states
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('student');
  const [formEmail, setFormEmail] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formMatricNo, setFormMatricNo] = useState('');
  const [formDept, setFormDept] = useState('Computer Science');
  const [formPhone, setFormPhone] = useState('');
  const [formStatus, setFormStatus] = useState<UserStatus>('active');

  // Reset pass form
  const [newTempPassword, setNewTempPassword] = useState('');

  // Provisioned credentials display & delete confirmation
  const [provisionedCreds, setProvisionedCreds] = useState<{
    full_name: string;
    role: UserRole;
    username: string;
    email: string;
    password: string;
    department: string;
    matric_no?: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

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
        setFormDept(res.department.name);
        setShowAddDeptModal(false);
        setQuickDeptName('');
        setQuickDeptCode('');
        setQuickDeptFaculty('School of Computing');
        setFeedback({ type: 'success', message: `Department "${res.department.name}" registered and selected!` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create department' });
    } finally {
      setSubmittingDept(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '15',
        ...(search ? { search } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(deptFilter ? { department: deptFilter } : {}),
      });
      const data = await api.get<{
        success: boolean;
        total: number;
        users: User[];
      }>(`/users?${params.toString()}`);
      if (data.success) {
        setUsers(data.users);
        setTotal(data.total);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const res = await api.get<{ success: boolean; departments: Department[] }>('/system/departments');
        if (res.success && res.departments.length > 0) {
          setDepartments(res.departments);
          if (!formDept) setFormDept(res.departments[0].name);
        }
      } catch (err) {
        console.error('Failed to load departments', err);
      }
    };
    fetchDepts();
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [page, roleFilter, statusFilter, deptFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const normalizedUsername = formUsername.trim().toLowerCase();
      const normalizedEmail = formEmail.trim().toLowerCase();
      await api.post('/users', {
        username: normalizedUsername,
        password: formPassword,
        role: formRole,
        email: normalizedEmail,
        full_name: formFullName.trim(),
        matric_no: formMatricNo.trim() || undefined,
        department: formDept,
        phone: formPhone.trim() || undefined,
        status: formStatus,
      });
      setFeedback({ type: 'success', message: `${formRole === 'lecturer' ? 'Lecturer' : 'User'} "${normalizedUsername}" registered successfully!` });
      setProvisionedCreds({
        full_name: formFullName.trim(),
        role: formRole,
        username: normalizedUsername,
        email: normalizedEmail,
        password: formPassword,
        department: formDept,
        matric_no: formMatricNo.trim() || undefined,
      });
      setCopiedCreds(false);
      setShowCreateModal(false);
      resetForm();
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      await api.put(`/users/${selectedUser.user_id}`, {
        full_name: formFullName,
        email: formEmail,
        role: formRole,
        matric_no: formMatricNo || undefined,
        department: formDept,
        phone: formPhone || undefined,
        status: formStatus,
      });
      setFeedback({ type: 'success', message: `User "${selectedUser.username}" updated successfully!` });
      setShowEditModal(false);
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleToggleStatus = async (user: User) => {
    const nextStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/users/${user.user_id}/status`, { status: nextStatus });
      setFeedback({
        type: 'success',
        message: `User ${user.username} is now ${nextStatus}.`,
      });
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      await api.post(`/users/${selectedUser.user_id}/reset-password`, {
        new_password: newTempPassword,
      });
      setFeedback({
        type: 'success',
        message: `Password reset successfully for ${selectedUser.username}.`,
      });
      setShowResetModal(false);
      setNewTempPassword('');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    try {
      await api.delete(`/users/${userToDelete.user_id}`);
      setFeedback({ type: 'success', message: `User ${userToDelete.username} deleted.` });
      setUserToDelete(null);
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const openEditModal = (user: User) => {
    setSelectedUser(user);
    setFormUsername(user.username);
    setFormFullName(user.full_name);
    setFormEmail(user.email);
    setFormRole(user.role);
    setFormMatricNo(user.matric_no || '');
    setFormDept(user.department);
    setFormPhone(user.phone || '');
    setFormStatus(user.status);
    setShowEditModal(true);
  };

  const openResetModal = (user: User) => {
    setSelectedUser(user);
    setNewTempPassword('');
    setShowResetModal(true);
  };

  const resetForm = () => {
    setFormUsername('');
    setFormPassword('');
    setFormRole('student');
    setFormEmail('');
    setFormFullName('');
    setFormMatricNo('');
    setFormDept('Computer Science');
    setFormPhone('');
    setFormStatus('active');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">User &amp; Lecturer Management</h1>
          <p className="text-xs text-slate-500">
            Admin-exclusive registration of new Lecturers and institutional accounts with login credentials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              resetForm();
              setFormRole('lecturer');
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-950 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Register New Lecturer
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Register Student / Admin
          </button>
        </div>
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
          <button
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, username, email, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Roles</option>
            <option value="admin">Administrators</option>
            <option value="lecturer">Lecturers</option>
            <option value="student">Students</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">User Details</th>
                <th className="py-3 px-4">Matric / Staff ID</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    Loading users list...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{u.full_name}</div>
                      <div className="text-[11px] text-slate-500">
                        @{u.username} • {u.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-700">
                      {u.matric_no || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={u.role}>{u.role}</Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{u.department}</td>
                    <td className="py-3 px-4">
                      <Badge variant={u.status}>{u.status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleToggleStatus(u)}
                          title={`Toggle status to ${u.status === 'active' ? 'inactive' : 'active'}`}
                          className="p-1 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
                        >
                          {u.status === 'active' ? (
                            <ToggleRight className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <ToggleLeft className="h-4 w-4 text-slate-400" />
                          )}
                        </button>
                        <button
                          onClick={() => openResetModal(u)}
                          title="Reset Password"
                          className="p-1 text-amber-600 hover:text-amber-800 rounded hover:bg-amber-50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(u)}
                          title="Edit User"
                          className="p-1 text-emerald-800 hover:text-emerald-950 rounded hover:bg-emerald-50"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        {u.username !== 'admin' && (
                          <button
                            onClick={() => setUserToDelete(u)}
                            title="Delete User"
                            className="p-1 text-rose-600 hover:text-rose-800 rounded hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
          <span>Showing {users.length} of {total} registered institutional accounts</span>
        </div>
      </div>

      {/* Create User Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Register Institutional User"
        subtitle="Create an Administrator, Lecturer, or Student account"
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Role</label>
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as UserRole)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              >
                <option value="student">Student</option>
                <option value="lecturer">Lecturer</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Account Status</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as UserStatus)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Dr. Jane Doe or Chukwudi Obi"
              value={formFullName}
              onChange={(e) => setFormFullName(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Username</label>
              <input
                type="text"
                required
                placeholder="e.g. jane_doe"
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Matric / Staff ID</label>
              <input
                type="text"
                placeholder={formRole === 'student' ? 'e.g. SCI/2022/1045' : 'e.g. STF/CSC/088'}
                value={formMatricNo}
                onChange={(e) => setFormMatricNo(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                required
                placeholder="user@edutrack.edu.ng"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Initial Password</label>
              <input
                type="password"
                required
                placeholder="Min 6 characters"
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Department</label>
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(true)}
                  className="text-[11px] font-bold text-emerald-900 hover:text-emerald-950 hover:underline"
                >
                  + Add Dept
                </button>
              </div>
              <select
                value={formDept}
                onChange={(e) => setFormDept(e.target.value)}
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
              <label className="text-xs font-semibold text-slate-700">Phone (Optional)</label>
              <input
                type="text"
                placeholder="+234..."
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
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
              Register User
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={`Edit User: ${selectedUser?.username}`}
        subtitle="Modify profile fields and permissions"
      >
        <form onSubmit={handleUpdateUser} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={formFullName}
              onChange={(e) => setFormFullName(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Matric / Staff ID</label>
              <input
                type="text"
                value={formMatricNo}
                onChange={(e) => setFormMatricNo(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Department</label>
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(true)}
                  className="text-[11px] font-bold text-emerald-900 hover:text-emerald-950 hover:underline"
                >
                  + Add Dept
                </button>
              </div>
              <select
                value={formDept}
                onChange={(e) => setFormDept(e.target.value)}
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
              <label className="text-xs font-semibold text-slate-700">Role</label>
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as UserRole)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg mt-1"
              >
                <option value="student">Student</option>
                <option value="lecturer">Lecturer</option>
                <option value="admin">Administrator</option>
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
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Reset Password Modal */}
      <Modal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        title={`Reset Password for ${selectedUser?.username}`}
        subtitle="Specify a new temporary password for this user"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-slate-600">
            As an institutional administrator, you can set a new password. The user will be required to authenticate with this new password. Plaintext passwords are never revealed.
          </p>
          <div>
            <label className="text-xs font-semibold text-slate-700">New Password (min 6 characters)</label>
            <input
              type="password"
              required
              placeholder="Enter new password"
              value={newTempPassword}
              onChange={(e) => setNewTempPassword(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg mt-1"
            />
          </div>
          <div className="pt-3 border-t flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowResetModal(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs"
            >
              Confirm Password Reset
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Department Modal */}
      <Modal
        isOpen={showAddDeptModal}
        onClose={() => setShowAddDeptModal(false)}
        title="Add New Academic Department"
        subtitle="Quickly register a new department to assign users"
      >
        <form onSubmit={handleQuickCreateDept} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Cyber Security, Civil Engineering"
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
              placeholder="e.g. CYS, CVE, MEE"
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

      {/* Issued Login Credentials Modal */}
      <Modal
        isOpen={Boolean(provisionedCreds)}
        onClose={() => setProvisionedCreds(null)}
        title={`${provisionedCreds?.role === 'lecturer' ? 'Lecturer' : 'Account'} Login Credentials Issued`}
        subtitle="Provide these login details to the user so they can sign in and access their dashboard."
        maxWidth="md"
      >
        {provisionedCreds && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-emerald-950">
              <div className="flex justify-between">
                <span className="text-emerald-800">Full Name</span>
                <span className="font-bold">{provisionedCreds.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-800">Role &amp; Department</span>
                <span className="font-semibold capitalize">
                  {provisionedCreds.role} · {provisionedCreds.department}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-800">Username</span>
                <span className="font-mono font-bold">{provisionedCreds.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-800">Email</span>
                <span className="font-mono font-semibold">{provisionedCreds.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-800">Password</span>
                <span className="font-mono font-bold">{provisionedCreds.password}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={async () => {
                  const text = `Portal Login Details (${provisionedCreds.role.toUpperCase()})\nName: ${provisionedCreds.full_name}\nUsername: ${provisionedCreds.username}\nEmail: ${provisionedCreds.email}\nPassword: ${provisionedCreds.password}`;
                  await navigator.clipboard.writeText(text).catch(() => {});
                  setCopiedCreds(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                {copiedCreds ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCreds ? 'Copied Credentials' : 'Copy Login Details'}
              </button>
              <button
                type="button"
                onClick={() => setProvisionedCreds(null)}
                className="px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 text-white font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        title={`Delete account ${userToDelete?.username}?`}
        subtitle={userToDelete?.full_name}
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs text-slate-700">
          <p>
            Deleting <strong>{userToDelete?.full_name}</strong> ({userToDelete?.role}) permanently removes their account access.
          </p>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUserToDelete(null)}
              className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteUser}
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
