import React, { useState, useEffect } from 'react';
import { api } from '../../api';
import { Department } from '../../types';
import { Modal } from '../../components/common/Modal';
import {
  Building2,
  Plus,
  Search,
  Users,
  BookOpen,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  Layers,
} from 'lucide-react';

interface EnrichedDepartment extends Department {
  students_count?: number;
  lecturers_count?: number;
  courses_count?: number;
}

export const DepartmentManagement: React.FC = () => {
  const [departments, setDepartments] = useState<EnrichedDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [activeDept, setActiveDept] = useState<EnrichedDepartment | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [facultyName, setFacultyName] = useState('School of Computing');
  const [customFaculty, setCustomFaculty] = useState('');

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; departments: EnrichedDepartment[] }>('/system/departments');
      if (res.success) {
        setDepartments(res.departments);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to fetch departments' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const resetForm = () => {
    setDeptName('');
    setDeptCode('');
    setFacultyName('School of Computing');
    setCustomFaculty('');
  };

  const handleOpenAdd = () => {
    resetForm();
    setShowAddModal(true);
  };

  const handleOpenEdit = (dept: EnrichedDepartment) => {
    setActiveDept(dept);
    setDeptName(dept.name);
    setDeptCode(dept.code);
    const standardFaculties = [
      'School of Computing',
      'School of Engineering and Engineering Technology',
      'School of Sciences',
      'School of Environmental Technology',
      'School of Agriculture and Agricultural Technology',
      'School of Health and Health Technology',
    ];
    if (standardFaculties.includes(dept.faculty)) {
      setFacultyName(dept.faculty);
      setCustomFaculty('');
    } else {
      setFacultyName('other');
      setCustomFaculty(dept.faculty);
    }
    setShowEditModal(true);
  };

  const handleOpenDelete = (dept: EnrichedDepartment) => {
    setActiveDept(dept);
    setShowDeleteModal(true);
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptCode.trim()) return;
    setSubmitting(true);
    const resolvedFaculty = facultyName === 'other' ? (customFaculty.trim() || 'General Studies') : facultyName;

    try {
      const res = await api.post<{ success: boolean; message: string; department: Department }>(
        '/system/departments',
        {
          name: deptName.trim(),
          code: deptCode.trim().toUpperCase(),
          faculty: resolvedFaculty,
        }
      );
      if (res.success) {
        setFeedback({ type: 'success', message: res.message || 'Department created successfully' });
        setShowAddModal(false);
        resetForm();
        fetchDepartments();
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to create department' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDept || !deptName.trim() || !deptCode.trim()) return;
    setSubmitting(true);
    const resolvedFaculty = facultyName === 'other' ? (customFaculty.trim() || 'General Studies') : facultyName;

    try {
      const res = await api.put<{ success: boolean; message: string; department: Department }>(
        `/system/departments/${activeDept.id}`,
        {
          name: deptName.trim(),
          code: deptCode.trim().toUpperCase(),
          faculty: resolvedFaculty,
        }
      );
      if (res.success) {
        setFeedback({ type: 'success', message: res.message || 'Department updated successfully' });
        setShowEditModal(false);
        setActiveDept(null);
        fetchDepartments();
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update department' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!activeDept) return;
    setSubmitting(true);
    try {
      const res = await api.delete<{ success: boolean; message: string }>(`/system/departments/${activeDept.id}`);
      if (res.success) {
        setFeedback({ type: 'success', message: res.message || 'Department removed successfully' });
        setShowDeleteModal(false);
        setActiveDept(null);
        fetchDepartments();
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete department' });
    } finally {
      setSubmitting(false);
    }
  };

  // Filter faculties
  const faculties = Array.from(new Set(departments.map((d) => d.faculty))).filter(Boolean);

  const filteredDepartments = departments.filter((dept) => {
    const matchesSearch =
      dept.name.toLowerCase().includes(search.toLowerCase()) ||
      dept.code.toLowerCase().includes(search.toLowerCase()) ||
      dept.faculty.toLowerCase().includes(search.toLowerCase());
    const matchesFaculty = selectedFaculty === 'all' || dept.faculty === selectedFaculty;
    return matchesSearch && matchesFaculty;
  });

  const totalStudents = departments.reduce((acc, d) => acc + (d.students_count || 0), 0);
  const totalCourses = departments.reduce((acc, d) => acc + (d.courses_count || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Department Management</h1>
          <p className="text-xs text-slate-500">
            Create, configure, and maintain institutional academic departments, faculties, and curricula.
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-950 transition-colors shadow-xs shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Department</span>
        </button>
      </div>

      {/* Alert banner */}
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
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-900 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Total Departments</span>
            <p className="text-lg font-bold text-slate-900">{departments.length}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-800 text-white">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Academic Faculties</span>
            <p className="text-lg font-bold text-slate-900">{faculties.length}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-950 text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Enrolled Students</span>
            <p className="text-lg font-bold text-slate-900">{totalStudents}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-700 text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">Assigned Courses</span>
            <p className="text-lg font-bold text-slate-900">{totalCourses}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-3 justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, code, or faculty..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-emerald-800"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Faculty:</span>
          <select
            value={selectedFaculty}
            onChange={(e) => setSelectedFaculty(e.target.value)}
            className="text-xs py-2 px-3 border border-slate-300 rounded-lg bg-white focus:outline-emerald-800 w-full sm:w-auto"
          >
            <option value="all">All Faculties ({departments.length})</option>
            {faculties.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Departments Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Institutional Department Registers</h2>
          <span className="text-xs text-slate-500">{filteredDepartments.length} registered departments</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading department records...</div>
        ) : filteredDepartments.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No departments found matching your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Dept Code</th>
                  <th className="py-3 px-4">Department Name</th>
                  <th className="py-3 px-4">Faculty / School</th>
                  <th className="py-3 px-4 text-center">Students</th>
                  <th className="py-3 px-4 text-center">Courses</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredDepartments.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-950">
                      <span className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {dept.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{dept.name}</td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
                        <span>{dept.faculty}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <Users className="h-3 w-3 text-slate-400" />
                        {dept.students_count || 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <BookOpen className="h-3 w-3 text-slate-400" />
                        {dept.courses_count || 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(dept)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50 transition-colors"
                          title="Edit Department"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenDelete(dept)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Department"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Department Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Academic Department"
        subtitle="Register a new academic department into the institutional catalogue"
      >
        <form onSubmit={handleCreateDepartment} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Artificial Intelligence & Robotics, Biomedical Engineering"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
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
              placeholder="e.g. AIR, BME, EEE"
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
              className="w-full p-2.5 font-mono uppercase border border-slate-300 rounded-lg focus:outline-emerald-800"
            />
            <p className="text-[11px] text-slate-400 mt-1">Short unique code used in course prefixes and student matric numbers.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Faculty / School <span className="text-rose-500">*</span>
            </label>
            <select
              value={facultyName}
              onChange={(e) => setFacultyName(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:outline-emerald-800"
            >
              <option value="School of Computing">School of Computing</option>
              <option value="School of Engineering and Engineering Technology">School of Engineering and Engineering Technology</option>
              <option value="School of Sciences">School of Sciences</option>
              <option value="School of Environmental Technology">School of Environmental Technology</option>
              <option value="School of Agriculture and Agricultural Technology">School of Agriculture and Agricultural Technology</option>
              <option value="School of Health and Health Technology">School of Health and Health Technology</option>
              <option value="School of Management Sciences">School of Management Sciences</option>
              <option value="other">Other / Custom Faculty</option>
            </select>
          </div>

          {facultyName === 'other' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Faculty Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Enter faculty or school name"
                value={customFaculty}
                onChange={(e) => setCustomFaculty(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-emerald-800"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-bold rounded-lg shadow-xs transition-colors"
            >
              {submitting ? 'Creating...' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Department Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Academic Department"
        subtitle={`Update details for ${activeDept?.name}`}
      >
        <form onSubmit={handleUpdateDepartment} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-emerald-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Code <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={8}
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
              className="w-full p-2.5 font-mono uppercase border border-slate-300 rounded-lg focus:outline-emerald-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Faculty / School <span className="text-rose-500">*</span>
            </label>
            <select
              value={facultyName}
              onChange={(e) => setFacultyName(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:outline-emerald-800"
            >
              <option value="School of Computing">School of Computing</option>
              <option value="School of Engineering and Engineering Technology">School of Engineering and Engineering Technology</option>
              <option value="School of Sciences">School of Sciences</option>
              <option value="School of Environmental Technology">School of Environmental Technology</option>
              <option value="School of Agriculture and Agricultural Technology">School of Agriculture and Agricultural Technology</option>
              <option value="School of Health and Health Technology">School of Health and Health Technology</option>
              <option value="School of Management Sciences">School of Management Sciences</option>
              <option value="other">Other / Custom Faculty</option>
            </select>
          </div>

          {facultyName === 'other' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Faculty Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={customFaculty}
                onChange={(e) => setCustomFaculty(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-emerald-800"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 text-white font-bold rounded-lg shadow-xs transition-colors"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Confirm Department Deletion"
        subtitle={`Remove department ${activeDept?.name}`}
      >
        <div className="space-y-4 text-xs text-slate-700">
          <p>
            Are you sure you want to delete the department <strong className="text-slate-900">{activeDept?.name} ({activeDept?.code})</strong>?
          </p>
          {(activeDept?.students_count || 0) > 0 || (activeDept?.courses_count || 0) > 0 ? (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
              <strong>Notice:</strong> This department has {activeDept?.students_count || 0} students and {activeDept?.courses_count || 0} courses registered. Departments with active enrolments or courses cannot be deleted until reassigned.
            </div>
          ) : (
            <p className="text-slate-500 text-[11px]">
              This department currently has no assigned courses or students and can be safely removed.
            </p>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || (activeDept?.students_count || 0) > 0 || (activeDept?.courses_count || 0) > 0}
              onClick={handleDeleteDepartment}
              className="px-4 py-1.5 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Deleting...' : 'Delete Department'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
