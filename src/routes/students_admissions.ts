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
} from "../store";

export const studentsAdmissionsRouter = Router();

const STUDENT_STATUSES: Array<[string, string]> = [
  ["ACTIVE", "Active"],
  ["ARCHIVED", "Archived"],
  ["GRADUATED", "Graduated"],
  ["TRANSFERRED", "Transferred"],
];

const ADMISSION_STATUSES: Array<[string, string]> = [
  ["PENDING", "Pending Review"],
  ["UNDER_REVIEW", "Under Review"],
  ["APPROVED", "Approved"],
  ["REJECTED", "Rejected"],
  ["ENROLLED", "Enrolled"],
];

function canAccessStudent(req: RequestWithAuth, studentId: number): boolean {
  const user = req.currentUser;
  if (!user) return false;
  if (user.is_superuser || user.role !== "PARENT") return true;
  const student = store.students.find((s) => s.id === studentId);
  if (!student || !student.parent_id) return false;
  const parent = store.parents.find((p) => p.id === student.parent_id);
  return Boolean(parent && parent.user_id === user.id);
}

studentsAdmissionsRouter.get("/students/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const q = String(req.query.q || "").trim();
  const qLower = q.toLowerCase();
  const classroom_id = String(req.query.classroom || "").trim();
  const section_id = String(req.query.section || "").trim();
  const status_filter = String(req.query.status || "ACTIVE").trim();

  let list = [...store.students];
  if (user.role === "PARENT") {
    const parentProfile = store.parents.find((p) => p.user_id === user.id);
    list = parentProfile ? list.filter((s) => s.parent_id === parentProfile.id) : [];
  }
  if (qLower) {
    list = list.filter((s) => {
      const cls = store.classrooms.find((c) => c.id === s.classroom_id);
      return (
        s.full_name.toLowerCase().includes(qLower) ||
        s.admission_number.toLowerCase().includes(qLower) ||
        s.roll_number.toLowerCase().includes(qLower) ||
        (cls && cls.name.toLowerCase().includes(qLower))
      );
    });
  }
  if (classroom_id) list = list.filter((s) => String(s.classroom_id) === classroom_id);
  if (section_id) list = list.filter((s) => String(s.section_id) === section_id);
  if (status_filter && status_filter !== "ALL") {
    list = list.filter((s) => s.status === status_filter);
  }

  const enriched = list.map((s) => ({
    ...s,
    classroom: store.classrooms.find((c) => c.id === s.classroom_id),
    section: store.sections.find((sec) => sec.id === s.section_id),
  }));

  const page_obj = paginate(enriched, req.query.page, 15, req.query);
  const sections = classroom_id
    ? store.sections.filter((s) => String(s.classroom_id) === classroom_id)
    : store.sections;

  const ctx = {
    page_title: "Students Directory",
    page_obj,
    q,
    classroom_id,
    section_id,
    status_filter,
    classrooms: store.classrooms,
    sections: sections.map((sec) => ({
      ...sec,
      classroom: store.classrooms.find((c) => c.id === sec.classroom_id),
    })),
    statuses: STUDENT_STATUSES,
  };

  if (req.headers["hx-request"]) {
    return res.render("students/student_table_partial", ctx);
  }
  return res.render("students/student_list", ctx);
});

studentsAdmissionsRouter.get(
  "/students/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (_req, res) => {
    res.render("students/student_form", {
      page_title: "Add Student",
      is_edit: false,
      student: null,
      classrooms: store.classrooms,
      sections: store.sections.map((sec) => ({
        ...sec,
        classroom: store.classrooms.find((c) => c.id === sec.classroom_id),
      })),
      academic_years: store.academicYears,
      parents: store.parents,
      statuses: STUDENT_STATUSES,
      todayIso: isoDate(new Date()),
    });
  }
);

studentsAdmissionsRouter.post(
  "/students/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const id = allocId("students");
    const admission_number =
      String(req.body.admission_number || "").trim() ||
      `ADM-2026-${String(id).padStart(4, "0")}`;
    const full_name = String(req.body.full_name || "").trim();
    if (!full_name) {
      addFlash(req, "error", "Student full name is required.");
      return res.redirect("/students/create/");
    }
    const classroom_id = Number(req.body.classroom) || store.classrooms[0].id;
    const section_id =
      Number(req.body.section) ||
      store.sections.find((s) => s.classroom_id === classroom_id)?.id ||
      store.sections[0].id;
    const parent_id = req.body.parent ? Number(req.body.parent) : null;
    const parentObj = parent_id ? store.parents.find((p) => p.id === parent_id) : null;

    store.students.push({
      id,
      admission_number,
      full_name,
      date_of_birth: String(req.body.date_of_birth || "2011-01-01"),
      gender: (String(req.body.gender || "F") as "M" | "F" | "O"),
      classroom_id,
      section_id,
      academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
      roll_number: String(req.body.roll_number || "").trim(),
      admission_date: String(req.body.admission_date || isoDate(new Date())),
      parent_id,
      guardian_name: String(req.body.guardian_name || parentObj?.full_name || "").trim(),
      guardian_relation: String(req.body.guardian_relation || "Parent").trim(),
      contact_number: String(req.body.contact_number || parentObj?.phone || "").trim(),
      email: String(req.body.email || parentObj?.email || "").trim(),
      address: String(req.body.address || parentObj?.address || "").trim(),
      emergency_contact: String(req.body.emergency_contact || req.body.contact_number || "").trim(),
      status: (String(req.body.status || "ACTIVE") as "ACTIVE" | "ARCHIVED" | "GRADUATED" | "TRANSFERRED"),
    });
    store.healthRecords.push({
      student_id: id,
      blood_group: "",
      allergies: "",
      chronic_conditions: "",
      medications: "",
      doctor_name: "",
      doctor_phone: "",
      insurance_info: "",
      notes: "",
    });
    addFlash(req, "success", `Student ${full_name} (${admission_number}) added successfully.`);
    return res.redirect(`/students/${id}/`);
  }
);

studentsAdmissionsRouter.get("/students/api/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  if (user.role === "PARENT" && !user.is_superuser) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const q = String(req.query.q || "").trim().toLowerCase();
  const rows = store.students
    .filter(
      (s) =>
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.admission_number.toLowerCase().includes(q)
    )
    .map((s) => ({
      id: s.id,
      admission_number: s.admission_number,
      full_name: s.full_name,
      gender: s.gender,
      classroom_name: store.classrooms.find((c) => c.id === s.classroom_id)?.name || "",
      section_name: store.sections.find((sec) => sec.id === s.section_id)?.name || "",
      roll_number: s.roll_number,
      contact_number: s.contact_number,
      status: s.status,
    }));
  return res.json({ count: rows.length, results: rows });
});

studentsAdmissionsRouter.get("/students/hx/sections/", requireAuth, (req, res) => {
  const classroom_id = Number(req.query.classroom);
  const sections = classroom_id
    ? store.sections.filter((s) => s.classroom_id === classroom_id)
    : [];
  const options = sections
    .map((s) => `<option value="${s.id}">Section ${s.name}</option>`)
    .join("");
  res.send(options || `<option value="">---------</option>`);
});

studentsAdmissionsRouter.get("/students/:id/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  const student = store.students.find((s) => s.id === Number(req.params.id));
  if (!student) return res.status(404).send("Student not found");
  if (!canAccessStudent(r, student.id)) {
    return res.status(403).render("403", { page_title: "Access Restricted" });
  }

  const perms = getUserPermissions(r.currentUser);
  let active_tab = String(req.query.tab || "personal");
  if (active_tab === "health" && !perms.can_view_health_records) active_tab = "personal";

  const allAtt = store.studentAttendance
    .filter((a) => a.student_id === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const att_total = allAtt.length;
  const att_present = allAtt.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendance_rate = att_total ? Math.round((att_present / att_total) * 1000) / 10 : 0;

  const invoices = store.feeInvoices
    .filter((i) => i.student_id === student.id)
    .map((i) => ({
      ...i,
      net_payable: Math.max(i.amount - i.discount, 0),
      balance_due: Math.max(i.amount - i.discount - i.paid_amount, 0),
    }));
  const total_paid = invoices.reduce((s, i) => s + i.paid_amount, 0);
  const pending_balance = invoices.reduce((s, i) => s + i.balance_due, 0);

  const marks = store.marks
    .filter((m) => m.student_id === student.id)
    .map((m) => {
      const pct = m.max_marks ? Math.round((m.marks_obtained / m.max_marks) * 1000) / 10 : 0;
      return {
        ...m,
        examination: store.examinations.find((e) => e.id === m.examination_id),
        subject: store.subjects.find((sub) => sub.id === m.subject_id),
        percentage: pct,
        grade: computeGrade(pct),
      };
    });

  const documents = store.studentDocuments.filter((d) => d.student_id === student.id);
  const health_record = perms.can_view_health_records
    ? store.healthRecords.find((h) => h.student_id === student.id) || null
    : null;

  return res.render("students/student_detail", {
    page_title: student.full_name,
    student: {
      ...student,
      classroom: store.classrooms.find((c) => c.id === student.classroom_id),
      section: store.sections.find((sec) => sec.id === student.section_id),
      academic_year: store.academicYears.find((y) => y.id === student.academic_year_id),
      parent: student.parent_id ? store.parents.find((p) => p.id === student.parent_id) : null,
    },
    active_tab,
    attendance_records: allAtt.slice(0, 30),
    att_total,
    att_present,
    attendance_rate,
    invoices,
    pending_balance,
    total_paid,
    marks,
    documents,
    can_view_health: perms.can_view_health_records,
    health_record,
  });
});

studentsAdmissionsRouter.get(
  "/students/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const student = store.students.find((s) => s.id === Number(req.params.id));
    if (!student) return res.status(404).send("Student not found");
    return res.render("students/student_form", {
      page_title: `Edit ${student.full_name}`,
      is_edit: true,
      student,
      classrooms: store.classrooms,
      sections: store.sections.map((sec) => ({
        ...sec,
        classroom: store.classrooms.find((c) => c.id === sec.classroom_id),
      })),
      academic_years: store.academicYears,
      parents: store.parents,
      statuses: STUDENT_STATUSES,
      todayIso: isoDate(new Date()),
    });
  }
);

studentsAdmissionsRouter.post(
  "/students/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const student = store.students.find((s) => s.id === Number(req.params.id));
    if (!student) return res.status(404).send("Student not found");
    student.full_name = String(req.body.full_name || student.full_name).trim();
    student.date_of_birth = String(req.body.date_of_birth || student.date_of_birth);
    student.gender = (String(req.body.gender || student.gender) as "M" | "F" | "O");
    student.classroom_id = Number(req.body.classroom) || student.classroom_id;
    student.section_id = Number(req.body.section) || student.section_id;
    student.roll_number = String(req.body.roll_number || "").trim();
    student.academic_year_id = Number(req.body.academic_year) || student.academic_year_id;
    student.parent_id = req.body.parent ? Number(req.body.parent) : null;
    student.guardian_name = String(req.body.guardian_name || "").trim();
    student.guardian_relation = String(req.body.guardian_relation || "").trim();
    student.contact_number = String(req.body.contact_number || "").trim();
    student.emergency_contact = String(req.body.emergency_contact || "").trim();
    student.email = String(req.body.email || "").trim();
    student.address = String(req.body.address || "").trim();
    student.status = (String(req.body.status || student.status) as "ACTIVE" | "ARCHIVED" | "GRADUATED" | "TRANSFERRED");
    addFlash(req, "success", `Updated profile for ${student.full_name}.`);
    return res.redirect(`/students/${student.id}/`);
  }
);

studentsAdmissionsRouter.post(
  "/students/:id/archive/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const student = store.students.find((s) => s.id === Number(req.params.id));
    if (student) {
      student.status = "ARCHIVED";
      addFlash(req, "success", `Student ${student.full_name} has been archived.`);
    }
    res.redirect("/students/");
  }
);

studentsAdmissionsRouter.post(
  "/students/:id/health/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER"),
  (req, res) => {
    const studentId = Number(req.params.id);
    let rec = store.healthRecords.find((h) => h.student_id === studentId);
    if (!rec) {
      rec = {
        student_id: studentId,
        blood_group: "",
        allergies: "",
        chronic_conditions: "",
        medications: "",
        doctor_name: "",
        doctor_phone: "",
        insurance_info: "",
        notes: "",
      };
      store.healthRecords.push(rec);
    }
    rec.blood_group = String(req.body.blood_group || "").trim();
    rec.doctor_name = String(req.body.doctor_name || "").trim();
    rec.doctor_phone = String(req.body.doctor_phone || "").trim();
    rec.allergies = String(req.body.allergies || "").trim();
    rec.chronic_conditions = String(req.body.chronic_conditions || "").trim();
    rec.medications = String(req.body.medications || "").trim();
    rec.notes = String(req.body.notes || "").trim();
    rec.insurance_info = String(req.body.insurance_info || "").trim();
    addFlash(req, "success", "Restricted health record updated.");
    res.redirect(`/students/${studentId}/?tab=health`);
  }
);

studentsAdmissionsRouter.post(
  "/students/:id/documents/upload/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const studentId = Number(req.params.id);
    const title = String(req.body.title || "Uploaded Document").trim();
    const category = (String(req.body.category || "OTHER") as "BIRTH_CERT" | "TRANSCRIPT" | "ID_PROOF" | "MEDICAL" | "OTHER");
    store.studentDocuments.push({
      id: allocId("studentDocuments"),
      student_id: studentId,
      title,
      category,
      created_at: isoDate(new Date()),
    });
    addFlash(req, "success", "Document metadata saved.");
    res.redirect(`/students/${studentId}/?tab=documents`);
  }
);

studentsAdmissionsRouter.post(
  "/students/:id/documents/:docId/delete/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const studentId = Number(req.params.id);
    const docId = Number(req.params.docId);
    store.studentDocuments = store.studentDocuments.filter(
      (d) => !(d.id === docId && d.student_id === studentId)
    );
    addFlash(req, "success", "Document removed.");
    res.redirect(`/students/${studentId}/?tab=documents`);
  }
);

studentsAdmissionsRouter.get("/students/:id/id-card/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  const student = store.students.find((s) => s.id === Number(req.params.id));
  if (!student) return res.status(404).send("Student not found");
  if (!canAccessStudent(r, student.id)) {
    return res.status(403).render("403", { page_title: "Access Restricted" });
  }
  return res.render("students/student_id_card", {
    page_title: `ID Card · ${student.full_name}`,
    student: {
      ...student,
      classroom: store.classrooms.find((c) => c.id === student.classroom_id),
      section: store.sections.find((sec) => sec.id === student.section_id),
      academic_year: store.academicYears.find((y) => y.id === student.academic_year_id),
    },
  });
});

// Admissions
studentsAdmissionsRouter.get(
  "/admissions/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const q = String(req.query.q || "").trim();
    const qLower = q.toLowerCase();
    const status_filter = String(req.query.status || "").trim();
    const class_id = String(req.query.classroom || "").trim();

    const counts: Record<string, number> = {};
    for (const a of store.admissions) {
      counts[a.status] = (counts[a.status] || 0) + 1;
    }

    let apps = [...store.admissions];
    if (qLower) {
      apps = apps.filter(
        (a) =>
          a.applicant_name.toLowerCase().includes(qLower) ||
          a.application_number.toLowerCase().includes(qLower) ||
          a.parent_name.toLowerCase().includes(qLower)
      );
    }
    if (status_filter) apps = apps.filter((a) => a.status === status_filter);
    if (class_id) apps = apps.filter((a) => String(a.applying_for_class_id) === class_id);

    const enriched = apps.map((a) => ({
      ...a,
      applying_for_class: store.classrooms.find((c) => c.id === a.applying_for_class_id),
      academic_year: store.academicYears.find((y) => y.id === a.academic_year_id),
    }));

    return res.render("admissions/admission_list", {
      page_title: "Admissions & Applications",
      page_obj: paginate(enriched, req.query.page, 15, req.query),
      q,
      status_filter,
      class_id,
      classrooms: store.classrooms,
      statuses: ADMISSION_STATUSES,
      counts,
    });
  }
);

studentsAdmissionsRouter.get(
  "/admissions/new/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (_req, res) => {
    res.render("admissions/admission_form", {
      page_title: "New Admission Application",
      classrooms: store.classrooms,
      academic_years: store.academicYears,
    });
  }
);

studentsAdmissionsRouter.post(
  "/admissions/new/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const id = allocId("admissions");
    const appNo = `APP-2026-${String(id).padStart(4, "0")}`;
    const applicant_name = String(req.body.applicant_name || "").trim();
    if (!applicant_name) {
      addFlash(req, "error", "Applicant name is required.");
      return res.redirect("/admissions/new/");
    }
    store.admissions.unshift({
      id,
      application_number: appNo,
      applicant_name,
      date_of_birth: String(req.body.date_of_birth || "2011-01-01"),
      gender: (String(req.body.gender || "F") as "M" | "F" | "O"),
      applying_for_class_id: Number(req.body.applying_for_class) || store.classrooms[0].id,
      academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
      parent_name: String(req.body.parent_name || "").trim(),
      parent_email: String(req.body.parent_email || "").trim(),
      parent_phone: String(req.body.parent_phone || "").trim(),
      address: String(req.body.address || "").trim(),
      previous_school: String(req.body.previous_school || "").trim(),
      status: "PENDING",
      remarks: String(req.body.remarks || "").trim(),
      enrolled_student_id: null,
      reviewed_by_id: null,
      created_at: isoDate(new Date()),
    });
    addFlash(req, "success", `Application ${appNo} submitted for ${applicant_name}.`);
    return res.redirect(`/admissions/${id}/`);
  }
);

studentsAdmissionsRouter.get(
  "/admissions/:id/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const app = store.admissions.find((a) => a.id === Number(req.params.id));
    if (!app) return res.status(404).send("Application not found");
    const sections = store.sections.filter((s) => s.classroom_id === app.applying_for_class_id);
    return res.render("admissions/admission_detail", {
      page_title: `Application ${app.application_number}`,
      app: {
        ...app,
        applying_for_class: store.classrooms.find((c) => c.id === app.applying_for_class_id),
        academic_year: store.academicYears.find((y) => y.id === app.academic_year_id),
        enrolled_student: app.enrolled_student_id
          ? store.students.find((s) => s.id === app.enrolled_student_id)
          : null,
      },
      sections,
    });
  }
);

studentsAdmissionsRouter.post(
  "/admissions/:id/status/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const app = store.admissions.find((a) => a.id === Number(req.params.id));
    if (!app) return res.status(404).send("Application not found");
    const status = String(req.body.status || "");
    if (["UNDER_REVIEW", "APPROVED", "REJECTED"].includes(status) && app.status !== "ENROLLED") {
      app.status = status as any;
      const remarks = String(req.body.remarks || "").trim();
      if (remarks) app.remarks = remarks;
      app.reviewed_by_id = (req as RequestWithAuth).currentUser!.id;
      addFlash(req, "success", `Application ${app.application_number} updated.`);
    }
    return res.redirect(`/admissions/${app.id}/`);
  }
);

studentsAdmissionsRouter.post(
  "/admissions/:id/enroll/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const app = store.admissions.find((a) => a.id === Number(req.params.id));
    if (!app) return res.status(404).send("Application not found");
    if (app.status === "ENROLLED" && app.enrolled_student_id) {
      return res.redirect(`/students/${app.enrolled_student_id}/`);
    }
    if (app.status === "REJECTED") {
      addFlash(req, "error", "Rejected applications cannot be enrolled.");
      return res.redirect(`/admissions/${app.id}/`);
    }
    const section_id =
      Number(req.body.section) ||
      store.sections.find((s) => s.classroom_id === app.applying_for_class_id)?.id ||
      store.sections[0].id;

    let parent = store.parents.find(
      (p) => p.email.toLowerCase() === app.parent_email.toLowerCase()
    );
    if (!parent) {
      const pid = allocId("parents");
      parent = {
        id: pid,
        full_name: app.parent_name,
        relationship: "GUARDIAN",
        phone: app.parent_phone,
        email: app.parent_email,
        occupation: "",
        address: app.address,
        emergency_contact: app.parent_phone,
        user_id: null,
      };
      store.parents.push(parent);
    }

    const stId = allocId("students");
    const admission_number = `ADM-2026-${String(stId).padStart(4, "0")}`;
    store.students.push({
      id: stId,
      admission_number,
      full_name: app.applicant_name,
      date_of_birth: app.date_of_birth,
      gender: app.gender,
      classroom_id: app.applying_for_class_id,
      section_id,
      academic_year_id: app.academic_year_id,
      roll_number: String(req.body.roll_number || "").trim() || String(100 + stId),
      admission_date: isoDate(new Date()),
      parent_id: parent.id,
      guardian_name: app.parent_name,
      guardian_relation: "Parent",
      contact_number: app.parent_phone,
      email: app.parent_email,
      address: app.address,
      emergency_contact: app.parent_phone,
      status: "ACTIVE",
    });

    app.status = "ENROLLED";
    app.enrolled_student_id = stId;
    app.reviewed_by_id = (req as RequestWithAuth).currentUser!.id;
    addFlash(req, "success", `Enrolled ${app.applicant_name} with Admission Number ${admission_number}.`);
    return res.redirect(`/students/${stId}/`);
  }
);
