import { Router, Response } from 'express';
import { db } from '../db/database';
import { AuthRequest, requireAuth, requireRole, logAudit } from '../middleware/auth';
import { broadcastEvent } from '../realtime';
import { AttendanceStatus, OnlineClassSession, OnlinePlatform, OnlineSessionStatus, SessionPeriod } from '../db/types';

const router = Router();

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function enrichSession(session: OnlineClassSession) {
  const course = db.getCourseById(session.course_id);
  const lecturer = db.getUserById(session.lecturer_id);
  return {
    ...session,
    course_code: course?.course_code || 'N/A',
    course_title: course?.course_title || 'N/A',
    lecturer_name: lecturer?.full_name || 'Unassigned',
  };
}

function extractMeetCode(urlOrCode: string): string | null {
  const trimmed = urlOrCode.trim();
  const match = trimmed.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  if (match) return match[1].toLowerCase();
  if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

// GET /api/online-classes - List online class sessions filtered by role
router.get('/', requireAuth, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const { course_id } = req.query as Record<string, string>;

  let sessions: OnlineClassSession[] = [];
  if (user.role === 'admin') {
    sessions = db.getOnlineSessions(course_id ? { course_id } : undefined);
  } else if (user.role === 'lecturer') {
    sessions = db.getOnlineSessions({ lecturer_id: user.user_id, course_id });
  } else {
    sessions = db.getOnlineSessions({ student_id: user.user_id, course_id });
  }

  const enriched = sessions.map((s) => {
    const base = enrichSession(s);
    if (user.role === 'student') {
      const myPart = s.participants.find((p) => p.student_id === user.user_id) || null;
      return {
        ...base,
        // Students only see their own participation details, not other students' emails/marks
        participants: [],
        my_participation: myPart,
      };
    }
    return base;
  });

  return res.json({ success: true, sessions: enriched });
});

// POST /api/online-classes - Create/schedule an online class session (Zoom, Google Meet URL, or Other)
router.post('/', requireRole(['admin', 'lecturer']), (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const {
    course_id,
    title,
    platform,
    meeting_url,
    meet_space_name,
    meet_code,
    attendance_date,
    session_period,
    scheduled_start_time,
    grace_minutes,
    status,
  } = req.body;

  if (!course_id || !title || !platform || !meeting_url || !attendance_date || !session_period || !scheduled_start_time) {
    return res.status(400).json({
      success: false,
      message: 'Course, class title, platform, meeting URL, date, session period, and start time are required',
    });
  }

  if (!['Google Meet', 'Zoom', 'Other'].includes(platform)) {
    return res.status(400).json({ success: false, message: 'Platform must be Google Meet, Zoom, or Other' });
  }

  if (!isSafeHttpUrl(meeting_url)) {
    return res.status(400).json({ success: false, message: 'Meeting URL must be a valid http:// or https:// link' });
  }

  const course = db.getCourseById(course_id);
  if (!course) {
    return res.status(404).json({ success: false, message: 'Course not found' });
  }

  if (user.role === 'lecturer' && course.lecturer_id !== user.user_id) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You can only schedule online classes for courses assigned to you',
    });
  }

  const resolvedCode = meet_code || (platform === 'Google Meet' ? extractMeetCode(meeting_url) || undefined : undefined);

  const created = db.createOnlineSession({
    course_id,
    lecturer_id: course.lecturer_id || user.user_id,
    title,
    platform: platform as OnlinePlatform,
    meeting_url,
    meet_space_name,
    meet_code: resolvedCode,
    attendance_date,
    session_period: session_period as SessionPeriod,
    scheduled_start_time,
    grace_minutes: Number(grace_minutes ?? 15),
    status: (status as OnlineSessionStatus) || 'Live',
  });

  const payload = enrichSession(created);
  logAudit(req, 'ONLINE_CLASS_CREATED', `Created ${platform} session "${created.title}" for ${course.course_code}`);
  broadcastEvent('online_session:created', { session: payload }, { courseId: course_id });

  return res.status(201).json({
    success: true,
    message: `Online class session "${created.title}" created and students notified in real time.`,
    session: payload,
  });
});

// POST /api/online-classes/meet/create-space - Create real Google Meet Space via Meet API v2
router.post('/meet/create-space', requireRole(['admin', 'lecturer']), async (req: AuthRequest, res: Response) => {
  const googleToken = req.body?.google_access_token || req.header('X-Google-Access-Token');
  if (!googleToken) {
    return res.status(401).json({
      success: false,
      message: 'Google Meet authorization token missing. Please sign in with Google again.',
    });
  }

  try {
    const meetRes = await fetch('https://meet.googleapis.com/v2/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${googleToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    const meetData: any = await meetRes.json().catch(() => ({}));
    if (!meetRes.ok) {
      const apiMsg = meetData?.error?.message || `Google Meet API returned status ${meetRes.status}`;
      return res.status(meetRes.status).json({
        success: false,
        message: `Google Meet API error: ${apiMsg}`,
      });
    }

    // If course details are provided, persist the session immediately
    const { course_id, title, attendance_date, session_period, scheduled_start_time, grace_minutes } = req.body || {};
    if (course_id && title && attendance_date && session_period && scheduled_start_time) {
      const course = db.getCourseById(course_id);
      if (!course) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      if (req.user!.role === 'lecturer' && course.lecturer_id !== req.user!.user_id) {
        return res.status(403).json({ success: false, message: 'Forbidden: Course is not assigned to you' });
      }

      const created = db.createOnlineSession({
        course_id,
        lecturer_id: course.lecturer_id || req.user!.user_id,
        title,
        platform: 'Google Meet',
        meeting_url: meetData.meetingUri,
        meet_space_name: meetData.name,
        meet_code: meetData.meetingCode,
        attendance_date,
        session_period: session_period as SessionPeriod,
        scheduled_start_time,
        grace_minutes: Number(grace_minutes ?? 15),
        status: 'Live',
      });

      const payload = enrichSession(created);
      logAudit(req, 'GOOGLE_MEET_SPACE_CREATED', `Created Google Meet space ${meetData.meetingCode} for ${course.course_code}`);
      broadcastEvent('online_session:created', { session: payload }, { courseId: course_id });

      return res.status(201).json({
        success: true,
        message: `Google Meet room (${meetData.meetingCode}) created and published to students.`,
        space: meetData,
        session: payload,
      });
    }

    return res.json({
      success: true,
      space: meetData,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to communicate with Google Meet API',
    });
  }
});

// POST /api/online-classes/:id/sync-meet - Pull live/recorded participants & join times from Google Meet API v2
router.post('/:id/sync-meet', requireRole(['admin', 'lecturer']), async (req: AuthRequest, res: Response) => {
  const session = db.getOnlineSessionById(req.params.id);
  if (!session) return res.status(404).json({ success: false, message: 'Online class session not found' });

  const course = db.getCourseById(session.course_id);
  if (req.user!.role === 'lecturer' && course?.lecturer_id !== req.user!.user_id) {
    return res.status(403).json({ success: false, message: 'Forbidden: Course not assigned to you' });
  }

  // Allow either client-fetched Google Meet participants (direct browser OAuth call) OR token-based server lookup
  let meetParticipants: any[] = Array.isArray(req.body?.meet_participants) ? req.body.meet_participants : [];
  const googleToken = req.body?.google_access_token || req.header('X-Google-Access-Token');

  if (!Array.isArray(req.body?.meet_participants) && !googleToken) {
    return res.status(401).json({
      success: false,
      message: 'Google Meet authorization required. Please sign in with Google first.',
    });
  }

  try {
    if (!Array.isArray(req.body?.meet_participants)) {
      let spaceName = session.meet_space_name;
      if (!spaceName) {
        const code = session.meet_code || extractMeetCode(session.meeting_url);
        if (!code) {
          return res.status(400).json({
            success: false,
            message: 'This session does not have a recognizable Google Meet space or meeting code.',
          });
        }
        const spaceLookup = await fetch(`https://meet.googleapis.com/v2/spaces/${encodeURIComponent(code)}`, {
          headers: { Authorization: `Bearer ${googleToken}` },
        });
        const spaceData: any = await spaceLookup.json().catch(() => ({}));
        if (!spaceLookup.ok || !spaceData.name) {
          return res.status(spaceLookup.status || 400).json({
            success: false,
            message: spaceData?.error?.message || 'Unable to resolve Google Meet space from meeting link.',
          });
        }
        spaceName = spaceData.name;
      }

      // List conferenceRecords for this space
      const filter = encodeURIComponent(`space.name="${spaceName}"`);
      const confRes = await fetch(`https://meet.googleapis.com/v2/conferenceRecords?filter=${filter}`, {
        headers: { Authorization: `Bearer ${googleToken}` },
      });
      const confData: any = await confRes.json().catch(() => ({}));
      if (!confRes.ok) {
        return res.status(confRes.status).json({
          success: false,
          message: confData?.error?.message || 'Failed to read conference records from Google Meet API',
        });
      }

      const records: any[] = confData.conferenceRecords || [];
      if (records.length === 0) {
        return res.json({
          success: true,
          matched_count: 0,
          unmatched_participants: [],
          session: enrichSession(session),
          message: 'No active or completed Google Meet conference sessions found yet for this space. Students who join via the portal will also appear live.',
        });
      }

      // Pick most recent conference record
      records.sort((a, b) => String(b.startTime || '').localeCompare(String(a.startTime || '')));
      const latestConf = records[0];

      const partRes = await fetch(`https://meet.googleapis.com/v2/${latestConf.name}/participants?pageSize=100`, {
        headers: { Authorization: `Bearer ${googleToken}` },
      });
      const partData: any = await partRes.json().catch(() => ({}));
      if (!partRes.ok) {
        return res.status(partRes.status).json({
          success: false,
          message: partData?.error?.message || 'Failed to retrieve Google Meet participants',
        });
      }

      meetParticipants = partData.participants || [];
    }

    const enrolledStudents = db.getStudentsInCourse(session.course_id);
    let matchedCount = 0;
    const unmatched: Array<{ displayName: string; earliestStartTime?: string }> = [];

    for (const mp of meetParticipants) {
      let joinTime = mp.earliestStartTime as string | undefined;
      if (!joinTime && mp.name && googleToken) {
        try {
          const psRes = await fetch(`https://meet.googleapis.com/v2/${mp.name}/participantSessions?pageSize=10`, {
            headers: { Authorization: `Bearer ${googleToken}` },
          });
          if (psRes.ok) {
            const psData: any = await psRes.json();
            const firstSession = (psData.participantSessions || [])[0];
            if (firstSession?.startTime) joinTime = firstSession.startTime;
          }
        } catch {
          // Ignore secondary lookup failures
        }
      }

      const displayName: string =
        mp.signedinUser?.displayName || mp.anonymousUser?.displayName || mp.phoneUser?.displayName || '';
      const cleanName = displayName.trim().toLowerCase();

      const matchedStudent = enrolledStudents.find((stu) => {
        if (!cleanName) return false;
        const fullMatch = stu.full_name.trim().toLowerCase() === cleanName;
        const emailMatch = stu.email.trim().toLowerCase() === cleanName;
        const matricMatch = stu.matric_no ? cleanName.includes(stu.matric_no.trim().toLowerCase()) : false;
        return fullMatch || emailMatch || matricMatch;
      });

      if (matchedStudent && joinTime) {
        db.recordOnlineJoin(session.session_id, matchedStudent.user_id, joinTime, 'Google Meet Sync', displayName);
        matchedCount += 1;
      } else if (displayName) {
        unmatched.push({ displayName, earliestStartTime: joinTime });
      }
    }

    const updatedSession = enrichSession(db.getOnlineSessionById(session.session_id)!);
    broadcastEvent('online_session:updated', { session: updatedSession }, { courseId: session.course_id });

    return res.json({
      success: true,
      matched_count: matchedCount,
      total_meet_participants: meetParticipants.length,
      unmatched_participants: unmatched,
      session: updatedSession,
      message:
        matchedCount > 0
          ? `Synced ${matchedCount} student join timestamp(s) from Google Meet.`
          : `Found ${meetParticipants.length} Google Meet participant(s). Match by exact full name or ask students to click "Join Class" in the portal to link their matric record automatically.`,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Error syncing participants from Google Meet',
    });
  }
});

// PATCH /api/online-classes/:id/status - Update session lifecycle status
router.patch('/:id/status', requireRole(['admin', 'lecturer']), (req: AuthRequest, res: Response) => {
  const session = db.getOnlineSessionById(req.params.id);
  if (!session) return res.status(404).json({ success: false, message: 'Online class session not found' });

  const course = db.getCourseById(session.course_id);
  if (req.user!.role === 'lecturer' && course?.lecturer_id !== req.user!.user_id) {
    return res.status(403).json({ success: false, message: 'Forbidden: Course not assigned to you' });
  }

  const { status } = req.body;
  if (!['Scheduled', 'Live', 'Ended'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid session status' });
  }

  const updated = enrichSession(db.updateOnlineSessionStatus(session.session_id, status as OnlineSessionStatus));
  broadcastEvent('online_session:updated', { session: updated }, { courseId: session.course_id });

  return res.json({
    success: true,
    message: `Session status updated to ${status}`,
    session: updated,
  });
});

// POST /api/online-classes/:id/join - Student clicks Join Online Class -> records real-time server timestamp & alerts lecturer
router.post('/:id/join', requireRole(['student']), (req: AuthRequest, res: Response) => {
  const session = db.getOnlineSessionById(req.params.id);
  if (!session) return res.status(404).json({ success: false, message: 'Online class session not found' });

  if (session.status === 'Ended') {
    return res.status(400).json({ success: false, message: 'This online class session has already ended.' });
  }

  try {
    const joinedAt = new Date().toISOString();
    const { session: updated, participant } = db.recordOnlineJoin(
      session.session_id,
      req.user!.user_id,
      joinedAt,
      'Student Portal Join',
      req.user!.email
    );

    const enriched = enrichSession(updated);
    logAudit(
      req,
      'ONLINE_CLASS_JOINED',
      `Student ${req.user!.full_name} (${req.user!.matric_no || req.user!.username}) joined ${enriched.course_code} ${session.platform} session at ${joinedAt}`
    );

    broadcastEvent(
      'online_session:participant_joined',
      {
        session_id: session.session_id,
        course_id: session.course_id,
        participant,
        session: enriched,
      },
      { courseId: session.course_id }
    );

    return res.json({
      success: true,
      message: participant.is_late_by_join_time
        ? `Join time recorded (${participant.minutes_offset} min after start — flagged late for lecturer review).`
        : 'Join time recorded punctually. Opening class room link.',
      participant,
      meeting_url: session.meeting_url,
    });
  } catch (err: any) {
    return res.status(403).json({ success: false, message: err.message });
  }
});

// PATCH /api/online-classes/:id/mark - Lecturer decides/marks student attendance statuses in online session
router.patch('/:id/mark', requireRole(['admin', 'lecturer']), (req: AuthRequest, res: Response) => {
  const session = db.getOnlineSessionById(req.params.id);
  if (!session) return res.status(404).json({ success: false, message: 'Online class session not found' });

  const course = db.getCourseById(session.course_id);
  if (req.user!.role === 'lecturer' && course?.lecturer_id !== req.user!.user_id) {
    return res.status(403).json({ success: false, message: 'Forbidden: Course not assigned to you' });
  }

  const { student_id, status, records } = req.body;
  const validStatuses: AttendanceStatus[] = ['Present', 'Late', 'Absent'];

  let updates: Array<{ student_id: string; status: AttendanceStatus }> = [];
  if (Array.isArray(records)) {
    for (const r of records) {
      if (!r.student_id || !validStatuses.includes(r.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status in batch mark request' });
      }
    }
    updates = records;
  } else if (student_id && validStatuses.includes(status)) {
    updates = [{ student_id, status }];
  } else {
    return res.status(400).json({ success: false, message: 'Provide student_id + status or records array' });
  }

  const updated = enrichSession(db.markOnlineParticipants(session.session_id, updates));
  broadcastEvent('online_session:participant_marked', { session: updated }, { courseId: session.course_id });

  return res.json({
    success: true,
    session: updated,
  });
});

// POST /api/online-classes/:id/commit - Commit online session attendance into official attendance records
router.post('/:id/commit', requireRole(['admin', 'lecturer']), (req: AuthRequest, res: Response) => {
  const session = db.getOnlineSessionById(req.params.id);
  if (!session) return res.status(404).json({ success: false, message: 'Online class session not found' });

  const course = db.getCourseById(session.course_id);
  if (!course) return res.status(404).json({ success: false, message: 'Course not found' });

  if (req.user!.role === 'lecturer' && course.lecturer_id !== req.user!.user_id) {
    return res.status(403).json({ success: false, message: 'Forbidden: Course not assigned to you' });
  }

  const overrideRecords: Array<{ student_id: string; status: AttendanceStatus }> | undefined = req.body?.records;
  if (Array.isArray(overrideRecords) && overrideRecords.length > 0) {
    db.markOnlineParticipants(session.session_id, overrideRecords);
  }

  const refreshed = db.getOnlineSessionById(session.session_id)!;
  const finalRecords = refreshed.participants.map((p) => {
    let resolvedStatus: AttendanceStatus = p.marked_status || 'Absent';
    if (!p.marked_status && p.joined_at) {
      resolvedStatus = p.is_late_by_join_time ? 'Late' : 'Present';
    }
    return {
      student_id: p.student_id,
      status: resolvedStatus,
    };
  });

  if (finalRecords.length === 0) {
    return res.status(400).json({ success: false, message: 'No enrolled students to record attendance for' });
  }

  // Persist marks on participants + commit to official attendance table
  db.markOnlineParticipants(session.session_id, finalRecords);
  const result = db.submitAttendanceTransaction({
    course_id: session.course_id,
    attendance_date: session.attendance_date,
    session_period: session.session_period,
    recorded_by: req.user!.user_id,
    records: finalRecords,
    is_update: true,
  });
  const committedSession = enrichSession(db.markOnlineSessionCommitted(session.session_id));

  logAudit(
    req,
    'ONLINE_ATTENDANCE_COMMITTED',
    `Committed ${session.platform} online attendance for ${course.course_code} (${session.attendance_date}, ${session.session_period}) - ${result.count} students`
  );

  broadcastEvent(
    'attendance:updated',
    {
      course_id: session.course_id,
      course_code: course.course_code,
      attendance_date: session.attendance_date,
      session_period: session.session_period,
      source: 'online_class',
    },
    { courseId: session.course_id }
  );
  broadcastEvent('online_session:updated', { session: committedSession }, { courseId: session.course_id });

  return res.json({
    success: true,
    message: `Official attendance committed for ${result.count} student(s) in ${course.course_code}.`,
    records_count: result.count,
    session: committedSession,
  });
});

export default router;
