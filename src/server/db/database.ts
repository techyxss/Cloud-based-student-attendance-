import fs from 'fs';
import path from 'path';
import {
  DatabaseSchema,
  User,
  Course,
  StudentCourse,
  AttendanceRecord,
  AttendanceCorrectionRequest,
  PasswordResetToken,
  AuditLog,
  Department,
  AcademicSession,
  SystemSettings,
  AttendanceStatus,
  SessionPeriod,
  SemesterType,
  OnlineClassSession,
  OnlineParticipantRecord,
  OnlinePlatform,
  OnlineSessionStatus,
  OnlineJoinSource,
} from './types';
import { initialSeedData } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'edutrack-db.json');

class Database {
  private data: DatabaseSchema;
  private isLoaded = false;
  private saveDebounceTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.getDefaultSchema();
    this.init();
  }

  private getDefaultSchema(): DatabaseSchema {
    return {
      users: [],
      departments: [],
      courses: [],
      student_courses: [],
      attendance: [],
      online_sessions: [],
      correction_requests: [],
      password_reset_tokens: [],
      audit_logs: [],
      academic_sessions: [],
      settings: {
        institution_name: 'Federal University of Technology, Akure',
        short_name: 'FUTA / CloudAttend',
        min_attendance_percentage: 75,
        late_arrival_counts_as_present: true,
        allow_student_corrections: true,
        current_session: '2025/2026',
        current_semester: 'First',
      },
    };
  }

  public init() {
    if (this.isLoaded) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(raw);
        // Ensure newer collections exist when loading an older JSON file
        if (!this.data.online_sessions) {
          this.data.online_sessions = [];
        }
        // If users empty, seed
        if (!this.data.users || this.data.users.length === 0) {
          this.seed();
        }
      } else {
        this.seed();
      }
      this.isLoaded = true;
    } catch (err) {
      console.error('Error initializing database, seeding fallback:', err);
      this.seed();
      this.isLoaded = true;
    }
  }

  public seed() {
    this.data = initialSeedData();
    this.persistSync();
  }

  public resetToSeed() {
    this.seed();
  }

  private persistSync() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error persisting database:', err);
    }
  }

  public save() {
    this.persistSync();
  }

  // --- Settings ---
  public getSettings(): SystemSettings {
    return this.data.settings;
  }

  public updateSettings(updates: Partial<SystemSettings>): SystemSettings {
    this.data.settings = { ...this.data.settings, ...updates };
    this.save();
    return this.data.settings;
  }

  // --- Departments & Sessions ---
  public getDepartments(): Department[] {
    return this.data.departments;
  }

  public getDepartmentById(id: string): Department | undefined {
    return this.data.departments.find((d) => d.id === id);
  }

  public createDepartment(dept: { name: string; code: string; faculty: string }): Department {
    const cleanCode = dept.code.trim().toUpperCase();
    const cleanName = dept.name.trim();
    const existing = this.data.departments.find(
      (d) => d.code.toUpperCase() === cleanCode || d.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      throw new Error(`Department with code "${cleanCode}" or name "${cleanName}" already exists`);
    }

    const newDept: Department = {
      id: `dept_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      code: cleanCode,
      faculty: dept.faculty?.trim() || 'General Studies',
    };
    this.data.departments.push(newDept);
    this.save();
    return newDept;
  }

  public updateDepartment(id: string, updates: Partial<{ name: string; code: string; faculty: string }>): Department {
    const index = this.data.departments.findIndex((d) => d.id === id);
    if (index === -1) {
      throw new Error('Department not found');
    }
    const current = this.data.departments[index];
    if (updates.code) {
      const cleanCode = updates.code.trim().toUpperCase();
      const conflict = this.data.departments.find((d) => d.id !== id && d.code.toUpperCase() === cleanCode);
      if (conflict) throw new Error(`Department code "${cleanCode}" is already in use`);
    }
    if (updates.name) {
      const cleanName = updates.name.trim().toLowerCase();
      const conflict = this.data.departments.find((d) => d.id !== id && d.name.toLowerCase() === cleanName);
      if (conflict) throw new Error(`Department name "${updates.name}" is already in use`);
    }

    const updated: Department = {
      ...current,
      ...(updates.name ? { name: updates.name.trim() } : {}),
      ...(updates.code ? { code: updates.code.trim().toUpperCase() } : {}),
      ...(updates.faculty ? { faculty: updates.faculty.trim() } : {}),
    };
    this.data.departments[index] = updated;
    this.save();
    return updated;
  }

  public deleteDepartment(id: string): boolean {
    const dept = this.getDepartmentById(id);
    if (!dept) return false;

    // Check if courses or users belong to this department
    const inUseCourses = this.data.courses.some((c) => c.department === dept.name);
    const inUseUsers = this.data.users.some((u) => u.department === dept.name);
    if (inUseCourses || inUseUsers) {
      throw new Error(`Cannot delete department "${dept.name}" because it is currently assigned to existing courses or users`);
    }

    this.data.departments = this.data.departments.filter((d) => d.id !== id);
    this.save();
    return true;
  }

  public getAcademicSessions(): AcademicSession[] {
    return this.data.academic_sessions;
  }

  // --- Users ---
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.user_id === id);
  }

  public getUserByUsernameOrEmail(identifier: string): User | undefined {
    const clean = identifier.trim().toLowerCase();
    return this.data.users.find(
      (u) =>
        u.username.toLowerCase() === clean ||
        u.email.toLowerCase() === clean ||
        (u.matric_no && u.matric_no.toLowerCase() === clean)
    );
  }

  public createUser(user: Omit<User, 'created_at' | 'updated_at'>): User {
    const existing = this.getUserByUsernameOrEmail(user.username);
    if (existing) {
      throw new Error(`Username "${user.username}" is already taken`);
    }
    const existingEmail = this.data.users.find(
      (u) => u.email.toLowerCase() === user.email.toLowerCase()
    );
    if (existingEmail) {
      throw new Error(`Email "${user.email}" is already in use`);
    }

    if (user.matric_no) {
      const existingMatric = this.data.users.find(
        (u) => u.matric_no && u.matric_no.toLowerCase() === user.matric_no!.toLowerCase()
      );
      if (existingMatric) {
        throw new Error(`Matric / Staff ID "${user.matric_no}" is already registered`);
      }
    }

    const now = new Date().toISOString();
    const newUser: User = {
      ...user,
      created_at: now,
      updated_at: now,
    };
    this.data.users.push(newUser);
    this.save();
    return newUser;
  }

  public updateUser(id: string, updates: Partial<User>): User {
    const userIndex = this.data.users.findIndex((u) => u.user_id === id);
    if (userIndex === -1) {
      throw new Error('User not found');
    }

    if (updates.username) {
      const conflict = this.data.users.find(
        (u) => u.user_id !== id && u.username.toLowerCase() === updates.username!.toLowerCase()
      );
      if (conflict) throw new Error(`Username "${updates.username}" is already taken`);
    }

    if (updates.email) {
      const conflict = this.data.users.find(
        (u) => u.user_id !== id && u.email.toLowerCase() === updates.email!.toLowerCase()
      );
      if (conflict) throw new Error(`Email "${updates.email}" is already in use`);
    }

    const updatedUser = {
      ...this.data.users[userIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.data.users[userIndex] = updatedUser;
    this.save();
    return updatedUser;
  }

  public deleteUser(id: string): boolean {
    const user = this.getUserById(id);
    if (!user) return false;
    // Don't delete main admin
    if (user.username === 'admin') {
      throw new Error('Cannot delete primary system administrator');
    }
    this.data.users = this.data.users.filter((u) => u.user_id !== id);
    // Remove related enrolments
    this.data.student_courses = this.data.student_courses.filter((sc) => sc.student_id !== id);
    // Unassign lecturer from courses
    this.data.courses.forEach((c) => {
      if (c.lecturer_id === id) {
        c.lecturer_id = undefined;
      }
    });
    this.save();
    return true;
  }

  // --- Courses ---
  public getCourses(): Course[] {
    return this.data.courses;
  }

  public getCourseById(id: string): Course | undefined {
    return this.data.courses.find((c) => c.course_id === id);
  }

  public getCourseByCode(code: string): Course | undefined {
    return this.data.courses.find((c) => c.course_code.toUpperCase() === code.toUpperCase());
  }

  public createCourse(course: Omit<Course, 'created_at'>): Course {
    const existing = this.getCourseByCode(course.course_code);
    if (existing) {
      throw new Error(`Course code "${course.course_code}" already exists`);
    }
    const newCourse: Course = {
      ...course,
      created_at: new Date().toISOString(),
    };
    this.data.courses.push(newCourse);
    this.save();
    return newCourse;
  }

  public updateCourse(id: string, updates: Partial<Course>): Course {
    const index = this.data.courses.findIndex((c) => c.course_id === id);
    if (index === -1) throw new Error('Course not found');

    if (updates.course_code) {
      const conflict = this.data.courses.find(
        (c) => c.course_id !== id && c.course_code.toUpperCase() === updates.course_code!.toUpperCase()
      );
      if (conflict) throw new Error(`Course code "${updates.course_code}" already exists`);
    }

    const updated = { ...this.data.courses[index], ...updates };
    this.data.courses[index] = updated;
    this.save();
    return updated;
  }

  public deleteCourse(id: string): boolean {
    this.data.courses = this.data.courses.filter((c) => c.course_id !== id);
    this.data.student_courses = this.data.student_courses.filter((sc) => sc.course_id !== id);
    this.data.attendance = this.data.attendance.filter((a) => a.course_id !== id);
    this.data.online_sessions = (this.data.online_sessions || []).filter((s) => s.course_id !== id);
    this.save();
    return true;
  }

  // --- Enrolments ---
  public getEnrolments(): StudentCourse[] {
    return this.data.student_courses;
  }

  public getStudentsInCourse(courseId: string): (User & { enrolment_id: string; enrolled_at: string })[] {
    const enrolments = this.data.student_courses.filter((sc) => sc.course_id === courseId);
    const results: (User & { enrolment_id: string; enrolled_at: string })[] = [];
    for (const enr of enrolments) {
      const student = this.getUserById(enr.student_id);
      if (student && student.status === 'active') {
        results.push({
          ...student,
          enrolment_id: enr.enrolment_id,
          enrolled_at: enr.enrolled_at,
        });
      }
    }
    // Sort by matric_no or full_name
    return results.sort((a, b) => (a.matric_no || a.full_name).localeCompare(b.matric_no || b.full_name));
  }

  public getCoursesForStudent(studentId: string): (Course & { enrolment_id: string; lecturer_name?: string })[] {
    const enrolments = this.data.student_courses.filter((sc) => sc.student_id === studentId);
    const results: (Course & { enrolment_id: string; lecturer_name?: string })[] = [];
    for (const enr of enrolments) {
      const course = this.getCourseById(enr.course_id);
      if (course) {
        const lecturer = course.lecturer_id ? this.getUserById(course.lecturer_id) : undefined;
        results.push({
          ...course,
          enrolment_id: enr.enrolment_id,
          lecturer_name: lecturer ? lecturer.full_name : 'Unassigned',
        });
      }
    }
    return results;
  }

  public enrolStudent(studentId: string, courseId: string, session: string, semester: SemesterType): StudentCourse {
    const student = this.getUserById(studentId);
    if (!student || student.role !== 'student') {
      throw new Error('Valid active student is required for enrolment');
    }
    const course = this.getCourseById(courseId);
    if (!course) {
      throw new Error('Course not found');
    }

    const existing = this.data.student_courses.find(
      (sc) =>
        sc.student_id === studentId &&
        sc.course_id === courseId &&
        sc.session === session &&
        sc.semester === semester
    );
    if (existing) {
      throw new Error('Student is already enrolled in this course for this session and semester');
    }

    const enrolment: StudentCourse = {
      enrolment_id: 'enr_' + Math.random().toString(36).substring(2, 10),
      student_id: studentId,
      course_id: courseId,
      session,
      semester,
      enrolled_at: new Date().toISOString(),
    };
    this.data.student_courses.push(enrolment);
    this.save();
    return enrolment;
  }

  public removeEnrolment(enrolmentId: string): boolean {
    const initialLen = this.data.student_courses.length;
    this.data.student_courses = this.data.student_courses.filter((sc) => sc.enrolment_id !== enrolmentId);
    const removed = this.data.student_courses.length < initialLen;
    if (removed) this.save();
    return removed;
  }

  // --- Attendance ---
  public getAttendanceRecords(filters?: {
    course_id?: string;
    student_id?: string;
    attendance_date?: string;
    session_period?: SessionPeriod;
    status?: AttendanceStatus;
    start_date?: string;
    end_date?: string;
  }): AttendanceRecord[] {
    let list = this.data.attendance;
    if (!filters) return list;

    if (filters.course_id) {
      list = list.filter((a) => a.course_id === filters.course_id);
    }
    if (filters.student_id) {
      list = list.filter((a) => a.student_id === filters.student_id);
    }
    if (filters.attendance_date) {
      list = list.filter((a) => a.attendance_date === filters.attendance_date);
    }
    if (filters.session_period) {
      list = list.filter((a) => a.session_period === filters.session_period);
    }
    if (filters.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    if (filters.start_date) {
      list = list.filter((a) => a.attendance_date >= filters.start_date!);
    }
    if (filters.end_date) {
      list = list.filter((a) => a.attendance_date <= filters.end_date!);
    }
    return list;
  }

  /**
   * Submit Attendance Transaction:
   * Validates all students are enrolled in the course.
   * If records already exist for (student, course, date, session_period), updates them (or replaces register).
   * Ensures atomic save.
   */
  public submitAttendanceTransaction(params: {
    course_id: string;
    attendance_date: string;
    session_period: SessionPeriod;
    recorded_by: string;
    records: { student_id: string; status: AttendanceStatus }[];
    is_update?: boolean;
  }): { count: number; updated: boolean } {
    const { course_id, attendance_date, session_period, recorded_by, records, is_update } = params;

    const course = this.getCourseById(course_id);
    if (!course) throw new Error('Course not found');

    const enrolledStudents = this.getStudentsInCourse(course_id);
    const enrolledIds = new Set(enrolledStudents.map((s) => s.user_id));

    // Check duplicate check if not in update mode
    const existingForSession = this.data.attendance.filter(
      (a) =>
        a.course_id === course_id &&
        a.attendance_date === attendance_date &&
        a.session_period === session_period
    );

    if (existingForSession.length > 0 && !is_update) {
      throw new Error(
        `Attendance has already been recorded for this course on ${attendance_date} (${session_period}). Please use authorized update mode to edit.`
      );
    }

    // Validate every student is enrolled
    for (const r of records) {
      if (!enrolledIds.has(r.student_id)) {
        throw new Error(`Student ${r.student_id} is not enrolled in this course`);
      }
    }

    const now = new Date().toISOString();

    // In update mode, remove existing records for this session slot
    if (existingForSession.length > 0) {
      this.data.attendance = this.data.attendance.filter(
        (a) =>
          !(
            a.course_id === course_id &&
            a.attendance_date === attendance_date &&
            a.session_period === session_period
          )
      );
    }

    // Insert new records
    for (const r of records) {
      const newRec: AttendanceRecord = {
        attendance_id: 'att_' + Math.random().toString(36).substring(2, 11),
        student_id: r.student_id,
        course_id,
        attendance_date,
        status: r.status,
        session_period,
        recorded_by,
        recorded_at: now,
      };
      this.data.attendance.push(newRec);
    }

    this.save();
    return {
      count: records.length,
      updated: existingForSession.length > 0,
    };
  }

  // --- Correction Requests ---
  public getCorrectionRequests(studentId?: string): AttendanceCorrectionRequest[] {
    if (studentId) {
      return this.data.correction_requests.filter((r) => r.student_id === studentId);
    }
    return this.data.correction_requests;
  }

  public createCorrectionRequest(req: Omit<AttendanceCorrectionRequest, 'request_id' | 'status' | 'created_at'>): AttendanceCorrectionRequest {
    const newReq: AttendanceCorrectionRequest = {
      ...req,
      request_id: 'req_' + Math.random().toString(36).substring(2, 10),
      status: 'Pending',
      created_at: new Date().toISOString(),
    };
    this.data.correction_requests.push(newReq);
    this.save();
    return newReq;
  }

  public reviewCorrectionRequest(
    requestId: string,
    decision: 'Approved' | 'Rejected',
    reviewedBy: string,
    adminNote?: string
  ): AttendanceCorrectionRequest {
    const item = this.data.correction_requests.find((r) => r.request_id === requestId);
    if (!item) throw new Error('Correction request not found');
    if (item.status !== 'Pending') throw new Error('Request has already been reviewed');

    const now = new Date().toISOString();
    item.status = decision;
    item.reviewed_by = reviewedBy;
    item.reviewed_at = now;
    item.admin_note = adminNote;

    // If approved, update matching attendance record (by ID or by student+course+date) or insert if missing
    if (decision === 'Approved') {
      let att = item.attendance_id
        ? this.data.attendance.find((a) => a.attendance_id === item.attendance_id)
        : undefined;

      if (!att) {
        att = this.data.attendance.find(
          (a) =>
            a.student_id === item.student_id &&
            a.course_id === item.course_id &&
            a.attendance_date === item.attendance_date
        );
      }

      if (att) {
        att.status = item.requested_status;
        att.recorded_by = reviewedBy;
        att.recorded_at = now;
        if (!item.attendance_id) item.attendance_id = att.attendance_id;
      } else {
        const newAtt: AttendanceRecord = {
          attendance_id: 'att_' + Math.random().toString(36).substring(2, 11),
          student_id: item.student_id,
          course_id: item.course_id,
          attendance_date: item.attendance_date,
          status: item.requested_status,
          session_period: 'Morning',
          recorded_by: reviewedBy,
          recorded_at: now,
        };
        this.data.attendance.push(newAtt);
        item.attendance_id = newAtt.attendance_id;
      }
    }

    this.save();
    return item;
  }

  // --- Online Class Sessions ---
  private syncEnrolledParticipants(session: OnlineClassSession): OnlineParticipantRecord[] {
    const enrolled = this.getStudentsInCourse(session.course_id);
    const existingMap = new Map<string, OnlineParticipantRecord>();
    for (const p of session.participants || []) {
      existingMap.set(p.student_id, p);
    }

    return enrolled.map((student) => {
      const existing = existingMap.get(student.user_id);
      if (existing) {
        return {
          ...existing,
          matric_no: student.matric_no,
          full_name: student.full_name,
          email: student.email,
        };
      }
      return {
        student_id: student.user_id,
        matric_no: student.matric_no,
        full_name: student.full_name,
        email: student.email,
        joined_at: null,
        minutes_offset: null,
        is_late_by_join_time: false,
        marked_status: null,
      };
    });
  }

  public getOnlineSessions(filters?: { course_id?: string; lecturer_id?: string; student_id?: string }): OnlineClassSession[] {
    let sessions = this.data.online_sessions || [];
    if (filters?.course_id) {
      sessions = sessions.filter((s) => s.course_id === filters.course_id);
    }
    if (filters?.lecturer_id) {
      const lecturerCourses = new Set(
        this.data.courses.filter((c) => c.lecturer_id === filters.lecturer_id).map((c) => c.course_id)
      );
      sessions = sessions.filter((s) => lecturerCourses.has(s.course_id) || s.lecturer_id === filters.lecturer_id);
    }
    if (filters?.student_id) {
      const enrolledCourses = new Set(
        this.data.student_courses.filter((sc) => sc.student_id === filters.student_id).map((sc) => sc.course_id)
      );
      sessions = sessions.filter((s) => enrolledCourses.has(s.course_id));
    }

    return [...sessions]
      .sort((a, b) => b.scheduled_start_time.localeCompare(a.scheduled_start_time))
      .map((s) => ({
        ...s,
        participants: this.syncEnrolledParticipants(s),
      }));
  }

  public getOnlineSessionById(sessionId: string): OnlineClassSession | undefined {
    const session = (this.data.online_sessions || []).find((s) => s.session_id === sessionId);
    if (!session) return undefined;
    session.participants = this.syncEnrolledParticipants(session);
    return session;
  }

  public createOnlineSession(params: {
    course_id: string;
    lecturer_id: string;
    title: string;
    platform: OnlinePlatform;
    meeting_url: string;
    meet_space_name?: string;
    meet_code?: string;
    attendance_date: string;
    session_period: SessionPeriod;
    scheduled_start_time: string;
    grace_minutes: number;
    status?: OnlineSessionStatus;
  }): OnlineClassSession {
    if (!this.data.online_sessions) this.data.online_sessions = [];
    const enrolled = this.getStudentsInCourse(params.course_id);
    const now = new Date().toISOString();

    const participants: OnlineParticipantRecord[] = enrolled.map((student) => ({
      student_id: student.user_id,
      matric_no: student.matric_no,
      full_name: student.full_name,
      email: student.email,
      joined_at: null,
      minutes_offset: null,
      is_late_by_join_time: false,
      marked_status: null,
    }));

    const session: OnlineClassSession = {
      session_id: 'onl_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      course_id: params.course_id,
      lecturer_id: params.lecturer_id,
      title: params.title.trim(),
      platform: params.platform,
      meeting_url: params.meeting_url.trim(),
      meet_space_name: params.meet_space_name,
      meet_code: params.meet_code,
      attendance_date: params.attendance_date,
      session_period: params.session_period,
      scheduled_start_time: params.scheduled_start_time,
      grace_minutes: Math.max(0, Math.min(120, Number(params.grace_minutes) || 15)),
      status: params.status || 'Live',
      attendance_committed: false,
      participants,
      created_at: now,
      updated_at: now,
    };

    this.data.online_sessions.unshift(session);
    this.save();
    return session;
  }

  public updateOnlineSessionStatus(sessionId: string, status: OnlineSessionStatus): OnlineClassSession {
    const session = (this.data.online_sessions || []).find((s) => s.session_id === sessionId);
    if (!session) throw new Error('Online class session not found');
    session.status = status;
    session.updated_at = new Date().toISOString();
    this.save();
    return this.getOnlineSessionById(sessionId)!;
  }

  public recordOnlineJoin(
    sessionId: string,
    studentId: string,
    joinedAtIso: string,
    detectedVia: OnlineJoinSource,
    platformJoinedEmail?: string
  ): { session: OnlineClassSession; participant: OnlineParticipantRecord } {
    const session = (this.data.online_sessions || []).find((s) => s.session_id === sessionId);
    if (!session) throw new Error('Online class session not found');

    session.participants = this.syncEnrolledParticipants(session);
    const participant = session.participants.find((p) => p.student_id === studentId);
    if (!participant) {
      throw new Error('Student is not enrolled in this course');
    }

    // Keep earliest join timestamp if already recorded, unless updating from Google Meet Sync
    const incomingTime = new Date(joinedAtIso).getTime();
    const existingTime = participant.joined_at ? new Date(participant.joined_at).getTime() : null;

    if (!existingTime || detectedVia === 'Google Meet Sync' || incomingTime < existingTime) {
      participant.joined_at = new Date(incomingTime).toISOString();
      participant.detected_via = detectedVia;
    }
    if (platformJoinedEmail) {
      participant.platform_joined_email = platformJoinedEmail;
    }

    const scheduledMs = new Date(session.scheduled_start_time).getTime();
    const effectiveJoinMs = new Date(participant.joined_at!).getTime();
    const offsetMinutes = Math.round((effectiveJoinMs - scheduledMs) / 60000);
    participant.minutes_offset = offsetMinutes;
    participant.is_late_by_join_time = offsetMinutes > session.grace_minutes;

    session.updated_at = new Date().toISOString();
    this.save();
    return { session: this.getOnlineSessionById(sessionId)!, participant };
  }

  public markOnlineParticipants(
    sessionId: string,
    updates: Array<{ student_id: string; status: AttendanceStatus }>
  ): OnlineClassSession {
    const session = (this.data.online_sessions || []).find((s) => s.session_id === sessionId);
    if (!session) throw new Error('Online class session not found');

    session.participants = this.syncEnrolledParticipants(session);
    const updateMap = new Map(updates.map((u) => [u.student_id, u.status]));

    for (const p of session.participants) {
      const nextStatus = updateMap.get(p.student_id);
      if (nextStatus) {
        p.marked_status = nextStatus;
      }
    }

    session.updated_at = new Date().toISOString();
    this.save();
    return this.getOnlineSessionById(sessionId)!;
  }

  public markOnlineSessionCommitted(sessionId: string): OnlineClassSession {
    const session = (this.data.online_sessions || []).find((s) => s.session_id === sessionId);
    if (!session) throw new Error('Online class session not found');
    session.attendance_committed = true;
    session.committed_at = new Date().toISOString();
    session.updated_at = new Date().toISOString();
    this.save();
    return this.getOnlineSessionById(sessionId)!;
  }

  // --- Password Reset Tokens ---
  public createPasswordResetToken(userId: string): string {
    const token = Math.random().toString(36).substring(2) + Date.now().toString(36);
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
    this.data.password_reset_tokens.push({
      token_id: 'tok_' + Math.random().toString(36).substring(2, 9),
      user_id: userId,
      token,
      expires_at: expires,
      used: false,
    });
    this.save();
    return token;
  }

  public verifyPasswordResetToken(token: string): PasswordResetToken | null {
    const t = this.data.password_reset_tokens.find(
      (tok) => tok.token === token && !tok.used && new Date(tok.expires_at) > new Date()
    );
    return t || null;
  }

  public consumePasswordResetToken(token: string): boolean {
    const t = this.data.password_reset_tokens.find((tok) => tok.token === token);
    if (!t) return false;
    t.used = true;
    this.save();
    return true;
  }

  // --- Audit Logs ---
  public addAuditLog(log: Omit<AuditLog, 'log_id' | 'timestamp'>): AuditLog {
    const newLog: AuditLog = {
      ...log,
      log_id: 'log_' + Math.random().toString(36).substring(2, 10),
      timestamp: new Date().toISOString(),
    };
    this.data.audit_logs.unshift(newLog);
    // keep latest 1000 logs
    if (this.data.audit_logs.length > 1000) {
      this.data.audit_logs = this.data.audit_logs.slice(0, 1000);
    }
    this.save();
    return newLog;
  }

  public getAuditLogs(limit = 100): AuditLog[] {
    return this.data.audit_logs.slice(0, limit);
  }
}

export const db = new Database();
