import { Router } from "express";
import {
  addFlash,
  clearSessionCookie,
  createSession,
  requireAuth,
  requireRoles,
  type RequestWithAuth,
} from "../helpers";
import {
  allocId,
  buildDashboardCharts,
  DEMO_PASSWORD,
  getActiveAcademicYear,
  getUserPermissions,
  hashPassword,
  isoDate,
  ROLE_LABELS,
  store,
  verifyPassword,
  type RoleCode,
} from "../store";

export const accountsDashboardRouter = Router();

accountsDashboardRouter.get("/", (req, res) => {
  const user = (req as RequestWithAuth).currentUser;
  if (!user) return res.redirect("/accounts/login/");
  if (user.role === "PARENT") return res.redirect("/parents/portal/");
  return res.redirect("/dashboard/");
});

accountsDashboardRouter.get("/accounts/login/", (req, res) => {
  const user = (req as RequestWithAuth).currentUser;
  if (user) {
    return res.redirect(user.role === "PARENT" ? "/parents/portal/" : "/dashboard/");
  }
  const role_accounts = store.users.filter((u) => u.is_active).slice(0, 8);
  return res.render("accounts/login", {
    page_title: "Sign In",
    role_accounts,
    demo_password: DEMO_PASSWORD,
    next_url: String(req.query.next || ""),
    error_message: "",
  });
});

accountsDashboardRouter.post("/accounts/login/", (req, res) => {
  const identifier = String(req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = store.users.find(
    (u) =>
      u.is_active &&
      (u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier)
  );
  if (user && verifyPassword(password, user.password_hash)) {
    createSession(req, res, user.id);
    const nextUrl = String(req.query.next || req.body.next || "");
    if (nextUrl.startsWith("/") && !nextUrl.startsWith("//")) {
      return res.redirect(nextUrl);
    }
    return res.redirect(user.role === "PARENT" ? "/parents/portal/" : "/dashboard/");
  }
  const role_accounts = store.users.filter((u) => u.is_active).slice(0, 8);
  return res.render("accounts/login", {
    page_title: "Sign In",
    role_accounts,
    demo_password: DEMO_PASSWORD,
    next_url: String(req.query.next || req.body.next || ""),
    error_message: "Invalid credentials or inactive account.",
  });
});

accountsDashboardRouter.post("/accounts/logout/", (req, res) => {
  const r = req as RequestWithAuth;
  if (r.sid) store.sessions.delete(r.sid);
  clearSessionCookie(req, res);
  return res.redirect("/accounts/login/");
});

accountsDashboardRouter.get("/accounts/password-reset/", (_req, res) => {
  res.render("accounts/password_reset", { page_title: "Reset Password", sent: false });
});

accountsDashboardRouter.post("/accounts/password-reset/", (_req, res) => {
  res.render("accounts/password_reset", { page_title: "Reset Password", sent: true });
});

accountsDashboardRouter.get("/accounts/profile/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  res.render("accounts/profile", {
    page_title: "Profile & School Settings",
    profileUser: user,
    academic_years: store.academicYears,
  });
});

accountsDashboardRouter.post("/accounts/profile/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const perms = getUserPermissions(user);
  const action = String(req.body.action || "");

  if (action === "profile") {
    user.first_name = String(req.body.first_name || user.first_name).trim();
    user.last_name = String(req.body.last_name || user.last_name).trim();
    user.email = String(req.body.email || user.email).trim();
    user.phone = String(req.body.phone || "").trim();
    user.department = String(req.body.department || "").trim();
    user.address = String(req.body.address || "").trim();
    addFlash(req, "success", "Profile updated successfully.");
  } else if (action === "password") {
    const oldPw = String(req.body.old_password || "");
    const newPw1 = String(req.body.new_password1 || "");
    const newPw2 = String(req.body.new_password2 || "");
    if (!verifyPassword(oldPw, user.password_hash)) {
      addFlash(req, "error", "Current password is incorrect.");
    } else if (newPw1.length < 8 || newPw1 !== newPw2) {
      addFlash(req, "error", "New passwords must match and be at least 8 characters.");
    } else {
      user.password_hash = hashPassword(newPw1);
      addFlash(req, "success", "Password changed successfully.");
    }
  } else if (action === "school" && perms.is_school_leadership) {
    store.school.name = String(req.body.name || store.school.name).trim();
    store.school.code = String(req.body.code || store.school.code).trim();
    store.school.subscription_plan = String(req.body.subscription_plan || store.school.subscription_plan).trim();
    store.school.student_capacity = Math.max(10, Number(req.body.student_capacity) || store.school.student_capacity);
    store.school.email = String(req.body.email || store.school.email).trim();
    store.school.phone = String(req.body.phone || store.school.phone).trim();
    store.school.currency_symbol = String(req.body.currency_symbol || "$").trim() || "$";
    store.school.address = String(req.body.address || store.school.address).trim();
    addFlash(req, "success", "School configuration saved.");
  } else if (action === "academic_year" && perms.is_school_leadership) {
    const name = String(req.body.name || "").trim();
    const start_date = String(req.body.start_date || "").trim();
    const end_date = String(req.body.end_date || "").trim();
    if (name && start_date && end_date) {
      store.academicYears.push({
        id: allocId("academicYears"),
        name,
        start_date,
        end_date,
        is_current: false,
      });
      addFlash(req, "success", `Academic year ${name} added.`);
    }
  }
  res.redirect("/accounts/profile/");
});

accountsDashboardRouter.post(
  "/accounts/academic-years/:id/activate/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const id = Number(req.params.id);
    const yr = store.academicYears.find((y) => y.id === id);
    if (yr) {
      store.academicYears.forEach((y) => {
        y.is_current = y.id === id;
      });
      addFlash(req, "success", `Active academic year switched to ${yr.name}.`);
    }
    res.redirect("/accounts/profile/");
  }
);

accountsDashboardRouter.get(
  "/accounts/users/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL"),
  (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const role_filter = String(req.query.role || "").trim();
    let users = [...store.users];
    if (q) {
      users = users.filter(
        (u) =>
          u.username.toLowerCase().includes(q) ||
          u.first_name.toLowerCase().includes(q) ||
          u.last_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      );
    }
    if (role_filter) {
      users = users.filter((u) => u.role === role_filter);
    }
    res.render("accounts/user_list", {
      page_title: "Users & Role Permissions",
      users,
      q: String(req.query.q || ""),
      role_filter,
      roles: Object.entries(ROLE_LABELS),
    });
  }
);

accountsDashboardRouter.get(
  "/accounts/users/create/",
  requireRoles("SUPER_ADMIN"),
  (_req, res) => {
    res.render("accounts/user_form", {
      page_title: "Create User Account",
      is_edit: false,
      user_obj: null,
      roles: Object.entries(ROLE_LABELS),
    });
  }
);

accountsDashboardRouter.post(
  "/accounts/users/create/",
  requireRoles("SUPER_ADMIN"),
  (req, res) => {
    const username = String(req.body.username || "").trim();
    const email = String(req.body.email || "").trim();
    const password = String(req.body.password || "") || DEMO_PASSWORD;
    const role = (String(req.body.role || "TEACHER") as RoleCode);
    if (!username) {
      addFlash(req, "error", "Username is required.");
      return res.redirect("/accounts/users/create/");
    }
    store.users.push({
      id: allocId("users"),
      username,
      email,
      first_name: String(req.body.first_name || "").trim(),
      last_name: String(req.body.last_name || "").trim(),
      role: ROLE_LABELS[role] ? role : "TEACHER",
      department: String(req.body.department || "").trim(),
      phone: String(req.body.phone || "").trim(),
      address: "",
      is_active: req.body.is_active !== "false",
      is_superuser: role === "SUPER_ADMIN",
      password_hash: hashPassword(password),
    });
    addFlash(req, "success", `User account ${username} created.`);
    return res.redirect("/accounts/users/");
  }
);

accountsDashboardRouter.get(
  "/accounts/users/:id/edit/",
  requireRoles("SUPER_ADMIN"),
  (req, res) => {
    const user_obj = store.users.find((u) => u.id === Number(req.params.id));
    if (!user_obj) return res.status(404).send("User not found");
    return res.render("accounts/user_form", {
      page_title: "Edit User Account",
      is_edit: true,
      user_obj,
      roles: Object.entries(ROLE_LABELS),
    });
  }
);

accountsDashboardRouter.post(
  "/accounts/users/:id/edit/",
  requireRoles("SUPER_ADMIN"),
  (req, res) => {
    const user_obj = store.users.find((u) => u.id === Number(req.params.id));
    if (!user_obj) return res.status(404).send("User not found");
    user_obj.first_name = String(req.body.first_name || "").trim();
    user_obj.last_name = String(req.body.last_name || "").trim();
    user_obj.email = String(req.body.email || "").trim();
    const role = String(req.body.role || user_obj.role) as RoleCode;
    if (ROLE_LABELS[role]) user_obj.role = role;
    user_obj.department = String(req.body.department || "").trim();
    user_obj.phone = String(req.body.phone || "").trim();
    user_obj.is_active = req.body.is_active === "on" || req.body.is_active === "true";
    const newPw = String(req.body.password || "").trim();
    if (newPw.length >= 8) {
      user_obj.password_hash = hashPassword(newPw);
    }
    addFlash(req, "success", "User account updated.");
    return res.redirect("/accounts/users/");
  }
);

accountsDashboardRouter.get("/dashboard/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  if (user.role === "PARENT") return res.redirect("/parents/portal/");

  const todayIso = isoDate(new Date());
  const monthPrefix = todayIso.slice(0, 7);
  const academic_year = getActiveAcademicYear();

  const activeStudents = store.students.filter((s) => s.status === "ACTIVE");
  const total_students = activeStudents.length;

  const todayStudentAtt = store.studentAttendance.filter((a) => a.date === todayIso);
  const students_present_today = todayStudentAtt.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE"
  ).length;
  const students_absent_today = todayStudentAtt.filter((a) => a.status === "ABSENT").length;

  const activeStaff = store.staff.filter((s) => s.employment_status === "ACTIVE");
  const total_teachers = activeStaff.filter((s) => s.is_teacher).length;
  const total_staff = activeStaff.length;
  const staff_present_today = store.staffAttendance.filter(
    (a) => a.date === todayIso && (a.status === "PRESENT" || a.status === "LATE")
  ).length;

  const pending_fees = store.feeInvoices.reduce((acc, inv) => {
    const net = Math.max(inv.amount - inv.discount, 0);
    return acc + Math.max(net - inv.paid_amount, 0);
  }, 0);

  const income_today = store.incomes
    .filter((i) => i.date === todayIso)
    .reduce((acc, i) => acc + i.amount, 0);
  const expense_today = store.expenses
    .filter((e) => e.date === todayIso)
    .reduce((acc, e) => acc + e.amount, 0);
  const today_balance = income_today - expense_today;

  const income_month = store.incomes
    .filter((i) => i.date.startsWith(monthPrefix))
    .reduce((acc, i) => acc + i.amount, 0);
  const expense_month = store.expenses
    .filter((e) => e.date.startsWith(monthPrefix))
    .reduce((acc, e) => acc + e.amount, 0);
  const monthly_balance = income_month - expense_month;

  const markedSectionIds = new Set(todayStudentAtt.map((a) => a.section_id));
  const unmarkedAll = store.sections
    .filter((sec) => {
      const hasStudents = activeStudents.some((st) => st.section_id === sec.id);
      return hasStudents && !markedSectionIds.has(sec.id);
    })
    .map((sec) => ({
      ...sec,
      classroom: store.classrooms.find((c) => c.id === sec.classroom_id)!,
    }));

  const pending_invoices_count = store.feeInvoices.filter((i) => i.status !== "PAID").length;
  const pending_admissions_count = store.admissions.filter(
    (a) => a.status === "PENDING" || a.status === "UNDER_REVIEW"
  ).length;
  const pending_leaves_count = store.leaveRequests.filter((l) => l.status === "PENDING").length;
  const open_complaints_count = store.complaints.filter(
    (c) => c.status === "OPEN" || c.status === "IN_PROGRESS"
  ).length;

  const notices = store.announcements.filter((a) => a.is_active).slice(0, 4);
  const recent_invoices = [...store.feeInvoices]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 5)
    .map((inv) => ({
      ...inv,
      net_payable: Math.max(inv.amount - inv.discount, 0),
      student: store.students.find((s) => s.id === inv.student_id)!,
    }));

  const upcoming_tasks = store.tasks
    .filter((t) => t.status !== "DONE")
    .slice(0, 5)
    .map((t) => ({
      ...t,
      assigned_to: store.users.find((u) => u.id === t.assigned_to_id) || null,
    }));

  const total_active_users = store.users.filter((u) => u.is_active).length;
  const capacity_pct = store.school.student_capacity
    ? Math.min(Math.round((total_students / store.school.student_capacity) * 100), 100)
    : 0;

  return res.render("dashboard/index", {
    page_title: "Dashboard Overview",
    academic_year,
    total_students,
    students_present_today,
    students_absent_today,
    total_teachers,
    total_staff,
    staff_present_today,
    pending_fees,
    income_today,
    expense_today,
    today_balance,
    income_month,
    expense_month,
    monthly_balance,
    unmarked_sections: unmarkedAll.slice(0, 5),
    unmarked_sections_count: unmarkedAll.length,
    pending_invoices_count,
    pending_admissions_count,
    pending_leaves_count,
    open_complaints_count,
    notices,
    recent_invoices,
    upcoming_tasks,
    total_active_users,
    capacity_pct,
    charts_data: buildDashboardCharts(),
  });
});

accountsDashboardRouter.get("/api/dashboard/charts/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  if (user.role === "PARENT" && !user.is_superuser) {
    return res.status(403).json({ error: "Forbidden" });
  }
  return res.json(buildDashboardCharts());
});

accountsDashboardRouter.get("/search/", requireAuth, (req, res) => {
  const user = (req as RequestWithAuth).currentUser!;
  const perms = getUserPermissions(user);
  const rawQ = String(req.query.q || "").trim();
  const q = rawQ.toLowerCase();

  const results = {
    students: [] as Array<any>,
    parents: [] as Array<any>,
    staff: [] as Array<any>,
    admissions: [] as Array<any>,
    classes: [] as Array<any>,
    invoices: [] as Array<any>,
  };

  if (q) {
    if (perms.is_parent) {
      const parentProfile = store.parents.find((p) => p.user_id === user.id);
      const childIds = new Set(
        parentProfile ? store.students.filter((s) => s.parent_id === parentProfile.id).map((s) => s.id) : []
      );
      results.students = store.students
        .filter(
          (s) =>
            childIds.has(s.id) &&
            (s.full_name.toLowerCase().includes(q) || s.admission_number.toLowerCase().includes(q))
        )
        .slice(0, 10)
        .map((s) => ({
          ...s,
          classroom: store.classrooms.find((c) => c.id === s.classroom_id),
          section: store.sections.find((sec) => sec.id === s.section_id),
        }));
      results.invoices = store.feeInvoices
        .filter(
          (inv) =>
            childIds.has(inv.student_id) &&
            (inv.invoice_number.toLowerCase().includes(q) || inv.title.toLowerCase().includes(q))
        )
        .slice(0, 10)
        .map((inv) => ({
          ...inv,
          net_payable: Math.max(inv.amount - inv.discount, 0),
          student: store.students.find((s) => s.id === inv.student_id),
        }));
    } else {
      results.students = store.students
        .filter((s) => {
          const cls = store.classrooms.find((c) => c.id === s.classroom_id);
          return (
            s.full_name.toLowerCase().includes(q) ||
            s.admission_number.toLowerCase().includes(q) ||
            (cls && cls.name.toLowerCase().includes(q))
          );
        })
        .slice(0, 10)
        .map((s) => ({
          ...s,
          classroom: store.classrooms.find((c) => c.id === s.classroom_id),
          section: store.sections.find((sec) => sec.id === s.section_id),
        }));
      results.parents = store.parents
        .filter(
          (p) =>
            p.full_name.toLowerCase().includes(q) ||
            p.phone.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q)
        )
        .slice(0, 10);
      results.staff = store.staff
        .filter(
          (st) =>
            st.full_name.toLowerCase().includes(q) ||
            st.employee_id.toLowerCase().includes(q) ||
            st.designation.toLowerCase().includes(q)
        )
        .slice(0, 10);
      if (perms.can_manage_admissions) {
        results.admissions = store.admissions
          .filter(
            (a) =>
              a.applicant_name.toLowerCase().includes(q) ||
              a.application_number.toLowerCase().includes(q)
          )
          .slice(0, 10);
      }
      results.classes = store.classrooms
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 10);
      if (perms.can_manage_fees) {
        results.invoices = store.feeInvoices
          .filter((inv) => {
            const st = store.students.find((s) => s.id === inv.student_id);
            return (
              inv.invoice_number.toLowerCase().includes(q) ||
              inv.title.toLowerCase().includes(q) ||
              (st && st.full_name.toLowerCase().includes(q))
            );
          })
          .slice(0, 10)
          .map((inv) => ({
            ...inv,
            net_payable: Math.max(inv.amount - inv.discount, 0),
            student: store.students.find((s) => s.id === inv.student_id),
          }));
      }
    }
  }

  const total_hits = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);
  return res.render("dashboard/search", {
    page_title: rawQ ? `Search: ${rawQ}` : "Global Search",
    q: rawQ,
    results,
    total_hits,
  });
});
