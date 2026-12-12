import { Router } from "express";
import {
  addFlash,
  paginate,
  requireAuth,
  requireRoles,
  type RequestWithAuth,
} from "../helpers";
import {
  addDays,
  allocId,
  getActiveAcademicYear,
  getUserPermissions,
  isoDate,
  store,
} from "../store";

export const feesAccountingRouter = Router();

const INVOICE_STATUSES: Array<[string, string]> = [
  ["UNPAID", "Unpaid"],
  ["PARTIAL", "Partially Paid"],
  ["PAID", "Paid"],
  ["OVERDUE", "Overdue"],
];

const PAYMENT_METHODS: Array<[string, string]> = [
  ["CASH", "Cash"],
  ["CARD", "Card"],
  ["BANK_TRANSFER", "Bank Transfer"],
  ["ONLINE", "Online"],
];

const INCOME_CATEGORIES: Array<[string, string]> = [
  ["TUITION_FEES", "Tuition & Fees"],
  ["ADMISSION_FEES", "Admission Fees"],
  ["GRANTS", "Grants & Donations"],
  ["OTHER", "Other Income"],
];

const EXPENSE_CATEGORIES: Array<[string, string]> = [
  ["PAYROLL", "Faculty & Staff Payroll"],
  ["UTILITIES", "Utilities & Campus"],
  ["SUPPLIES", "Lab & Teaching Supplies"],
  ["MAINTENANCE", "Maintenance & Repairs"],
  ["OTHER", "Other Expense"],
];

feesAccountingRouter.get(
  "/fees/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const q = String(req.query.q || "").trim();
    const qLower = q.toLowerCase();
    const status_filter = String(req.query.status || "").trim();
    const class_id = String(req.query.classroom || "").trim();

    let list = [...store.feeInvoices];
    if (qLower) {
      list = list.filter((inv) => {
        const st = store.students.find((s) => s.id === inv.student_id);
        return (
          inv.invoice_number.toLowerCase().includes(qLower) ||
          inv.title.toLowerCase().includes(qLower) ||
          (st &&
            (st.full_name.toLowerCase().includes(qLower) ||
              st.admission_number.toLowerCase().includes(qLower)))
        );
      });
    }
    if (status_filter) list = list.filter((inv) => inv.status === status_filter);
    if (class_id) {
      list = list.filter((inv) => {
        const st = store.students.find((s) => s.id === inv.student_id);
        return st && String(st.classroom_id) === class_id;
      });
    }

    let total_net = 0;
    let total_paid = 0;
    const enriched = list.map((inv) => {
      const net = Math.max(inv.amount - inv.discount, 0);
      total_net += net;
      total_paid += inv.paid_amount;
      const st = store.students.find((s) => s.id === inv.student_id)!;
      return {
        ...inv,
        net_payable: net,
        balance_due: Math.max(net - inv.paid_amount, 0),
        student: {
          ...st,
          classroom: store.classrooms.find((c) => c.id === st.classroom_id),
        },
      };
    });

    res.render("fees/fee_list", {
      page_title: "Fees & Invoices",
      page_obj: paginate(enriched, req.query.page, 15, req.query),
      q,
      status_filter,
      class_id,
      classrooms: store.classrooms,
      statuses: INVOICE_STATUSES,
      total_net,
      total_paid,
      total_pending: Math.max(total_net - total_paid, 0),
    });
  }
);

feesAccountingRouter.get(
  "/fees/invoices/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "RECEPTIONIST"),
  (_req, res) => {
    res.render("fees/invoice_form", {
      page_title: "Create Fee Invoice",
      students: store.students.filter((s) => s.status === "ACTIVE"),
      categories: store.feeCategories,
      academic_years: store.academicYears,
      defaultDueDate: isoDate(addDays(new Date(), 15)),
    });
  }
);

feesAccountingRouter.post(
  "/fees/invoices/create/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const id = allocId("feeInvoices");
    const amount = Number(req.body.amount) || 0;
    const discount = Number(req.body.discount) || 0;
    const due_date = String(req.body.due_date || isoDate(addDays(new Date(), 15)));
    const todayIso = isoDate(new Date());
    const invNo = `INV-2026-${String(id).padStart(4, "0")}`;
    const student_id = Number(req.body.student);
    const st = store.students.find((s) => s.id === student_id);

    store.feeInvoices.unshift({
      id,
      invoice_number: invNo,
      student_id,
      academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
      category_id: Number(req.body.category) || store.feeCategories[0].id,
      title: String(req.body.title || "Tuition Fee").trim(),
      due_date,
      amount,
      discount,
      scholarship_note: String(req.body.scholarship_note || "").trim(),
      paid_amount: 0,
      status: due_date < todayIso ? "OVERDUE" : "UNPAID",
      updated_at: new Date().toISOString(),
    });
    addFlash(req, "success", `Invoice ${invNo} created for ${st?.full_name || "student"}.`);
    res.redirect(`/fees/invoices/${id}/`);
  }
);

feesAccountingRouter.get("/fees/invoices/:id/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  const inv = store.feeInvoices.find((i) => i.id === Number(req.params.id));
  if (!inv) return res.status(404).send("Invoice not found");

  const st = store.students.find((s) => s.id === inv.student_id)!;
  if (r.currentUser!.role === "PARENT") {
    const parent = store.parents.find((p) => p.id === st.parent_id);
    if (!parent || parent.user_id !== r.currentUser!.id) {
      return res.status(403).render("403", { page_title: "Access Restricted" });
    }
  }

  const net = Math.max(inv.amount - inv.discount, 0);
  const balance_due = Math.max(net - inv.paid_amount, 0);
  const payments = store.payments
    .filter((p) => p.invoice_id === inv.id)
    .map((p) => ({
      ...p,
      method_label: PAYMENT_METHODS.find(([c]) => c === p.payment_method)?.[1] || p.payment_method,
    }));

  return res.render("fees/invoice_detail", {
    page_title: `Invoice ${inv.invoice_number}`,
    invoice: {
      ...inv,
      net_payable: net,
      balance_due,
      student: {
        ...st,
        classroom: store.classrooms.find((c) => c.id === st.classroom_id),
      },
    },
    payments,
    payment_methods: PAYMENT_METHODS,
    can_collect: getUserPermissions(r.currentUser).can_manage_fees,
    todayIso: isoDate(new Date()),
  });
});

feesAccountingRouter.post("/fees/invoices/:id/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  if (!getUserPermissions(r.currentUser).can_manage_fees) {
    return res.status(403).render("403", { page_title: "Access Restricted" });
  }
  const inv = store.feeInvoices.find((i) => i.id === Number(req.params.id));
  if (!inv) return res.status(404).send("Invoice not found");

  const net = Math.max(inv.amount - inv.discount, 0);
  const balance_due = Math.max(net - inv.paid_amount, 0);
  const amt = Number(req.body.amount) || 0;

  if (amt <= 0 || amt > balance_due) {
    addFlash(req, "error", `Payment amount must be between $0.01 and remaining balance ($${balance_due.toFixed(2)}).`);
    return res.redirect(`/fees/invoices/${inv.id}/`);
  }

  const payId = allocId("payments");
  const receipt_number = `RCPT-2026-${String(payId).padStart(4, "0")}`;
  const payment_date = String(req.body.payment_date || isoDate(new Date()));
  const st = store.students.find((s) => s.id === inv.student_id)!;

  store.payments.unshift({
    id: payId,
    receipt_number,
    invoice_id: inv.id,
    student_id: inv.student_id,
    amount: amt,
    payment_date,
    payment_method: (String(req.body.payment_method || "CASH") as any),
    reference_no: String(req.body.reference_no || "").trim(),
    notes: String(req.body.notes || "").trim(),
    received_by_id: r.currentUser!.id,
  });

  inv.paid_amount = Number((inv.paid_amount + amt).toFixed(2));
  inv.status = inv.paid_amount >= net ? "PAID" : "PARTIAL";
  inv.updated_at = new Date().toISOString();

  // Automatic income sync
  const incId = allocId("incomes");
  store.incomes.unshift({
    id: incId,
    reference_no: `INC-2026-${String(incId).padStart(4, "0")}`,
    title: `Fee Payment · ${st.full_name} (${inv.invoice_number})`,
    category: "TUITION_FEES",
    amount: amt,
    date: payment_date,
    source: st.admission_number,
    recorded_by_id: r.currentUser!.id,
  });

  addFlash(req, "success", `Payment ${receipt_number} ($${amt.toFixed(2)}) recorded.`);
  return res.redirect(`/fees/receipts/${payId}/`);
});

feesAccountingRouter.get("/fees/receipts/:id/", requireAuth, (req, res) => {
  const r = req as RequestWithAuth;
  const p = store.payments.find((pay) => pay.id === Number(req.params.id));
  if (!p) return res.status(404).send("Receipt not found");
  const st = store.students.find((s) => s.id === p.student_id)!;
  if (r.currentUser!.role === "PARENT") {
    const parent = store.parents.find((par) => par.id === st.parent_id);
    if (!parent || parent.user_id !== r.currentUser!.id) {
      return res.status(403).render("403", { page_title: "Access Restricted" });
    }
  }
  const inv = store.feeInvoices.find((i) => i.id === p.invoice_id)!;
  const net = Math.max(inv.amount - inv.discount, 0);
  return res.render("fees/receipt", {
    page_title: `Receipt ${p.receipt_number}`,
    payment: {
      ...p,
      method_label: PAYMENT_METHODS.find(([c]) => c === p.payment_method)?.[1] || p.payment_method,
      student: {
        ...st,
        classroom: store.classrooms.find((c) => c.id === st.classroom_id),
        section: store.sections.find((sec) => sec.id === st.section_id),
      },
      invoice: {
        ...inv,
        balance_due: Math.max(net - inv.paid_amount, 0),
      },
      received_by: p.received_by_id ? store.users.find((u) => u.id === p.received_by_id) : null,
    },
  });
});

feesAccountingRouter.get(
  "/fees/payments/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT", "RECEPTIONIST"),
  (req, res) => {
    const list = store.payments.map((p) => ({
      ...p,
      method_label: PAYMENT_METHODS.find(([c]) => c === p.payment_method)?.[1] || p.payment_method,
      student: store.students.find((s) => s.id === p.student_id)!,
      invoice: store.feeInvoices.find((i) => i.id === p.invoice_id)!,
    }));
    res.render("fees/payment_list", {
      page_title: "Fee Payment History",
      page_obj: paginate(list, req.query.page, 20, req.query),
    });
  }
);

feesAccountingRouter.get(
  "/fees/setup/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (_req, res) => {
    const structures = store.feeStructures.map((fs) => ({
      ...fs,
      academic_year: store.academicYears.find((y) => y.id === fs.academic_year_id)!,
      classroom: store.classrooms.find((c) => c.id === fs.classroom_id)!,
      category: store.feeCategories.find((cat) => cat.id === fs.category_id)!,
    }));
    res.render("fees/fee_setup", {
      page_title: "Fee Categories & Class Structures",
      categories: store.feeCategories,
      structures,
      classrooms: store.classrooms,
      academic_years: store.academicYears,
    });
  }
);

feesAccountingRouter.post(
  "/fees/setup/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (req, res) => {
    const action = String(req.body.action || "");
    if (action === "category") {
      const name = String(req.body.name || "").trim();
      const code = String(req.body.code || "").trim().toUpperCase();
      if (name && code) {
        store.feeCategories.push({
          id: allocId("feeCategories"),
          code,
          name,
          description: String(req.body.description || "").trim(),
        });
        addFlash(req, "success", "Fee category added.");
      }
    } else if (action === "structure") {
      store.feeStructures.push({
        id: allocId("feeStructures"),
        academic_year_id: Number(req.body.academic_year) || getActiveAcademicYear().id,
        classroom_id: Number(req.body.classroom),
        category_id: Number(req.body.category),
        amount: Number(req.body.amount) || 0,
        due_day: Number(req.body.due_day) || 10,
      });
      addFlash(req, "success", "Class fee structure saved.");
    }
    res.redirect("/fees/setup/");
  }
);

feesAccountingRouter.post(
  "/fees/setup/:id/generate/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (req, res) => {
    const stStruct = store.feeStructures.find((fs) => fs.id === Number(req.params.id));
    if (!stStruct) return res.status(404).send("Structure not found");
    const cat = store.feeCategories.find((c) => c.id === stStruct.category_id)!;
    const cls = store.classrooms.find((c) => c.id === stStruct.classroom_id)!;
    const today = new Date();
    const monthLabel = today.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const title = `${cat.name} · ${monthLabel}`;
    const due_date = isoDate(addDays(today, 10));

    const students = store.students.filter(
      (s) => s.classroom_id === stStruct.classroom_id && s.status === "ACTIVE"
    );
    let created = 0;
    for (const st of students) {
      const exists = store.feeInvoices.some(
        (i) => i.student_id === st.id && i.category_id === cat.id && i.title === title
      );
      if (!exists) {
        const id = allocId("feeInvoices");
        store.feeInvoices.unshift({
          id,
          invoice_number: `INV-2026-${String(id).padStart(4, "0")}`,
          student_id: st.id,
          academic_year_id: stStruct.academic_year_id,
          category_id: cat.id,
          title,
          due_date,
          amount: stStruct.amount,
          discount: 0,
          scholarship_note: "",
          paid_amount: 0,
          status: "UNPAID",
          updated_at: new Date().toISOString(),
        });
        created++;
      }
    }
    addFlash(req, "success", `Generated ${created} invoices for ${cls.name} (${cat.name}).`);
    return res.redirect("/fees/");
  }
);

// Accounting
feesAccountingRouter.get(
  "/accounting/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (_req, res) => {
    const todayIso = isoDate(new Date());
    const monthPrefix = todayIso.slice(0, 7);

    const income_today = store.incomes
      .filter((i) => i.date === todayIso)
      .reduce((s, i) => s + i.amount, 0);
    const expense_today = store.expenses
      .filter((e) => e.date === todayIso)
      .reduce((s, e) => s + e.amount, 0);
    const income_month = store.incomes
      .filter((i) => i.date.startsWith(monthPrefix))
      .reduce((s, i) => s + i.amount, 0);
    const expense_month = store.expenses
      .filter((e) => e.date.startsWith(monthPrefix))
      .reduce((s, e) => s + e.amount, 0);

    res.render("accounting/overview", {
      page_title: "Financial Accounting & Ledger",
      income_today,
      expense_today,
      balance_today: income_today - expense_today,
      income_month,
      expense_month,
      balance_month: income_month - expense_month,
      incomes: [...store.incomes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
      expenses: [...store.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
      income_categories: INCOME_CATEGORIES,
      expense_categories: EXPENSE_CATEGORIES,
      todayIso,
    });
  }
);

feesAccountingRouter.post(
  "/accounting/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (req, res) => {
    const user = (req as RequestWithAuth).currentUser!;
    const tx_type = String(req.body.tx_type || "");
    const title = String(req.body.title || "").trim();
    const amount = Number(req.body.amount) || 0;
    const date = String(req.body.date || isoDate(new Date()));

    if (tx_type === "income" && title && amount > 0) {
      const id = allocId("incomes");
      const ref = `INC-2026-${String(id).padStart(4, "0")}`;
      store.incomes.unshift({
        id,
        reference_no: ref,
        title,
        category: (String(req.body.category || "OTHER") as any),
        amount,
        date,
        source: String(req.body.source || "").trim(),
        recorded_by_id: user.id,
      });
      addFlash(req, "success", `Income ${ref} recorded.`);
    } else if (tx_type === "expense" && title && amount > 0) {
      const id = allocId("expenses");
      const ref = `EXP-2026-${String(id).padStart(4, "0")}`;
      store.expenses.unshift({
        id,
        reference_no: ref,
        title,
        category: (String(req.body.category || "OTHER") as any),
        amount,
        date,
        vendor: String(req.body.vendor || "").trim(),
        recorded_by_id: user.id,
      });
      addFlash(req, "success", `Expense ${ref} recorded.`);
    }
    res.redirect("/accounting/");
  }
);

feesAccountingRouter.get(
  "/accounting/incomes/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (req, res) => {
    const cat = String(req.query.category || "").trim();
    let list = [...store.incomes].sort((a, b) => b.date.localeCompare(a.date));
    if (cat) list = list.filter((i) => i.category === cat);
    const total = list.reduce((s, i) => s + i.amount, 0);
    const enriched = list.map((row) => ({
      ...row,
      category_label: INCOME_CATEGORIES.find(([c]) => c === row.category)?.[1] || row.category,
    }));
    res.render("accounting/ledger_list", {
      page_title: "Income Ledger",
      kind: "income",
      page_obj: paginate(enriched, req.query.page, 20, req.query),
      categories: INCOME_CATEGORIES,
      cat,
      total,
    });
  }
);

feesAccountingRouter.get(
  "/accounting/expenses/",
  requireRoles("SUPER_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
  (req, res) => {
    const cat = String(req.query.category || "").trim();
    let list = [...store.expenses].sort((a, b) => b.date.localeCompare(a.date));
    if (cat) list = list.filter((e) => e.category === cat);
    const total = list.reduce((s, e) => s + e.amount, 0);
    const enriched = list.map((row) => ({
      ...row,
      category_label: EXPENSE_CATEGORIES.find(([c]) => c === row.category)?.[1] || row.category,
    }));
    res.render("accounting/ledger_list", {
      page_title: "Expense Ledger",
      kind: "expense",
      page_obj: paginate(enriched, req.query.page, 20, req.query),
      categories: EXPENSE_CATEGORIES,
      cat,
      total,
    });
  }
);
