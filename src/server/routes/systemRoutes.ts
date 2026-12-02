import { Router, Response } from 'express';
import { db } from '../db/database';
import { AuthRequest, requireRole, logAudit } from '../middleware/auth';
import { runAllTests } from '../../test/testSuite';

const router = Router();

// GET /api/health - Cloud deployment health check
router.get('/health', (_req, res) => {
  return res.json({
    status: 'healthy',
    service: 'Cloud-Based Attendance Management System',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: {
      users_count: db.getUsers().length,
      courses_count: db.getCourses().length,
      attendance_records: db.getAttendanceRecords().length,
    },
  });
});

// GET /api/system/settings - Get institutional settings
router.get('/settings', (_req, res) => {
  return res.json({
    success: true,
    settings: db.getSettings(),
    departments: db.getDepartments(),
    sessions: db.getAcademicSessions(),
  });
});

// GET /api/system/departments - List all departments with student & course stats
router.get('/departments', (_req, res) => {
  const departments = db.getDepartments();
  const users = db.getUsers();
  const courses = db.getCourses();

  const enriched = departments.map((d) => {
    const studentCount = users.filter((u) => u.role === 'student' && u.department === d.name).length;
    const lecturerCount = users.filter((u) => u.role === 'lecturer' && u.department === d.name).length;
    const courseCount = courses.filter((c) => c.department === d.name).length;
    return {
      ...d,
      students_count: studentCount,
      lecturers_count: lecturerCount,
      courses_count: courseCount,
    };
  });

  return res.json({
    success: true,
    departments: enriched,
  });
});

// POST /api/system/departments - Add a new department (Admin only)
router.post('/departments', requireRole(['admin']), (req: AuthRequest, res: Response) => {
  const { name, code, faculty } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'Department name is required' });
  }
  if (!code || !code.trim()) {
    return res.status(400).json({ success: false, message: 'Department code is required (e.g. CSC, SEN, EEE)' });
  }

  try {
    const created = db.createDepartment({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      faculty: faculty ? faculty.trim() : 'General Studies',
    });

    logAudit(req, 'DEPARTMENT_CREATED', `Created new academic department: ${created.name} (${created.code})`);
    return res.status(201).json({
      success: true,
      message: `Department "${created.name}" created successfully`,
      department: created,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/system/departments/:id - Update department details (Admin only)
router.put('/departments/:id', requireRole(['admin']), (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { name, code, faculty } = req.body;

  try {
    const updated = db.updateDepartment(id, { name, code, faculty });
    logAudit(req, 'DEPARTMENT_UPDATED', `Updated department ${updated.code}: ${updated.name}`);
    return res.json({
      success: true,
      message: `Department updated successfully`,
      department: updated,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/system/departments/:id - Delete department (Admin only)
router.delete('/departments/:id', requireRole(['admin']), (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const dept = db.getDepartmentById(id);
  if (!dept) {
    return res.status(404).json({ success: false, message: 'Department not found' });
  }

  try {
    db.deleteDepartment(id);
    logAudit(req, 'DEPARTMENT_DELETED', `Deleted academic department: ${dept.name} (${dept.code})`);
    return res.json({
      success: true,
      message: `Department "${dept.name}" removed successfully`,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/system/settings - Update settings (Admin only)
router.put('/settings', requireRole(['admin']), (req: AuthRequest, res: Response) => {
  const {
    institution_name,
    short_name,
    min_attendance_percentage,
    late_arrival_counts_as_present,
    allow_student_corrections,
    current_session,
    current_semester,
  } = req.body;

  try {
    const updated = db.updateSettings({
      ...(institution_name ? { institution_name: institution_name.trim() } : {}),
      ...(short_name ? { short_name: short_name.trim() } : {}),
      ...(min_attendance_percentage !== undefined ? { min_attendance_percentage: Number(min_attendance_percentage) } : {}),
      ...(late_arrival_counts_as_present !== undefined ? { late_arrival_counts_as_present: Boolean(late_arrival_counts_as_present) } : {}),
      ...(allow_student_corrections !== undefined ? { allow_student_corrections: Boolean(allow_student_corrections) } : {}),
      ...(current_session ? { current_session: current_session.trim() } : {}),
      ...(current_semester ? { current_semester } : {}),
    });

    logAudit(req, 'SETTINGS_UPDATED', 'Updated institutional attendance configurations');
    return res.json({ success: true, settings: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/system/reset-demo - Reset database to clean demonstration state (Admin only)
router.post('/reset-demo', requireRole(['admin']), (req: AuthRequest, res: Response) => {
  db.resetToSeed();
  logAudit(req, 'DEMO_DATA_RESET', 'Reset system to initial demonstration data');
  return res.json({
    success: true,
    message: 'System database successfully restored to standard demonstration dataset',
  });
});

// GET /api/system/run-tests - Execute automated test suite for evaluation
router.get('/run-tests', requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const testResults = await runAllTests();
    logAudit(req, 'SYSTEM_TESTS_EXECUTED', `Executed ${testResults.total} automated tests with ${testResults.passed} passes`);
    return res.json({
      success: true,
      results: testResults,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
