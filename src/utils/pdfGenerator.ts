import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CourseReportMeta, CourseReportStudent } from '../types';

export interface InstitutionalReportSummary {
  generated_at: string;
  institution: string;
  total_students: number;
  total_lecturers: number;
  total_courses: number;
  total_records: number;
  present_percentage: number;
  late_percentage: number;
  absent_percentage: number;
  overall_attendance_rate: number;
}

export interface InstitutionalReportCourse {
  course_id: string;
  course_code: string;
  course_title: string;
  department: string;
  lecturer_name: string;
  enrolled_count: number;
  classes_held: number;
  total_records: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  attendance_rate: number;
}

export interface InstitutionalFilterState {
  department?: string;
  startDate?: string;
  endDate?: string;
  compliance?: string;
  search?: string;
}

export interface CourseFilterState {
  startDate?: string;
  endDate?: string;
  standing?: string;
  search?: string;
}

/**
 * Generates and triggers download of a professional Institutional Attendance Audit PDF
 * strictly formatted according to current filter state.
 */
export function generateInstitutionalReportPDF(
  summary: InstitutionalReportSummary,
  courses: InstitutionalReportCourse[],
  filters?: InstitutionalFilterState
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Top Institutional Dark Green Banner
  doc.setFillColor(2, 44, 34);
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Accent Emerald Green Stripe
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 24, pageWidth, 1.5, 'F');

  // Institution Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text((summary.institution || 'CLOUD-BASED ATTENDANCE MANAGEMENT SYSTEM').toUpperCase(), 14, 11);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'OFFICE OF ACADEMIC AFFAIRS & REGISTRY • OFFICIAL INSTITUTIONAL ATTENDANCE AUDIT & COMPLIANCE REPORT',
    14,
    18
  );

  // Build filter description text
  const filterParts: string[] = [];
  if (filters?.department) filterParts.push(`Dept: ${filters.department}`);
  else filterParts.push('Dept: All Departments');

  if (filters?.startDate || filters?.endDate) {
    filterParts.push(`Date Range: ${filters.startDate || 'Start'} to ${filters.endDate || 'End'}`);
  }
  if (filters?.compliance && filters.compliance !== 'all') {
    filterParts.push(`Status: ${filters.compliance}`);
  }
  if (filters?.search) {
    filterParts.push(`Search: "${filters.search}"`);
  }

  const filterString = filterParts.join('  |  ');

  // Subheader / Report Meta Block
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8);
  const genDate = new Date(summary.generated_at).toLocaleString();
  doc.text(`Generated: ${genDate}  |  Session: 2025/2026 (First Semester)`, 14, 30);
  doc.setFont('helvetica', 'bold');
  doc.text(`Active Filter State: ${filterString}`, 14, 34.5);

  const filteredCoursesCount = courses.length;
  const filteredTotalPresent = courses.reduce((acc, c) => acc + c.present_count, 0);
  const filteredTotalLate = courses.reduce((acc, c) => acc + c.late_count, 0);
  const filteredTotalAbsent = courses.reduce((acc, c) => acc + c.absent_count, 0);
  const filteredAvgRate =
    filteredCoursesCount > 0
      ? Math.round(
          (courses.reduce((acc, c) => acc + c.attendance_rate, 0) / filteredCoursesCount) * 10
        ) / 10
      : 0;

  // KPI Summary Boxes
  const kpiY = 38;
  const kpiBoxWidth = (pageWidth - 28 - 15) / 4;
  const kpiBoxHeight = 15;

  const kpis = [
    {
      label: 'Filtered Avg Rate',
      value: `${filteredAvgRate}%`,
      sub: `${filteredCoursesCount} matching courses`,
    },
    {
      label: 'On-Time Present',
      value: `${summary.present_percentage}%`,
      sub: `${filteredTotalPresent} present marks`,
    },
    {
      label: 'Late Arrivals',
      value: `${summary.late_percentage}%`,
      sub: `${filteredTotalLate} late entries`,
    },
    {
      label: 'Absenteeism',
      value: `${summary.absent_percentage}%`,
      sub: `${filteredTotalAbsent} unexcused missed`,
    },
  ];

  kpis.forEach((kpi, i) => {
    const x = 14 + i * (kpiBoxWidth + 5);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, kpiY, kpiBoxWidth, kpiBoxHeight, 1.5, 1.5, 'FD');

    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label.toUpperCase(), x + 3.5, kpiY + 4.5);

    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 78, 59);
    doc.text(kpi.value, x + 3.5, kpiY + 10);

    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(kpi.sub, x + 3.5, kpiY + 13.5);
  });

  // Table Data Preparation
  const tableRows = courses.map((c, index) => [
    (index + 1).toString(),
    c.course_code,
    c.course_title,
    c.department,
    c.lecturer_name,
    c.enrolled_count.toString(),
    c.classes_held.toString(),
    c.present_count.toString(),
    c.late_count.toString(),
    c.absent_count.toString(),
    `${c.attendance_rate}%`,
    c.attendance_rate >= 75 ? 'Optimal' : 'Low Warning',
  ]);

  autoTable(doc, {
    startY: 57,
    head: [
      [
        '#',
        'Code',
        'Course Title',
        'Department',
        'Assigned Lecturer',
        'Enrolled',
        'Held',
        'Present',
        'Late',
        'Absent',
        'Rate',
        'Compliance',
      ],
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [2, 44, 34],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { fontStyle: 'bold', cellWidth: 18 },
      2: { cellWidth: 46 },
      3: { cellWidth: 36 },
      4: { cellWidth: 36 },
      5: { halign: 'center', cellWidth: 16 },
      6: { halign: 'center', cellWidth: 14 },
      7: { halign: 'center', cellWidth: 15 },
      8: { halign: 'center', cellWidth: 14 },
      9: { halign: 'center', cellWidth: 14 },
      10: { halign: 'right', fontStyle: 'bold', cellWidth: 16 },
      11: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 11) {
        if (data.cell.raw === 'Optimal') {
          data.cell.styles.textColor = [16, 185, 129];
        } else {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
      if (data.section === 'body' && data.column.index === 10) {
        const rateVal = parseFloat(String(data.cell.raw));
        if (rateVal >= 75) {
          data.cell.styles.textColor = [5, 150, 105];
        } else {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 8;
  const footerY = Math.min(finalY, pageHeight - 32);

  if (footerY + 24 < pageHeight) {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);

    doc.line(14, footerY + 16, 75, footerY + 16);
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('HOD / Dean of Academic Affairs', 14, footerY + 20);

    doc.line(pageWidth - 75, footerY + 16, pageWidth - 14, footerY + 16);
    doc.text('Institutional Registrar / Stamp & Date', pageWidth - 75, footerY + 20);
  }

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Official computer-generated institutional document from Cloud-Based Attendance Management System. Generated on ${new Date().toUTCString()}.`,
    14,
    pageHeight - 6
  );
  doc.text(
    `Page ${doc.getNumberOfPages()}`,
    pageWidth - 24,
    pageHeight - 6
  );

  const deptTag = filters?.department ? filters.department.replace(/\s+/g, '_') : 'All';
  const cleanFilename = `Institutional_Attendance_Report_${deptTag}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(cleanFilename);
}

/**
 * Generates and triggers download of a professional Course Attendance Register & Report PDF
 * strictly formatted according to current filter state.
 */
export function generateCourseAttendanceReportPDF(
  meta: CourseReportMeta,
  students: CourseReportStudent[],
  filters?: CourseFilterState
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header Dark Green Bar
  doc.setFillColor(2, 44, 34);
  doc.rect(0, 0, pageWidth, 25, 'F');

  // Accent Emerald Green Stripe
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 25, pageWidth, 1.5, 'F');

  // Header Text
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(meta.institution.toUpperCase(), 14, 11);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('OFFICIAL COURSE ATTENDANCE REGISTER & COMPLIANCE REPORT', 14, 18);

  // Course Details Banner
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`${meta.course_code}: ${meta.course_title}`, 14, 32);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Lecturer: ${meta.lecturer_name}  |  Department: ${meta.department}  |  Credit Units: ${meta.credit_unit}`,
    14,
    37
  );
  doc.text(
    `Academic Session: ${meta.session}  |  Semester: ${meta.semester}  |  Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`,
    14,
    41.5
  );

  // Build filter state text
  const filterParts: string[] = [];
  if (filters?.startDate || filters?.endDate) {
    filterParts.push(`Date Range: ${filters.startDate || 'Start'} to ${filters.endDate || 'End'}`);
  } else {
    filterParts.push('Date: Full Semester (All Recorded Classes)');
  }

  if (filters?.standing && filters.standing !== 'all') {
    filterParts.push(`Standing: ${filters.standing}`);
  }
  if (filters?.search) {
    filterParts.push(`Search: "${filters.search}"`);
  }

  const filterString = filterParts.join('  |  ');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text(`Active Filter State: ${filterString}`, 14, 46);

  const filteredStudentsCount = students.length;
  const filteredCompliant = students.filter((s) => s.standing === 'Compliant').length;
  const filteredAtRisk = students.filter((s) => s.standing !== 'Compliant').length;
  const filteredAvgAttendance =
    filteredStudentsCount > 0
      ? Math.round(
          (students.reduce((acc, s) => acc + s.percentage, 0) / filteredStudentsCount) * 10
        ) / 10
      : 0;

  const kpiY = 49.5;
  const kpiWidth = (pageWidth - 28 - 9) / 4;
  const kpiHeight = 14;

  const kpis = [
    { label: 'Lectures Held', val: meta.total_classes_held.toString(), sub: 'In reporting scope' },
    {
      label: 'Filtered Avg',
      val: `${filteredAvgAttendance}%`,
      sub: `Req. ${meta.min_required_percentage}%`,
    },
    {
      label: 'Policy Compliant',
      val: `${filteredCompliant}/${filteredStudentsCount}`,
      sub: `Met ${meta.min_required_percentage}% benchmark`,
    },
    {
      label: 'Below Benchmark',
      val: filteredAtRisk.toString(),
      sub: 'Requires follow-up',
    },
  ];

  kpis.forEach((kpi, i) => {
    const x = 14 + i * (kpiWidth + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, kpiY, kpiWidth, kpiHeight, 1.5, 1.5, 'FD');

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label.toUpperCase(), x + 3, kpiY + 4);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 78, 59);
    doc.text(kpi.val, x + 3, kpiY + 9);

    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(kpi.sub, x + 3, kpiY + 12.5);
  });

  // Table Data
  const tableRows = students.map((s, idx) => [
    (idx + 1).toString(),
    s.matric_no,
    s.full_name,
    s.department,
    s.total_recorded.toString(),
    s.present_count.toString(),
    s.late_count.toString(),
    s.absent_count.toString(),
    `${s.percentage}%`,
    s.standing,
  ]);

  autoTable(doc, {
    startY: 67,
    head: [['#', 'Matric No', 'Student Name', 'Department', 'Total', 'Present', 'Late', 'Absent', 'Rate', 'Standing']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [2, 44, 34],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { fontStyle: 'bold', cellWidth: 24 },
      2: { cellWidth: 36 },
      3: { cellWidth: 32 },
      4: { halign: 'center', cellWidth: 12 },
      5: { halign: 'center', cellWidth: 13 },
      6: { halign: 'center', cellWidth: 12 },
      7: { halign: 'center', cellWidth: 12 },
      8: { halign: 'right', fontStyle: 'bold', cellWidth: 14 },
      9: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 9) {
        if (data.cell.raw === 'Compliant') {
          data.cell.styles.textColor = [16, 185, 129];
        } else if (data.cell.raw === 'Warning') {
          data.cell.styles.textColor = [217, 119, 6];
        } else {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
      if (data.section === 'body' && data.column.index === 8) {
        const pct = parseFloat(String(data.cell.raw));
        if (pct >= meta.min_required_percentage) {
          data.cell.styles.textColor = [5, 150, 105];
        } else {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 8;
  const footerY = Math.min(finalY, pageHeight - 30);

  if (footerY + 20 < pageHeight) {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);

    doc.line(14, footerY + 14, 65, footerY + 14);
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('Course Lecturer Signature & Date', 14, footerY + 18);

    doc.line(pageWidth - 65, footerY + 14, pageWidth - 14, footerY + 14);
    doc.text('Head of Department Stamp & Approval', pageWidth - 65, footerY + 18);
  }

  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Official computer-generated course attendance report from Cloud-Based Attendance Management System. Minimum attendance benchmark: ${meta.min_required_percentage}%.`,
    14,
    pageHeight - 6
  );
  doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - 20, pageHeight - 6);

  const cleanFilename = `${meta.course_code}_Attendance_Report_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(cleanFilename);
}

