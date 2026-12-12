import { Router } from "express";
import {
  addFlash,
  paginate,
  requireAuth,
  requireRoles,
  type RequestWithAuth,
} from "../helpers";
import {
  allocId,
  computeGrade,
  getActiveAcademicYear,
  getUserPermissions,
  isoDate,
  store,
  userDisplayName,
} from "../store";

export const attendanceAcademicsRouter = Router();

const STUDENT_ATT_STATUSES: Array<[string, string]> = [
  ["PRESENT", "Present"],
  ["ABSENT", "Absent"],
  ["LATE", "Late"],
  ["EXCUSED", "Excused"],
];

const STAFF_ATT_STATUSES: Array<[string, string]> = [
  ["PRESENT", "Present"],
  ["ABSENT", "Absent"],
  ["LATE", "Late"],
  ["ON_LEAVE", "On Leave"],
];

const DAYS_OF_WEEK: Array<["MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT", string]> = [
  ["MON", "Monday"],
  ["TUE", "Tuesday"],
  ["WED", "Wednesday"],
  ["THU", "Thursday"],
  ["FRI", "Friday"],
  ["SAT", "Saturday"],
];

attendanceAcademicsRouter.get(
  "/attendance/students/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "RECEPTIONIST"),
  (req, res) => {
    const user = (req as RequestWithAuth).currentUser!;
    const selected_date = String(req.query.date || isoDate(new Date()));
    const classrooms = store.classrooms;
    const classroom_id = String(req.query.classroom || (classrooms[0]?.id ?? ""));
    const sections = store.sections.filter((s) => String(s.classroom_id) === classroom_id);
    let section_id = String(req.query.section || "");
    if (!sections.some((s) => String(s.id) === section_id)) {
      section_id = sections[0] ? String(sections[0].id) : "";
    }

    const students =
      classroom_id && section_id
        ? store.students
            .filter(
              (s) =>
                String(s.classroom_id) === classroom_id &&
                String(s.section_id) === section_id &&
                s.status === "ACTIVE"
            )
            .sort((a, b) => a.roll_number.localeCompare(b.roll_number) || a.full_name.localeCompare(b.full_name))
        : [];

    const existingMap = new Map(
      store.studentAttendance
        .filter(
          (a) =>
            a.date === selected_date &&
            String(a.classroom_id) === classroom_id &&
            String(a.section_id) === section_id
        )
        .map((a) => [a.student_id, a])
    );

    const rows = students.map((st) => {
      const rec = existingMap.get(st.id);
      return {
        student: st,
        status: rec ? rec.status : "PRESENT",
        remarks: rec ? rec.remarks : "",
      };
    });

    const can_edit_existing =
      user.is_superuser || ["SUPER_ADMIN", "PRINCIPAL", "TEACHER"].includes(user.role);

    res.render("attendance/student_mark", {
      page_title: "Mark Student Attendance",
      selected_date,
      classrooms,
      sections,
      classroom_id,
      section_id,
      rows,
      already_marked: existingMap.size > 0,
      can_edit_existing,
      statuses: STUDENT_ATT_STATUSES,
    });
  }
);

attendanceAcademicsRouter.post(
  "/attendance/students/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "RECEPTIONIST"),
  (req, res) => {
    const user = (req as RequestWithAuth).currentUser!;
    const selected_date = String(req.body.date || isoDate(new Date()));
    const classroom_id = String(req.body.classroom || "");
    const section_id = String(req.body.section || "");
    const students = store.students.filter(
      (s) =>
        String(s.classroom_id) === classroom_id &&
        String(s.section_id) === section_id &&
        s.status === "ACTIVE"
    );

    const existingAny = store.studentAttendance.some(
      (a) =>
        a.date === selected_date &&
        String(a.classroom_id) === classroom_id &&
        String(a.section_id) === section_id
    );
    const can_edit_existing =
      user.is_superuser || ["SUPER_ADMIN", "PRINCIPAL", "TEACHER"].includes(user.role);

    if (existingAny && !can_edit_existing) {
      addFlash(req, "error", "You do not have permission to modify already-marked attendance.");
      return res.redirect(
        `/attendance/students/?date=${selected_date}&classroom=${classroom_id}&section=${section_id}`
      );
    }

    const activeYear = getActiveAcademicYear();
    let saved = 0;
    for (const st of students) {
      const rawStatus = String(req.body[`status_${st.id}`] || "PRESENT");
      const status = (STUDENT_ATT_STATUSES.some(([c]) => c === rawStatus)
        ? rawStatus
        : "PRESENT") as "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
      const remarks = String(req.body[`remarks_${st.id}`] || "").trim().slice(0, 200);
      const existing = store.studentAttendance.find(
        (a) => a.student_id === st.id && a.date === selected_date
      );
      if (existing) {
        existing.status = status;
        existing.remarks = remarks;
        existing.marked_by_id = user.id;
      } else {
        store.studentAttendance.push({
          id: allocId("studentAttendance"),
          student_id: st.id,
          classroom_id: Number(classroom_id),
          section_id: Number(section_id),
          academic_year_id: activeYear.id,
          date: selected_date,
          status,
          remarks,
          marked_by_id: user.id,
        });
      }
      saved++;
    }
    addFlash(req, "success", `Attendance saved for ${saved} students on ${selected_date}.`);
    return res.redirect(
      `/attendance/students/?date=${selected_date}&classroom=${classroom_id}&section=${section_id}`
    );
  }
);

attendanceAcademicsRouter.get(
  "/attendance/students/history/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "RECEPTIONIST"),
  (req, res) => {
    const q = String(req.query.q || "").trim();
    const qLower = q.toLowerCase();
    const classroom_id = String(req.query.classroom || "").trim();
    const status_filter = String(req.query.status || "").trim();
    const month_str = String(req.query.month || isoDate(new Date()).slice(0, 7)).trim();

    let records = [...store.studentAttendance].sort((a, b) => b.date.localeCompare(a.date));
    if (qLower) {
      records = records.filter((rec) => {
        const st = store.students.find((s) => s.id === rec.student_id);
        return (
          st &&
          (st.full_name.toLowerCase().includes(qLower) ||
            st.admission_number.toLowerCase().includes(qLower))
        );
      });
    }
    if (classroom_id) records = records.filter((rec) => String(rec.classroom_id) === classroom_id);
    if (status_filter) records = records.filter((rec) => rec.status === status_filter);
    if (month_str) records = records.filter((rec) => rec.date.startsWith(month_str));

    const summary: Record<string, number> = {};
    for (const rec of records) {
      summary[rec.status] = (summary[rec.status] || 0) + 1;
    }

    const enriched = records.map((rec) => {
      const marker = rec.marked_by_id
        ? store.users.find((u) => u.id === rec.marked_by_id)
        : null;
      return {
        ...rec,
        student: store.students.find((s) => s.id === rec.student_id)!,
        classroom: store.classrooms.find((c) => c.id === rec.classroom_id)!,
        section: store.sections.find((sec) => sec.id === rec.section_id)!,
        marked_by_name: marker ? userDisplayName(marker) : "—",
      };
    });

    res.render("attendance/student_history", {
      page_title: "Student Attendance History",
      page_obj: paginate(enriched, req.query.page, 20, req.query),
      q,
      classroom_id,
      status_filter,
      month_str,
      classrooms: store.classrooms,
      statuses: STUDENT_ATT_STATUSES,
      summary,
    });
  }
);

attendanceAcademicsRouter.get(
  "/attendance/staff/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const selected_date = String(req.query.date || isoDate(new Date()));
    const staffMembers = store.staff
      .filter((s) => s.employment_status === "ACTIVE")
      .sort((a, b) => a.full_name.localeCompare(b.full_name));

    const existingMap = new Map(
      store.staffAttendance.filter((a) => a.date === selected_date).map((a) => [a.staff_id, a])
    );

    const rows = staffMembers.map((member) => {
      const rec = existingMap.get(member.id);
      return {
        staff: member,
        status: rec ? rec.status : "PRESENT",
        check_in: rec?.check_in || "08:00",
        check_out: rec?.check_out || "",
        remarks: rec?.remarks || "",
      };
    });

    const history = [...store.staffAttendance]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20)
      .map((h) => ({
        ...h,
        staff: store.staff.find((s) => s.id === h.staff_id)!,
      }));

    res.render("attendance/staff_mark", {
      page_title: "Staff Attendance & Check-In",
      selected_date,
      rows,
      statuses: STAFF_ATT_STATUSES,
      history,
    });
  }
);

attendanceAcademicsRouter.post(
  "/attendance/staff/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const user = (req as RequestWithAuth).currentUser!;
    const selected_date = String(req.body.date || isoDate(new Date()));
    const staffMembers = store.staff.filter((s) => s.employment_status === "ACTIVE");
    let saved = 0;

    for (const member of staffMembers) {
      const rawStatus = String(req.body[`status_${member.id}`] || "PRESENT");
      const status = (STAFF_ATT_STATUSES.some(([c]) => c === rawStatus)
        ? rawStatus
        : "PRESENT") as "PRESENT" | "ABSENT" | "LATE" | "ON_LEAVE";
      const check_in = String(req.body[`checkin_${member.id}`] || "").trim();
      const check_out = String(req.body[`checkout_${member.id}`] || "").trim();
      const remarks = String(req.body[`remarks_${member.id}`] || "").trim().slice(0, 200);

      const existing = store.staffAttendance.find(
        (a) => a.staff_id === member.id && a.date === selected_date
      );
      if (existing) {
        existing.status = status;
        existing.check_in = check_in;
        existing.check_out = check_out;
        existing.remarks = remarks;
        existing.marked_by_id = user.id;
      } else {
        store.staffAttendance.push({
          id: allocId("staffAttendance"),
          staff_id: member.id,
          date: selected_date,
          status,
          check_in,
          check_out,
          remarks,
          marked_by_id: user.id,
        });
      }
      saved++;
    }
    addFlash(req, "success", `Staff attendance recorded for ${saved} team members on ${selected_date}.`);
    res.redirect(`/attendance/staff/?date=${selected_date}`);
  }
);

// Academics
attendanceAcademicsRouter.get(
  "/academics/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER"),
  (_req, res) => {
    const classrooms = store.classrooms.map((cls) => ({
      ...cls,
      student_count: store.students.filter((s) => s.classroom_id === cls.id).length,
      sections: store.sections
        .filter((sec) => sec.classroom_id === cls.id)
        .map((sec) => ({
          ...sec,
          class_teacher: store.staff.find((st) => st.id === sec.class_teacher_id) || null,
        })),
    }));
    const assignments = store.teacherAssignments.map((a) => ({
      ...a,
      teacher: store.staff.find((st) => st.id === a.teacher_id),
      subject: store.subjects.find((sub) => sub.id === a.subject_id),
      classroom: store.classrooms.find((c) => c.id === a.classroom_id),
      section: a.section_id ? store.sections.find((sec) => sec.id === a.section_id) : null,
    }));
    res.render("academics/overview", {
      page_title: "Classes, Sections & Subjects",
      classrooms,
      subjects: store.subjects,
      assignments,
      teachers: store.staff.filter((s) => s.is_teacher),
      sections: store.sections.map((sec) => ({
        ...sec,
        classroom: store.classrooms.find((c) => c.id === sec.classroom_id),
      })),
      academic_years: store.academicYears,
    });
  }
);

attendanceAcademicsRouter.post(
  "/academics/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const action = String(req.body.action || "");
    if (action === "classroom") {
      const name = String(req.body.name || "").trim();
      if (name) {
        store.classrooms.push({
          id: allocId("classrooms"),
          name,
          numeric_level: Number(req.body.numeric_level) || store.classrooms.length + 1,
          capacity: Number(req.body.capacity) || 35,
          description: "",
        });
        addFlash(req, "success", `Class ${name} added.`);
      }
    } else if (action === "section") {
      const name = String(req.body.name || "").trim();
      const classroom_id = Number(req.body.classroom);
      if (name && classroom_id) {
        store.sections.push({
          id: allocId("sections"),
          classroom_id,
          name,
          room_number: String(req.body.room_number || "").trim(),
          class_teacher_id: req.body.class_teacher ? Number(req.body.class_teacher) : null,
        });
        addFlash(req, "success", `Section ${name} added.`);
      }
    } else if (action === "subject") {
      const name = String(req.body.name || "").trim();
      const code = String(req.body.code || "").trim();
      if (name && code) {
        store.subjects.push({
          id: allocId("subjects"),
          name,
          code,
          department: String(req.body.department || "General").trim(),
        });
        addFlash(req, "success", `Subject ${name} added.`);
      }
    } else if (action === "assignment") {
      store.teacherAssignments.push({
        id: allocId("teacherAssignments"),
        teacher_id: Number(req.body.teacher),
        subject_id: Number(req.body.subject),
        classroom_id: Number(req.body.classroom),
        section_id: req.body.section ? Number(req.body.section) : null,
        academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
      });
      addFlash(req, "success", "Teacher assigned to subject.");
    }
    res.redirect("/academics/");
  }
);

attendanceAcademicsRouter.get("/academics/timetable/", requireAuth, (req, res) => {
  const classrooms = store.classrooms;
  const classroom_id = String(req.query.classroom || (classrooms[3]?.id || classrooms[0]?.id || ""));
  const sections = store.sections.filter((s) => String(s.classroom_id) === classroom_id);
  let section_id = String(req.query.section || "");
  if (!sections.some((s) => String(s.id) === section_id)) {
    section_id = sections[0] ? String(sections[0].id) : "";
  }

  const by_day: Record<string, Array<any>> = {};
  for (const [dCode] of DAYS_OF_WEEK) by_day[dCode] = [];

  if (classroom_id && section_id) {
    store.timetable
      .filter((t) => String(t.classroom_id) === classroom_id && String(t.section_id) === section_id)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .forEach((slot) => {
        by_day[slot.day_of_week]?.push({
          ...slot,
          subject: store.subjects.find((sub) => sub.id === slot.subject_id),
          teacher: slot.teacher_id ? store.staff.find((st) => st.id === slot.teacher_id) : null,
        });
      });
  }

  res.render("academics/timetable", {
    page_title: "Class Timetable",
    classrooms,
    sections,
    allSections: store.sections.map((sec) => ({
      ...sec,
      classroom: store.classrooms.find((c) => c.id === sec.classroom_id),
    })),
    subjects: store.subjects,
    teachers: store.staff.filter((s) => s.is_teacher),
    classroom_id,
    section_id,
    days: DAYS_OF_WEEK,
    by_day,
  });
});

attendanceAcademicsRouter.post(
  "/academics/timetable/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER"),
  (req, res) => {
    const classroom_id = Number(req.body.classroom);
    const section_id = Number(req.body.section);
    store.timetable.push({
      id: allocId("timetable"),
      classroom_id,
      section_id,
      subject_id: Number(req.body.subject),
      teacher_id: req.body.teacher ? Number(req.body.teacher) : null,
      day_of_week: (String(req.body.day_of_week || "MON") as any),
      start_time: String(req.body.start_time || "08:30"),
      end_time: String(req.body.end_time || "09:20"),
      room: String(req.body.room || "").trim(),
    });
    addFlash(req, "success", "Timetable slot saved.");
    res.redirect(`/academics/timetable/?classroom=${classroom_id}&section=${section_id}`);
  }
);

attendanceAcademicsRouter.get("/academics/exams/", requireAuth, (_req, res) => {
  const exams = store.examinations.map((ex) => ({
    ...ex,
    academic_year: store.academicYears.find((y) => y.id === ex.academic_year_id),
  }));
  res.render("academics/exams", {
    page_title: "Examinations & Marks",
    exams,
    academic_years: store.academicYears,
  });
});

attendanceAcademicsRouter.post(
  "/academics/exams/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const name = String(req.body.name || "").trim();
    if (name) {
      store.examinations.push({
        id: allocId("examinations"),
        name,
        academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
        term: String(req.body.term || "Term 1").trim(),
        start_date: String(req.body.start_date || isoDate(new Date())),
        end_date: String(req.body.end_date || isoDate(new Date())),
        is_published: true,
      });
      addFlash(req, "success", "Examination created.");
    }
    res.redirect("/academics/exams/");
  }
);

attendanceAcademicsRouter.get(
  "/academics/marks/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER"),
  (req, res) => {
    const exam_id = String(req.query.exam || (store.examinations[0]?.id ?? ""));
    const classroom_id = String(req.query.classroom || (store.classrooms[3]?.id || store.classrooms[0]?.id || ""));
    const subject_id = String(req.query.subject || (store.subjects[0]?.id ?? ""));

    const students = classroom_id
      ? store.students
          .filter((s) => String(s.classroom_id) === classroom_id && s.status === "ACTIVE")
          .sort((a, b) => a.roll_number.localeCompare(b.roll_number) || a.full_name.localeCompare(b.full_name))
      : [];

    const rows = students.map((st) => {
      const m = store.marks.find(
        (mk) =>
          String(mk.examination_id) === exam_id &&
          String(mk.subject_id) === subject_id &&
          mk.student_id === st.id
      );
      const pct = m && m.max_marks ? Math.round((m.marks_obtained / m.max_marks) * 1000) / 10 : 0;
      return {
        student: st,
        mark: m ? { ...m, grade: computeGrade(pct) } : null,
      };
    });

    res.render("academics/marks_entry", {
      page_title: "Marks Entry & Gradebook",
      exams: store.examinations,
      classrooms: store.classrooms,
      subjects: store.subjects,
      exam_id,
      classroom_id,
      subject_id,
      rows,
    });
  }
);

attendanceAcademicsRouter.post(
  "/academics/marks/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER"),
  (req, res) => {
    const user = (req as RequestWithAuth).currentUser!;
    const exam_id = Number(req.body.exam);
    const classroom_id = Number(req.body.classroom);
    const subject_id = Number(req.body.subject);
    const students = store.students.filter(
      (s) => s.classroom_id === classroom_id && s.status === "ACTIVE"
    );
    let saved = 0;
    for (const st of students) {
      const raw = String(req.body[`marks_${st.id}`] || "").trim();
      if (raw === "") continue;
      const score = Number(raw);
      const max_marks = Number(req.body[`max_${st.id}`] || 100) || 100;
      if (Number.isNaN(score) || score < 0 || max_marks <= 0) continue;
      const remarks = String(req.body[`remarks_${st.id}`] || "").trim().slice(0, 200);

      const existing = store.marks.find(
        (m) => m.examination_id === exam_id && m.student_id === st.id && m.subject_id === subject_id
      );
      if (existing) {
        existing.marks_obtained = score;
        existing.max_marks = max_marks;
        existing.remarks = remarks;
        existing.recorded_by_id = user.id;
      } else {
        store.marks.push({
          id: allocId("marks"),
          examination_id: exam_id,
          student_id: st.id,
          subject_id,
          marks_obtained: score,
          max_marks,
          remarks,
          recorded_by_id: user.id,
        });
      }
      saved++;
    }
    addFlash(req, "success", `Marks saved for ${saved} students.`);
    res.redirect(`/academics/marks/?exam=${exam_id}&classroom=${classroom_id}&subject=${subject_id}`);
  }
);

attendanceAcademicsRouter.get("/academics/report-card/:id/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  const student = store.students.find((s) => s.id === Number(req.params.id));
  if (!student) return res.status(404).send("Student not found");
  if (r.currentUser!.role === "PARENT") {
    const parent = store.parents.find((p) => p.id === student.parent_id);
    if (!parent || parent.user_id !== r.currentUser!.id) {
      return res.status(403).render("403", { page_title: "Access Restricted" });
    }
  }

  const exam_id = Number(req.query.exam || store.examinations[0]?.id || 0);
  const selected_exam = store.examinations.find((e) => e.id === exam_id) || null;
  const marks = selected_exam
    ? store.marks
        .filter((m) => m.student_id === student.id && m.examination_id === selected_exam.id)
        .map((m) => {
          const pct = m.max_marks ? Math.round((m.marks_obtained / m.max_marks) * 1000) / 10 : 0;
          return {
            ...m,
            subject: store.subjects.find((sub) => sub.id === m.subject_id),
            percentage: pct,
            grade: computeGrade(pct),
          };
        })
    : [];

  const total_obtained = marks.reduce((s, m) => s + m.marks_obtained, 0);
  const total_max = marks.reduce((s, m) => s + m.max_marks, 0);
  const overall_pct = total_max ? Math.round((total_obtained / total_max) * 10000) / 100 : 0;

  return res.render("academics/report_card", {
    page_title: `Report Card · ${student.full_name}`,
    student: {
      ...student,
      classroom: store.classrooms.find((c) => c.id === student.classroom_id),
      section: store.sections.find((sec) => sec.id === student.section_id),
      academic_year: store.academicYears.find((y) => y.id === student.academic_year_id),
    },
    exams: store.examinations,
    selected_exam,
    marks,
    total_obtained,
    total_max,
    overall_pct,
  });
});

attendanceAcademicsRouter.get("/academics/resources/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  let hwList = [...store.homework];
  let matList = [...store.studyMaterials];
  if (user.role === "PARENT") {
    const parent = store.parents.find((p) => p.user_id === user.id);
    const childClassIds = new Set(
      parent ? store.students.filter((s) => s.parent_id === parent.id).map((s) => s.classroom_id) : []
    );
    hwList = hwList.filter((h) => childClassIds.has(h.classroom_id));
    matList = matList.filter((m) => childClassIds.has(m.classroom_id));
  }

  res.render("academics/resources", {
    page_title: "Academic Calendar, Homework & Materials",
    events: store.events,
    homework_list: hwList.slice(0, 20).map((h) => ({
      ...h,
      classroom: store.classrooms.find((c) => c.id === h.classroom_id),
      subject: store.subjects.find((s) => s.id === h.subject_id),
    })),
    materials: matList.slice(0, 20).map((m) => ({
      ...m,
      classroom: store.classrooms.find((c) => c.id === m.classroom_id),
      subject: store.subjects.find((s) => s.id === m.subject_id),
    })),
    classrooms: store.classrooms,
    subjects: store.subjects,
    teachers: store.staff.filter((s) => s.is_teacher),
    academic_years: store.academicYears,
  });
});

attendanceAcademicsRouter.post("/academics/resources/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const perms = getUserPermissions(user);
  const action = String(req.body.action || "");

  if (action === "event" && perms.is_school_leadership) {
    store.events.push({
      id: allocId("events"),
      title: String(req.body.title || "").trim(),
      academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
      event_type: (String(req.body.event_type || "EVENT") as any),
      start_date: String(req.body.start_date || isoDate(new Date())),
      end_date: String(req.body.end_date || isoDate(new Date())),
      description: String(req.body.description || "").trim(),
    });
    addFlash(req, "success", "Academic calendar event added.");
  } else if (action === "homework" && perms.can_manage_academics) {
    store.homework.unshift({
      id: allocId("homework"),
      title: String(req.body.title || "").trim(),
      classroom_id: Number(req.body.classroom),
      section_id: null,
      subject_id: Number(req.body.subject),
      teacher_id: req.body.teacher ? Number(req.body.teacher) : null,
      due_date: String(req.body.due_date || isoDate(new Date())),
      description: String(req.body.description || "").trim(),
    });
    addFlash(req, "success", "Homework posted.");
  } else if (action === "material" && perms.can_manage_academics) {
    store.studyMaterials.unshift({
      id: allocId("studyMaterials"),
      title: String(req.body.title || "").trim(),
      classroom_id: Number(req.body.classroom),
      subject_id: Number(req.body.subject),
      uploaded_by_id: user.id,
      description: String(req.body.description || "").trim(),
      external_link: String(req.body.external_link || "").trim(),
    });
    addFlash(req, "success", "Study material uploaded.");
  }
  res.redirect("/academics/resources/");
});
