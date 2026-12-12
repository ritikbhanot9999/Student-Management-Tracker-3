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
  getUserPermissions,
  isoDate,
  store,
  userDisplayName,
} from "../store";

export const staffParentsCommReportsRouter = Router();

const DEPARTMENTS: Array<[string, string]> = [
  ["ADMINISTRATION", "Administration"],
  ["ACADEMICS", "Academics"],
  ["MATHEMATICS", "Mathematics"],
  ["SCIENCE", "Science"],
  ["HUMANITIES", "Humanities"],
  ["FINANCE", "Finance"],
  ["SUPPORT", "Front Desk & Support"],
];

const STAFF_STATUSES: Array<[string, string]> = [
  ["ACTIVE", "Active"],
  ["ON_LEAVE", "On Leave"],
  ["RESIGNED", "Resigned"],
];

const RELATIONSHIPS: Array<[string, string]> = [
  ["FATHER", "Father"],
  ["MOTHER", "Mother"],
  ["GUARDIAN", "Guardian"],
];

// Staff
staffParentsCommReportsRouter.get(
  "/staff/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const q = String(req.query.q || "").trim();
    const qLower = q.toLowerCase();
    const dept = String(req.query.department || "").trim();
    const role_type = String(req.query.type || "").trim();

    let list = [...store.staff];
    if (qLower) {
      list = list.filter(
        (m) =>
          m.full_name.toLowerCase().includes(qLower) ||
          m.employee_id.toLowerCase().includes(qLower) ||
          m.designation.toLowerCase().includes(qLower) ||
          m.email.toLowerCase().includes(qLower)
      );
    }
    if (dept) list = list.filter((m) => m.department === dept);
    if (role_type === "teachers") list = list.filter((m) => m.is_teacher);
    else if (role_type === "non_teaching") list = list.filter((m) => !m.is_teacher);

    const enriched = list.map((m) => ({
      ...m,
      department_label: DEPARTMENTS.find(([c]) => c === m.department)?.[1] || m.department,
      status_label: STAFF_STATUSES.find(([c]) => c === m.employment_status)?.[1] || m.employment_status,
    }));

    res.render("staff/staff_list", {
      page_title: "Staff & Faculty Directory",
      page_obj: paginate(enriched, req.query.page, 15, req.query),
      q,
      dept,
      role_type,
      departments: DEPARTMENTS,
      statuses: STAFF_STATUSES,
    });
  }
);

staffParentsCommReportsRouter.get(
  "/staff/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (_req, res) => {
    res.render("staff/staff_form", {
      page_title: "Add Staff Member",
      is_edit: false,
      member: null,
      departments: DEPARTMENTS,
      statuses: STAFF_STATUSES,
      users: store.users,
      todayIso: isoDate(new Date()),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/staff/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const id = allocId("staff");
    const employee_id =
      String(req.body.employee_id || "").trim() || `EMP-2026-${String(id).padStart(3, "0")}`;
    const full_name = String(req.body.full_name || "").trim();
    if (!full_name) {
      addFlash(req, "error", "Staff full name is required.");
      return res.redirect("/staff/create/");
    }
    store.staff.push({
      id,
      employee_id,
      full_name,
      email: String(req.body.email || "").trim(),
      phone: String(req.body.phone || "").trim(),
      department: String(req.body.department || "ACADEMICS"),
      designation: String(req.body.designation || "Faculty").trim(),
      is_teacher: req.body.is_teacher === "on" || req.body.is_teacher === "true",
      employment_status: (String(req.body.employment_status || "ACTIVE") as any),
      monthly_salary: Number(req.body.monthly_salary) || 0,
      joining_date: String(req.body.joining_date || isoDate(new Date())),
      qualifications: String(req.body.qualifications || "").trim(),
      address: String(req.body.address || "").trim(),
      user_id: req.body.user ? Number(req.body.user) : null,
    });
    addFlash(req, "success", `Staff member ${full_name} (${employee_id}) added.`);
    return res.redirect(`/staff/${id}/`);
  }
);

staffParentsCommReportsRouter.get(
  "/staff/:id/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const member = store.staff.find((s) => s.id === Number(req.params.id));
    if (!member) return res.status(404).send("Staff member not found");
    const assignments = store.teacherAssignments
      .filter((a) => a.teacher_id === member.id)
      .map((a) => ({
        ...a,
        subject: store.subjects.find((sub) => sub.id === a.subject_id),
        classroom: store.classrooms.find((c) => c.id === a.classroom_id),
        section: a.section_id ? store.sections.find((sec) => sec.id === a.section_id) : null,
      }));
    const attendance = store.staffAttendance
      .filter((a) => a.staff_id === member.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20);
    return res.render("staff/staff_detail", {
      page_title: member.full_name,
      member: {
        ...member,
        department_label: DEPARTMENTS.find(([c]) => c === member.department)?.[1] || member.department,
        status_label: STAFF_STATUSES.find(([c]) => c === member.employment_status)?.[1] || member.employment_status,
      },
      assignments,
      attendance,
    });
  }
);

staffParentsCommReportsRouter.get(
  "/staff/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const member = store.staff.find((s) => s.id === Number(req.params.id));
    if (!member) return res.status(404).send("Staff member not found");
    return res.render("staff/staff_form", {
      page_title: `Edit ${member.full_name}`,
      is_edit: true,
      member,
      departments: DEPARTMENTS,
      statuses: STAFF_STATUSES,
      users: store.users,
      todayIso: isoDate(new Date()),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/staff/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const member = store.staff.find((s) => s.id === Number(req.params.id));
    if (!member) return res.status(404).send("Staff member not found");
    member.full_name = String(req.body.full_name || member.full_name).trim();
    member.email = String(req.body.email || member.email).trim();
    member.phone = String(req.body.phone || member.phone).trim();
    member.department = String(req.body.department || member.department);
    member.designation = String(req.body.designation || member.designation).trim();
    member.employment_status = (String(req.body.employment_status || member.employment_status) as any);
    member.joining_date = String(req.body.joining_date || member.joining_date);
    member.monthly_salary = Number(req.body.monthly_salary) || member.monthly_salary;
    member.is_teacher = req.body.is_teacher === "on" || req.body.is_teacher === "true";
    member.qualifications = String(req.body.qualifications || "").trim();
    member.address = String(req.body.address || "").trim();
    member.user_id = req.body.user ? Number(req.body.user) : null;
    addFlash(req, "success", `Updated profile for ${member.full_name}.`);
    return res.redirect(`/staff/${member.id}/`);
  }
);

// Parents & Parent Portal
staffParentsCommReportsRouter.get(
  "/parents/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "RECEPTIONIST"),
  (req, res) => {
    const q = String(req.query.q || "").trim();
    const qLower = q.toLowerCase();
    let list = store.parents.map((p) => ({
      ...p,
      relationship_label: RELATIONSHIPS.find(([c]) => c === p.relationship)?.[1] || p.relationship,
      children: store.students.filter((s) => s.parent_id === p.id),
    }));
    if (qLower) {
      list = list.filter(
        (p) =>
          p.full_name.toLowerCase().includes(qLower) ||
          p.phone.toLowerCase().includes(qLower) ||
          p.email.toLowerCase().includes(qLower) ||
          p.children.some((c) => c.full_name.toLowerCase().includes(qLower))
      );
    }
    res.render("parents/parent_list", {
      page_title: "Parents & Guardians",
      page_obj: paginate(list, req.query.page, 15, req.query),
      q,
    });
  }
);

staffParentsCommReportsRouter.get(
  "/parents/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (_req, res) => {
    res.render("parents/parent_form", {
      page_title: "Add Parent Profile",
      is_edit: false,
      parent: null,
      relationships: RELATIONSHIPS,
      users: store.users.filter((u) => u.role === "PARENT"),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/parents/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const id = allocId("parents");
    const full_name = String(req.body.full_name || "").trim();
    if (!full_name) {
      addFlash(req, "error", "Parent name is required.");
      return res.redirect("/parents/create/");
    }
    store.parents.push({
      id,
      full_name,
      relationship: (String(req.body.relationship || "GUARDIAN") as any),
      phone: String(req.body.phone || "").trim(),
      email: String(req.body.email || "").trim(),
      occupation: String(req.body.occupation || "").trim(),
      address: String(req.body.address || "").trim(),
      emergency_contact: String(req.body.emergency_contact || req.body.phone || "").trim(),
      user_id: req.body.user ? Number(req.body.user) : null,
    });
    addFlash(req, "success", `Parent profile created for ${full_name}.`);
    return res.redirect(`/parents/${id}/`);
  }
);

staffParentsCommReportsRouter.get("/parents/portal/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  if (user.role !== "PARENT" && !user.is_superuser) {
    return res.redirect("/dashboard/");
  }
  const parent_profile = store.parents.find((p) => p.user_id === user.id) || null;
  const children = parent_profile
    ? store.students.filter((s) => s.parent_id === parent_profile.id)
    : [];

  const children_data = children.map((child) => {
    const att = store.studentAttendance.filter((a) => a.student_id === child.id);
    const att_total = att.length;
    const att_present = att.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const att_rate = att_total ? Math.round((att_present / att_total) * 1000) / 10 : 0;

    const invoices = store.feeInvoices
      .filter((i) => i.student_id === child.id)
      .map((i) => ({
        ...i,
        balance_due: Math.max(i.amount - i.discount - i.paid_amount, 0),
      }));
    const pending_fee = invoices.reduce((s, i) => s + i.balance_due, 0);

    const recent_marks = store.marks
      .filter((m) => m.student_id === child.id)
      .slice(0, 6)
      .map((m) => {
        const pct = m.max_marks ? Math.round((m.marks_obtained / m.max_marks) * 1000) / 10 : 0;
        return {
          ...m,
          subject: store.subjects.find((sub) => sub.id === m.subject_id),
          examination: store.examinations.find((e) => e.id === m.examination_id),
          grade: computeGrade(pct),
        };
      });

    return {
      student: {
        ...child,
        classroom: store.classrooms.find((c) => c.id === child.classroom_id),
        section: store.sections.find((sec) => sec.id === child.section_id),
      },
      att_total,
      att_present,
      att_rate,
      invoices: invoices.slice(0, 6),
      pending_fee,
      recent_marks,
    };
  });

  const announcements = store.announcements
    .filter((a) => a.is_active && (a.audience === "ALL" || a.audience === "PARENTS"))
    .slice(0, 6);
  const complaints = parent_profile
    ? store.complaints.filter((c) => c.parent_id === parent_profile.id).slice(0, 6)
    : [];

  return res.render("parents/parent_portal", {
    page_title: "Parent Portal",
    parent_profile,
    children_data,
    announcements,
    complaints,
  });
});

staffParentsCommReportsRouter.get(
  "/parents/:id/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "RECEPTIONIST"),
  (req, res) => {
    const parent = store.parents.find((p) => p.id === Number(req.params.id));
    if (!parent) return res.status(404).send("Parent not found");
    const children = store.students
      .filter((s) => s.parent_id === parent.id)
      .map((c) => ({
        ...c,
        classroom: store.classrooms.find((cl) => cl.id === c.classroom_id),
        section: store.sections.find((sec) => sec.id === c.section_id),
      }));
    return res.render("parents/parent_detail", {
      page_title: parent.full_name,
      parent: {
        ...parent,
        relationship_label: RELATIONSHIPS.find(([c]) => c === parent.relationship)?.[1] || parent.relationship,
        children,
      },
      allStudents: store.students.filter((s) => s.status === "ACTIVE"),
    });
  }
);

staffParentsCommReportsRouter.get(
  "/parents/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const parent = store.parents.find((p) => p.id === Number(req.params.id));
    if (!parent) return res.status(404).send("Parent not found");
    return res.render("parents/parent_form", {
      page_title: `Edit ${parent.full_name}`,
      is_edit: true,
      parent,
      relationships: RELATIONSHIPS,
      users: store.users.filter((u) => u.role === "PARENT"),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/parents/:id/edit/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const parent = store.parents.find((p) => p.id === Number(req.params.id));
    if (!parent) return res.status(404).send("Parent not found");
    parent.full_name = String(req.body.full_name || parent.full_name).trim();
    parent.relationship = (String(req.body.relationship || parent.relationship) as any);
    parent.phone = String(req.body.phone || "").trim();
    parent.email = String(req.body.email || "").trim();
    parent.occupation = String(req.body.occupation || "").trim();
    parent.address = String(req.body.address || "").trim();
    parent.emergency_contact = String(req.body.emergency_contact || "").trim();
    parent.user_id = req.body.user ? Number(req.body.user) : null;
    addFlash(req, "success", `Updated ${parent.full_name}.`);
    return res.redirect(`/parents/${parent.id}/`);
  }
);

staffParentsCommReportsRouter.post(
  "/parents/:id/link-child/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const parent = store.parents.find((p) => p.id === Number(req.params.id));
    const student = store.students.find((s) => s.id === Number(req.body.student));
    if (parent && student) {
      student.parent_id = parent.id;
      student.guardian_name = parent.full_name;
      addFlash(req, "success", `Linked ${student.full_name} to ${parent.full_name}.`);
    }
    res.redirect(`/parents/${req.params.id}/`);
  }
);

// Communication
staffParentsCommReportsRouter.get(
  "/communication/visitors/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (_req, res) => {
    res.render("communication/visitors", {
      page_title: "Gate & Visitor Log",
      visitors: store.visitors.slice(0, 40),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/communication/visitors/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const visitor_name = String(req.body.visitor_name || "").trim();
    if (visitor_name) {
      store.visitors.unshift({
        id: allocId("visitors"),
        visitor_name,
        phone: String(req.body.phone || "").trim(),
        purpose: String(req.body.purpose || "").trim(),
        person_to_meet: String(req.body.person_to_meet || "").trim(),
        badge_number: String(req.body.badge_number || "").trim(),
        check_in: new Date().toISOString(),
        check_out: null,
        logged_by_id: (req as RequestWithAuth).currentUser!.id,
      });
      addFlash(req, "success", `Visitor ${visitor_name} checked in.`);
    }
    res.redirect("/communication/visitors/");
  }
);

staffParentsCommReportsRouter.post(
  "/communication/visitors/:id/checkout/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const v = store.visitors.find((vis) => vis.id === Number(req.params.id));
    if (v && !v.check_out) {
      v.check_out = new Date().toISOString();
      addFlash(req, "success", `${v.visitor_name} checked out.`);
    }
    res.redirect("/communication/visitors/");
  }
);

staffParentsCommReportsRouter.get("/communication/complaints/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  let complaints = [...store.complaints];
  let students = store.students.filter((s) => s.status === "ACTIVE");
  if (user.role === "PARENT") {
    const parent = store.parents.find((p) => p.user_id === user.id);
    complaints = parent ? complaints.filter((c) => c.parent_id === parent.id) : [];
    students = parent ? students.filter((s) => s.parent_id === parent.id) : [];
  }
  res.render("communication/complaints", {
    page_title: "Parent Complaints & Support",
    complaints,
    students,
  });
});

staffParentsCommReportsRouter.post("/communication/complaints/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const subject = String(req.body.subject || "").trim();
  if (subject) {
    const id = allocId("complaints");
    const student_id = req.body.student ? Number(req.body.student) : null;
    const st = student_id ? store.students.find((s) => s.id === student_id) : null;
    const parent =
      user.role === "PARENT"
        ? store.parents.find((p) => p.user_id === user.id)
        : st?.parent_id
        ? store.parents.find((p) => p.id === st.parent_id)
        : null;
    const ticket_number = `TKT-2026-${String(id).padStart(4, "0")}`;
    store.complaints.unshift({
      id,
      ticket_number,
      parent_id: parent?.id || null,
      student_id,
      submitted_by_id: user.id,
      assigned_to_id: null,
      subject,
      category: String(req.body.category || "General").trim(),
      priority: (String(req.body.priority || "MEDIUM") as any),
      status: "OPEN",
      description: String(req.body.description || "").trim(),
      resolution_notes: "",
      created_at: isoDate(new Date()),
    });
    addFlash(req, "success", `Complaint ${ticket_number} submitted.`);
  }
  res.redirect("/communication/complaints/");
});

staffParentsCommReportsRouter.post(
  "/communication/complaints/:id/update/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "RECEPTIONIST"),
  (req, res) => {
    const c = store.complaints.find((cmp) => cmp.id === Number(req.params.id));
    if (c) {
      c.status = (String(req.body.status || c.status) as any);
      const notes = String(req.body.resolution_notes || "").trim();
      if (notes) c.resolution_notes = notes;
      c.assigned_to_id = (req as RequestWithAuth).currentUser!.id;
      addFlash(req, "success", `Ticket ${c.ticket_number} updated.`);
    }
    res.redirect("/communication/complaints/");
  }
);

staffParentsCommReportsRouter.get("/communication/leaves/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  let leaves = [...store.leaveRequests];
  let students = store.students.filter((s) => s.status === "ACTIVE");
  if (user.role === "PARENT") {
    const parent = store.parents.find((p) => p.user_id === user.id);
    leaves = leaves.filter((l) => l.requester_user_id === user.id);
    students = parent ? students.filter((s) => s.parent_id === parent.id) : [];
  }
  const enriched = leaves.map((lv) => ({
    ...lv,
    student: lv.student_id ? store.students.find((s) => s.id === lv.student_id) : null,
    staff: lv.staff_id ? store.staff.find((st) => st.id === lv.staff_id) : null,
    requester_name: userDisplayName(store.users.find((u) => u.id === lv.requester_user_id)),
  }));
  res.render("communication/leaves", {
    page_title: "Leave Requests",
    leaves: enriched,
    students,
    todayIso: isoDate(new Date()),
  });
});

staffParentsCommReportsRouter.post("/communication/leaves/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const student_id = req.body.student ? Number(req.body.student) : null;
  const staffMatch = !student_id ? store.staff.find((s) => s.user_id === user.id) : null;
  store.leaveRequests.unshift({
    id: allocId("leaveRequests"),
    requester_user_id: user.id,
    student_id,
    staff_id: staffMatch?.id || null,
    leave_type: (String(req.body.leave_type || "SICK") as any),
    start_date: String(req.body.start_date || isoDate(new Date())),
    end_date: String(req.body.end_date || isoDate(new Date())),
    reason: String(req.body.reason || "").trim(),
    status: "PENDING",
    reviewed_by_id: null,
    review_notes: "",
  });
  addFlash(req, "success", "Leave request submitted.");
  res.redirect("/communication/leaves/");
});

staffParentsCommReportsRouter.post(
  "/communication/leaves/:id/decision/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const lv = store.leaveRequests.find((l) => l.id === Number(req.params.id));
    const status = String(req.body.status || "");
    if (lv && (status === "APPROVED" || status === "REJECTED")) {
      lv.status = status;
      lv.reviewed_by_id = (req as RequestWithAuth).currentUser!.id;
      lv.review_notes = String(req.body.review_notes || "").trim();
      store.notifications.unshift({
        id: allocId("notifications"),
        recipient_id: lv.requester_user_id,
        title: `Leave Request ${status}`,
        message: `Your leave request (${lv.start_date} to ${lv.end_date}) was ${status.toLowerCase()}.`,
        link: "/communication/leaves/",
        category: "LEAVE",
        is_read: false,
        created_at: new Date().toISOString(),
      });
      addFlash(req, "success", `Leave request ${status.toLowerCase()}.`);
    }
    res.redirect("/communication/leaves/");
  }
);

staffParentsCommReportsRouter.get(
  "/communication/tasks/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"),
  (_req, res) => {
    const tasks = store.tasks.map((t) => ({
      ...t,
      assigned_to: t.assigned_to_id ? store.users.find((u) => u.id === t.assigned_to_id) : null,
    }));
    res.render("communication/tasks", {
      page_title: "School Task Management",
      tasks,
      staffUsers: store.users.filter((u) => u.role !== "PARENT"),
      todayIso: isoDate(new Date()),
    });
  }
);

staffParentsCommReportsRouter.post(
  "/communication/tasks/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const title = String(req.body.title || "").trim();
    if (title) {
      store.tasks.unshift({
        id: allocId("tasks"),
        title,
        assigned_to_id: req.body.assigned_to ? Number(req.body.assigned_to) : null,
        created_by_id: (req as RequestWithAuth).currentUser!.id,
        due_date: String(req.body.due_date || isoDate(new Date())),
        priority: (String(req.body.priority || "MEDIUM") as any),
        status: "TODO",
      });
      addFlash(req, "success", "Task created.");
    }
    res.redirect("/communication/tasks/");
  }
);

staffParentsCommReportsRouter.post(
  "/communication/tasks/:id/status/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const task = store.tasks.find((t) => t.id === Number(req.params.id));
    const status = String(req.body.status || "");
    if (task && ["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
      task.status = status as any;
    }
    res.redirect("/communication/tasks/");
  }
);

staffParentsCommReportsRouter.get("/communication/announcements/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  let list = store.announcements.filter((a) => a.is_active);
  if (user.role === "PARENT") {
    list = list.filter((a) => a.audience === "ALL" || a.audience === "PARENTS");
  }
  res.render("communication/announcements", {
    page_title: "School Announcements & Notices",
    announcements: list,
  });
});

staffParentsCommReportsRouter.post("/communication/announcements/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  if (getUserPermissions(user).is_school_leadership) {
    const title = String(req.body.title || "").trim();
    const content = String(req.body.content || "").trim();
    if (title && content) {
      store.announcements.unshift({
        id: allocId("announcements"),
        title,
        content,
        audience: (String(req.body.audience || "ALL") as any),
        priority: (String(req.body.priority || "NORMAL") as any),
        is_active: true,
        published_by_id: user.id,
        created_at: isoDate(new Date()),
      });
      addFlash(req, "success", "Announcement published.");
    }
  }
  res.redirect("/communication/announcements/");
});

staffParentsCommReportsRouter.post("/communication/notifications/mark-read/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  store.notifications.forEach((n) => {
    if (n.recipient_id === user.id) n.is_read = true;
  });
  const ref = String(req.headers.referer || "/dashboard/");
  res.redirect(ref.startsWith("/") ? ref : "/dashboard/");
});

// Reports & CSV exports
staffParentsCommReportsRouter.get(
  "/reports/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "TEACHER"),
  (req, res) => {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const yearPrefix = `${year}`;
    const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;

    const monthly_income = store.incomes
      .filter((i) => i.date.startsWith(monthPrefix))
      .reduce((s, i) => s + i.amount, 0);
    const monthly_expense = store.expenses
      .filter((e) => e.date.startsWith(monthPrefix))
      .reduce((s, e) => s + e.amount, 0);
    const yearly_income = store.incomes
      .filter((i) => i.date.startsWith(yearPrefix))
      .reduce((s, i) => s + i.amount, 0);
    const yearly_expense = store.expenses
      .filter((e) => e.date.startsWith(yearPrefix))
      .reduce((s, e) => s + e.amount, 0);

    const outstanding_invoices = store.feeInvoices
      .filter((i) => i.status !== "PAID")
      .slice(0, 25)
      .map((i) => ({
        ...i,
        balance_due: Math.max(i.amount - i.discount - i.paid_amount, 0),
        student: store.students.find((s) => s.id === i.student_id)!,
      }));

    const class_attendance = store.classrooms.map((cls) => {
      const students = store.students.filter(
        (s) => s.classroom_id === cls.id && s.status === "ACTIVE"
      ).length;
      const attMonth = store.studentAttendance.filter(
        (a) => a.classroom_id === cls.id && a.date.startsWith(monthPrefix)
      );
      const present = attMonth.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
      const marked_entries = attMonth.length;
      const rate = marked_entries ? Math.round((present / marked_entries) * 1000) / 10 : 0;
      return { classroom: cls, students, marked_entries, rate };
    });

    res.render("reports/reports_center", {
      page_title: "Reports & Analytics",
      year,
      month,
      monthly_income,
      monthly_expense,
      monthly_net: monthly_income - monthly_expense,
      yearly_income,
      yearly_expense,
      yearly_net: yearly_income - yearly_expense,
      outstanding_invoices,
      class_attendance,
    });
  }
);

staffParentsCommReportsRouter.get(
  "/reports/export/:type/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "TEACHER"),
  (req, res) => {
    const type = String(req.params.type || "ledger");
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows: string[] = [];

    if (type === "outstanding_fees") {
      rows.push(
        ["Invoice #", "Student", "Admission #", "Class", "Due Date", "Net Payable", "Paid", "Balance Due", "Status"]
          .map(esc)
          .join(",")
      );
      for (const inv of store.feeInvoices.filter((i) => i.status !== "PAID")) {
        const st = store.students.find((s) => s.id === inv.student_id)!;
        const cls = store.classrooms.find((c) => c.id === st.classroom_id)!;
        const net = Math.max(inv.amount - inv.discount, 0);
        rows.push(
          [
            inv.invoice_number,
            st.full_name,
            st.admission_number,
            cls.name,
            inv.due_date,
            net.toFixed(2),
            inv.paid_amount.toFixed(2),
            Math.max(net - inv.paid_amount, 0).toFixed(2),
            inv.status,
          ]
            .map(esc)
            .join(",")
        );
      }
    } else if (type === "students") {
      rows.push(["Admission #", "Full Name", "Class", "Section", "Roll #", "Guardian", "Contact", "Status"].map(esc).join(","));
      for (const st of store.students) {
        const cls = store.classrooms.find((c) => c.id === st.classroom_id)!;
        const sec = store.sections.find((s) => s.id === st.section_id)!;
        rows.push(
          [st.admission_number, st.full_name, cls.name, sec.name, st.roll_number, st.guardian_name, st.contact_number, st.status]
            .map(esc)
            .join(",")
        );
      }
    } else if (type === "payments") {
      rows.push(["Receipt #", "Date", "Student", "Invoice #", "Amount", "Method"].map(esc).join(","));
      for (const p of store.payments) {
        const st = store.students.find((s) => s.id === p.student_id)!;
        const inv = store.feeInvoices.find((i) => i.id === p.invoice_id)!;
        rows.push([p.receipt_number, p.payment_date, st.full_name, inv.invoice_number, p.amount.toFixed(2), p.payment_method].map(esc).join(","));
      }
    } else {
      rows.push(["Date", "Type", "Reference", "Title", "Category", "Amount"].map(esc).join(","));
      for (const inc of store.incomes) {
        rows.push([inc.date, "INCOME", inc.reference_no, inc.title, inc.category, inc.amount.toFixed(2)].map(esc).join(","));
      }
      for (const exp of store.expenses) {
        rows.push([exp.date, "EXPENSE", exp.reference_no, exp.title, exp.category, exp.amount.toFixed(2)].map(esc).join(","));
      }
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="edumanage_${type}.csv"`);
    res.send(rows.join("\n"));
  }
);
