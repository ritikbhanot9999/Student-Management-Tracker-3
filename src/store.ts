import crypto from "crypto";

export type RoleCode =
  | "SUPER_ADMIN"
  | "PRINCIPAL"
  | "TEACHER"
  | "ACCOUNTANT"
  | "RECEPTIONIST"
  | "PARENT";

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: "Super Admin",
  PRINCIPAL: "Principal",
  TEACHER: "Teacher",
  ACCOUNTANT: "Accountant",
  RECEPTIONIST: "Receptionist",
  PARENT: "Parent",
};

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: RoleCode;
  department: string;
  phone: string;
  address: string;
  is_active: boolean;
  is_superuser: boolean;
  password_hash: string;
}

export interface School {
  name: string;
  code: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  subscription_plan: string;
  student_capacity: number;
  established_year: number;
  currency_symbol: string;
}

export interface AcademicYear {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

export interface Staff {
  id: number;
  employee_id: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  is_teacher: boolean;
  employment_status: "ACTIVE" | "ON_LEAVE" | "RESIGNED";
  monthly_salary: number;
  joining_date: string;
  qualifications: string;
  address: string;
  user_id: number | null;
}

export interface ClassRoom {
  id: number;
  name: string;
  numeric_level: number;
  capacity: number;
  description: string;
}

export interface Section {
  id: number;
  classroom_id: number;
  name: string;
  room_number: string;
  class_teacher_id: number | null;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  department: string;
}

export interface TeacherSubjectAssignment {
  id: number;
  teacher_id: number;
  subject_id: number;
  classroom_id: number;
  section_id: number | null;
  academic_year_id: number;
}

export interface TimetableSlot {
  id: number;
  classroom_id: number;
  section_id: number;
  subject_id: number;
  teacher_id: number | null;
  day_of_week: "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";
  start_time: string;
  end_time: string;
  room: string;
}

export interface ParentProfile {
  id: number;
  full_name: string;
  relationship: "FATHER" | "MOTHER" | "GUARDIAN";
  phone: string;
  email: string;
  occupation: string;
  address: string;
  emergency_contact: string;
  user_id: number | null;
}

export interface Student {
  id: number;
  admission_number: string;
  full_name: string;
  date_of_birth: string;
  gender: "M" | "F" | "O";
  classroom_id: number;
  section_id: number;
  academic_year_id: number;
  roll_number: string;
  admission_date: string;
  parent_id: number | null;
  guardian_name: string;
  guardian_relation: string;
  contact_number: string;
  email: string;
  address: string;
  emergency_contact: string;
  status: "ACTIVE" | "ARCHIVED" | "GRADUATED" | "TRANSFERRED";
  photo_url?: string;
}

export interface StudentHealthRecord {
  student_id: number;
  blood_group: string;
  allergies: string;
  chronic_conditions: string;
  medications: string;
  doctor_name: string;
  doctor_phone: string;
  insurance_info: string;
  notes: string;
}

export interface StudentDocument {
  id: number;
  student_id: number;
  title: string;
  category: "BIRTH_CERT" | "TRANSCRIPT" | "ID_PROOF" | "MEDICAL" | "OTHER";
  created_at: string;
}

export interface AdmissionApplication {
  id: number;
  application_number: string;
  applicant_name: string;
  date_of_birth: string;
  gender: "M" | "F" | "O";
  applying_for_class_id: number;
  academic_year_id: number;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  address: string;
  previous_school: string;
  status: "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "ENROLLED";
  remarks: string;
  enrolled_student_id: number | null;
  reviewed_by_id: number | null;
  created_at: string;
}

export interface StudentAttendance {
  id: number;
  student_id: number;
  classroom_id: number;
  section_id: number;
  academic_year_id: number;
  date: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
  remarks: string;
  marked_by_id: number | null;
}

export interface StaffAttendance {
  id: number;
  staff_id: number;
  date: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "ON_LEAVE";
  check_in: string;
  check_out: string;
  remarks: string;
  marked_by_id: number | null;
}

export interface FeeCategory {
  id: number;
  code: string;
  name: string;
  description: string;
}

export interface FeeStructure {
  id: number;
  academic_year_id: number;
  classroom_id: number;
  category_id: number;
  amount: number;
  due_day: number;
}

export interface FeeInvoice {
  id: number;
  invoice_number: string;
  student_id: number;
  academic_year_id: number;
  category_id: number;
  title: string;
  due_date: string;
  amount: number;
  discount: number;
  scholarship_note: string;
  paid_amount: number;
  status: "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE";
  updated_at: string;
}

export interface Payment {
  id: number;
  receipt_number: string;
  invoice_id: number;
  student_id: number;
  amount: number;
  payment_date: string;
  payment_method: "CASH" | "CARD" | "BANK_TRANSFER" | "ONLINE";
  reference_no: string;
  notes: string;
  received_by_id: number | null;
}

export interface Income {
  id: number;
  reference_no: string;
  title: string;
  category: "TUITION_FEES" | "ADMISSION_FEES" | "GRANTS" | "OTHER";
  amount: number;
  date: string;
  source: string;
  recorded_by_id: number | null;
}

export interface Expense {
  id: number;
  reference_no: string;
  title: string;
  category: "PAYROLL" | "UTILITIES" | "SUPPLIES" | "MAINTENANCE" | "OTHER";
  amount: number;
  date: string;
  vendor: string;
  recorded_by_id: number | null;
}

export interface Examination {
  id: number;
  name: string;
  academic_year_id: number;
  term: string;
  start_date: string;
  end_date: string;
  is_published: boolean;
}

export interface Marks {
  id: number;
  examination_id: number;
  student_id: number;
  subject_id: number;
  marks_obtained: number;
  max_marks: number;
  remarks: string;
  recorded_by_id: number | null;
}

export interface AcademicEvent {
  id: number;
  title: string;
  academic_year_id: number;
  event_type: "EVENT" | "HOLIDAY" | "EXAM" | "MEETING";
  start_date: string;
  end_date: string;
  description: string;
}

export interface Homework {
  id: number;
  title: string;
  classroom_id: number;
  section_id: number | null;
  subject_id: number;
  teacher_id: number | null;
  due_date: string;
  description: string;
}

export interface StudyMaterial {
  id: number;
  title: string;
  classroom_id: number;
  subject_id: number;
  uploaded_by_id: number | null;
  description: string;
  external_link: string;
}

export interface Visitor {
  id: number;
  visitor_name: string;
  phone: string;
  purpose: string;
  person_to_meet: string;
  badge_number: string;
  check_in: string;
  check_out: string | null;
  logged_by_id: number | null;
}

export interface Complaint {
  id: number;
  ticket_number: string;
  parent_id: number | null;
  student_id: number | null;
  submitted_by_id: number | null;
  assigned_to_id: number | null;
  subject: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  description: string;
  resolution_notes: string;
  created_at: string;
}

export interface LeaveRequest {
  id: number;
  requester_user_id: number;
  student_id: number | null;
  staff_id: number | null;
  leave_type: "SICK" | "FAMILY" | "OFFICIAL" | "OTHER";
  start_date: string;
  end_date: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewed_by_id: number | null;
  review_notes: string;
}

export interface TaskItem {
  id: number;
  title: string;
  assigned_to_id: number | null;
  created_by_id: number | null;
  due_date: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "TODO" | "IN_PROGRESS" | "DONE";
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  audience: "ALL" | "STAFF" | "PARENTS";
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  is_active: boolean;
  published_by_id: number | null;
  created_at: string;
}

export interface Notification {
  id: number;
  recipient_id: number;
  title: string;
  message: string;
  link: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(derived, "hex"), Buffer.from(expected, "hex"));
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatMonthDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatCurrency(value: number | string | null | undefined, symbol = "$"): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return `${symbol}0.00`;
  return `${symbol}${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return "EM";
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (parts[0] || "EM").slice(0, 2).toUpperCase();
}

export function computeGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 40) return "D";
  return "F";
}

export function userDisplayName(u: User | null | undefined): string {
  if (!u) return "Guest";
  const full = `${u.first_name} ${u.last_name}`.trim();
  return full || u.username;
}

export function getUserPermissions(u: User | null | undefined) {
  if (!u) {
    return {
      is_super_admin: false,
      is_principal: false,
      is_teacher: false,
      is_accountant: false,
      is_receptionist: false,
      is_parent: false,
      is_school_leadership: false,
      can_manage_students: false,
      can_edit_students: false,
      can_manage_admissions: false,
      can_manage_attendance: false,
      can_manage_fees: false,
      can_manage_accounting: false,
      can_manage_staff: false,
      can_manage_academics: false,
      can_view_health_records: false,
    };
  }
  const r = u.role;
  const sup = u.is_superuser || r === "SUPER_ADMIN";
  return {
    is_super_admin: sup,
    is_principal: r === "PRINCIPAL",
    is_teacher: r === "TEACHER",
    is_accountant: r === "ACCOUNTANT",
    is_receptionist: r === "RECEPTIONIST",
    is_parent: r === "PARENT",
    is_school_leadership: sup || r === "PRINCIPAL",
    can_manage_students: sup || ["PRINCIPAL", "TEACHER", "RECEPTIONIST"].includes(r),
    can_edit_students: sup || ["PRINCIPAL", "RECEPTIONIST"].includes(r),
    can_manage_admissions: sup || ["PRINCIPAL", "RECEPTIONIST"].includes(r),
    can_manage_attendance: sup || ["PRINCIPAL", "TEACHER", "RECEPTIONIST"].includes(r),
    can_manage_fees: sup || ["PRINCIPAL", "ACCOUNTANT", "RECEPTIONIST"].includes(r),
    can_manage_accounting: sup || ["PRINCIPAL", "ACCOUNTANT"].includes(r),
    can_manage_staff: sup || r === "PRINCIPAL",
    can_manage_academics: sup || ["PRINCIPAL", "TEACHER"].includes(r),
    can_view_health_records: sup || ["PRINCIPAL", "TEACHER"].includes(r),
  };
}

export interface AppStore {
  school: School;
  academicYears: AcademicYear[];
  users: User[];
  staff: Staff[];
  classrooms: ClassRoom[];
  sections: Section[];
  subjects: Subject[];
  teacherAssignments: TeacherSubjectAssignment[];
  timetable: TimetableSlot[];
  parents: ParentProfile[];
  students: Student[];
  healthRecords: StudentHealthRecord[];
  studentDocuments: StudentDocument[];
  admissions: AdmissionApplication[];
  studentAttendance: StudentAttendance[];
  staffAttendance: StaffAttendance[];
  feeCategories: FeeCategory[];
  feeStructures: FeeStructure[];
  feeInvoices: FeeInvoice[];
  payments: Payment[];
  incomes: Income[];
  expenses: Expense[];
  examinations: Examination[];
  marks: Marks[];
  events: AcademicEvent[];
  homework: Homework[];
  studyMaterials: StudyMaterial[];
  visitors: Visitor[];
  complaints: Complaint[];
  leaveRequests: LeaveRequest[];
  tasks: TaskItem[];
  announcements: Announcement[];
  notifications: Notification[];
  sessions: Map<string, { userId: number; flash: Array<{ type: string; text: string }> }>;
  nextId: Record<string, number>;
}

export const DEMO_PASSWORD = process.env.EDUMANAGE_DEMO_PASSWORD?.trim() || "DemoPass12345";

function createSeededStore(): AppStore {
  const today = new Date();
  const todayIso = isoDate(today);
  const demoHash = hashPassword(DEMO_PASSWORD);

  const school: School = {
    name: "Oakridge International Academy",
    code: "OAK-2026",
    email: "office@oakridge.edu",
    phone: "+1 (555) 234-8900",
    address: "420 Academy Boulevard, Springfield",
    website: "https://oakridge.edu",
    subscription_plan: "Enterprise Campus Plan",
    student_capacity: 1200,
    established_year: 1998,
    currency_symbol: "$",
  };

  const academicYears: AcademicYear[] = [
    { id: 1, name: "2025-2026", start_date: "2025-08-01", end_date: "2026-06-30", is_current: false },
    { id: 2, name: "2026-2027", start_date: "2026-08-01", end_date: "2027-06-30", is_current: true },
  ];

  const users: User[] = [
    {
      id: 1,
      username: "admin",
      email: "admin@oakridge.edu",
      first_name: "Eleanor",
      last_name: "Vance",
      role: "SUPER_ADMIN",
      department: "Administration",
      phone: "+1-555-0100",
      address: "420 Academy Boulevard",
      is_active: true,
      is_superuser: true,
      password_hash: demoHash,
    },
    {
      id: 2,
      username: "principal",
      email: "principal@oakridge.edu",
      first_name: "Margaret",
      last_name: "Holloway",
      role: "PRINCIPAL",
      department: "Administration",
      phone: "+1-555-0101",
      address: "420 Academy Boulevard",
      is_active: true,
      is_superuser: false,
      password_hash: demoHash,
    },
    {
      id: 3,
      username: "teacher",
      email: "teacher@oakridge.edu",
      first_name: "Clara",
      last_name: "Bennett",
      role: "TEACHER",
      department: "Mathematics",
      phone: "+1-555-0102",
      address: "112 Faculty Lane",
      is_active: true,
      is_superuser: false,
      password_hash: demoHash,
    },
    {
      id: 4,
      username: "accountant",
      email: "accountant@oakridge.edu",
      first_name: "Marcus",
      last_name: "Sterling",
      role: "ACCOUNTANT",
      department: "Finance",
      phone: "+1-555-0107",
      address: "85 Commerce St",
      is_active: true,
      is_superuser: false,
      password_hash: demoHash,
    },
    {
      id: 5,
      username: "reception",
      email: "reception@oakridge.edu",
      first_name: "Nadia",
      last_name: "Kowalski",
      role: "RECEPTIONIST",
      department: "Front Desk",
      phone: "+1-555-0108",
      address: "214 Oak St",
      is_active: true,
      is_superuser: false,
      password_hash: demoHash,
    },
    {
      id: 6,
      username: "parent",
      email: "parent@oakridge.edu",
      first_name: "David",
      last_name: "Mercer",
      role: "PARENT",
      department: "",
      phone: "+1-555-3001",
      address: "742 Evergreen Terrace, Springfield",
      is_active: true,
      is_superuser: false,
      password_hash: demoHash,
    },
  ];

  const staff: Staff[] = [
    {
      id: 1,
      employee_id: "EMP-2026-001",
      full_name: "Dr. Margaret Holloway",
      email: "principal@oakridge.edu",
      phone: "+1-555-0101",
      department: "ADMINISTRATION",
      designation: "Principal",
      is_teacher: false,
      employment_status: "ACTIVE",
      monthly_salary: 9200,
      joining_date: isoDate(addDays(today, -365 * 2)),
      qualifications: "Ph.D. Educational Leadership",
      address: "420 Academy Boulevard",
      user_id: 2,
    },
    {
      id: 2,
      employee_id: "EMP-2026-002",
      full_name: "Clara Bennett",
      email: "teacher@oakridge.edu",
      phone: "+1-555-0102",
      department: "MATHEMATICS",
      designation: "Senior Mathematics Teacher",
      is_teacher: true,
      employment_status: "ACTIVE",
      monthly_salary: 5600,
      joining_date: isoDate(addDays(today, -365 * 3)),
      qualifications: "M.Ed. / B.Sc. (Hons)",
      address: "112 Faculty Lane",
      user_id: 3,
    },
    {
      id: 3,
      employee_id: "EMP-2026-003",
      full_name: "Dr. Julian Brooks",
      email: "j.brooks@oakridge.edu",
      phone: "+1-555-0103",
      department: "SCIENCE",
      designation: "Head of Sciences",
      is_teacher: true,
      employment_status: "ACTIVE",
      monthly_salary: 6100,
      joining_date: isoDate(addDays(today, -365 * 4)),
      qualifications: "Ph.D. Physics",
      address: "19 Campus Drive",
      user_id: null,
    },
    {
      id: 4,
      employee_id: "EMP-2026-004",
      full_name: "Elena Rostova",
      email: "e.rostova@oakridge.edu",
      phone: "+1-555-0104",
      department: "HUMANITIES",
      designation: "English Literature Lead",
      is_teacher: true,
      employment_status: "ACTIVE",
      monthly_salary: 5400,
      joining_date: isoDate(addDays(today, -365)),
      qualifications: "M.A. English Literature",
      address: "45 Maple Ave",
      user_id: null,
    },
    {
      id: 5,
      employee_id: "EMP-2026-005",
      full_name: "Samuel Okafor",
      email: "s.okafor@oakridge.edu",
      phone: "+1-555-0105",
      department: "SCIENCE",
      designation: "Physics & Robotics Instructor",
      is_teacher: true,
      employment_status: "ACTIVE",
      monthly_salary: 5500,
      joining_date: isoDate(addDays(today, -365 * 2)),
      qualifications: "M.Sc. Applied Physics",
      address: "88 Cedar Rd",
      user_id: null,
    },
    {
      id: 6,
      employee_id: "EMP-2026-006",
      full_name: "Priya Nair",
      email: "p.nair@oakridge.edu",
      phone: "+1-555-0106",
      department: "ACADEMICS",
      designation: "Computer Science Teacher",
      is_teacher: true,
      employment_status: "ACTIVE",
      monthly_salary: 5700,
      joining_date: isoDate(addDays(today, -365 * 3)),
      qualifications: "M.Tech Computer Science",
      address: "301 Pine St",
      user_id: null,
    },
    {
      id: 7,
      employee_id: "EMP-2026-007",
      full_name: "Marcus Sterling",
      email: "accountant@oakridge.edu",
      phone: "+1-555-0107",
      department: "FINANCE",
      designation: "Chief School Accountant",
      is_teacher: false,
      employment_status: "ACTIVE",
      monthly_salary: 6400,
      joining_date: isoDate(addDays(today, -365 * 4)),
      qualifications: "CPA / MBA Finance",
      address: "85 Commerce St",
      user_id: 4,
    },
    {
      id: 8,
      employee_id: "EMP-2026-008",
      full_name: "Nadia Kowalski",
      email: "reception@oakridge.edu",
      phone: "+1-555-0108",
      department: "SUPPORT",
      designation: "Admissions & Front Desk Coordinator",
      is_teacher: false,
      employment_status: "ACTIVE",
      monthly_salary: 4100,
      joining_date: isoDate(addDays(today, -365)),
      qualifications: "B.A. Communications",
      address: "214 Oak St",
      user_id: 5,
    },
  ];

  const classrooms: ClassRoom[] = [
    { id: 1, name: "Grade 7", numeric_level: 7, capacity: 35, description: "Secondary Grade 7 cohort" },
    { id: 2, name: "Grade 8", numeric_level: 8, capacity: 35, description: "Secondary Grade 8 cohort" },
    { id: 3, name: "Grade 9", numeric_level: 9, capacity: 40, description: "Secondary Grade 9 cohort" },
    { id: 4, name: "Grade 10", numeric_level: 10, capacity: 40, description: "Secondary Grade 10 cohort" },
    { id: 5, name: "Grade 11", numeric_level: 11, capacity: 35, description: "Secondary Grade 11 cohort" },
    { id: 6, name: "Grade 12", numeric_level: 12, capacity: 35, description: "Secondary Grade 12 cohort" },
  ];

  const teachers = staff.filter((s) => s.is_teacher);
  const sections: Section[] = [];
  let secId = 1;
  classrooms.forEach((cls, idx) => {
    ["A", "B"].forEach((secName, secIdx) => {
      sections.push({
        id: secId++,
        classroom_id: cls.id,
        name: secName,
        room_number: `${cls.numeric_level}0${secIdx + 1}`,
        class_teacher_id: teachers[(idx + secIdx) % teachers.length].id,
      });
    });
  });

  const subjects: Subject[] = [
    { id: 1, name: "Mathematics", code: "MATH-101", department: "Mathematics" },
    { id: 2, name: "Physics", code: "PHYS-102", department: "Science" },
    { id: 3, name: "English Literature", code: "ENG-103", department: "Humanities" },
    { id: 4, name: "Computer Science", code: "CS-104", department: "Technology" },
    { id: 5, name: "Chemistry", code: "CHEM-105", department: "Science" },
    { id: 6, name: "World History", code: "HIST-106", department: "Humanities" },
  ];

  const teacherAssignments: TeacherSubjectAssignment[] = [];
  let assignId = 1;
  classrooms.slice(0, 4).forEach((cls) => {
    const firstSec = sections.find((s) => s.classroom_id === cls.id)!;
    subjects.slice(0, 4).forEach((sub, sIdx) => {
      teacherAssignments.push({
        id: assignId++,
        teacher_id: teachers[sIdx % teachers.length].id,
        subject_id: sub.id,
        classroom_id: cls.id,
        section_id: firstSec.id,
        academic_year_id: 2,
      });
    });
  });

  const timetable: TimetableSlot[] = [];
  const g10SecA = sections.find((s) => s.classroom_id === 4 && s.name === "A")!;
  const days: Array<"MON" | "TUE" | "WED" | "THU" | "FRI"> = ["MON", "TUE", "WED", "THU", "FRI"];
  const slots = [
    ["08:30", "09:20"],
    ["09:30", "10:20"],
    ["10:40", "11:30"],
    ["11:40", "12:30"],
  ];
  let ttId = 1;
  days.forEach((dayCode, dIdx) => {
    slots.forEach(([stT, enT], slIdx) => {
      timetable.push({
        id: ttId++,
        classroom_id: 4,
        section_id: g10SecA.id,
        subject_id: subjects[(dIdx + slIdx) % subjects.length].id,
        teacher_id: teachers[(dIdx + slIdx) % teachers.length].id,
        day_of_week: dayCode,
        start_time: stT,
        end_time: enT,
        room: g10SecA.room_number,
      });
    });
  });

  const parents: ParentProfile[] = [
    { id: 1, full_name: "David Mercer", relationship: "FATHER", phone: "+1-555-3001", email: "parent@oakridge.edu", occupation: "Architect", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3001", user_id: 6 },
    { id: 2, full_name: "Sophia Alverez", relationship: "MOTHER", phone: "+1-555-3002", email: "s.alverez@example.com", occupation: "Pediatrician", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3002", user_id: null },
    { id: 3, full_name: "Arthur Pendelton", relationship: "FATHER", phone: "+1-555-3003", email: "a.pendelton@example.com", occupation: "Civil Engineer", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3003", user_id: null },
    { id: 4, full_name: "Mei-Ling Chen", relationship: "MOTHER", phone: "+1-555-3004", email: "m.chen@example.com", occupation: "Financial Analyst", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3004", user_id: null },
    { id: 5, full_name: "Kwame Boateng", relationship: "FATHER", phone: "+1-555-3005", email: "k.boateng@example.com", occupation: "Software Director", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3005", user_id: null },
    { id: 6, full_name: "Hannah Lindqvist", relationship: "MOTHER", phone: "+1-555-3006", email: "h.lindqvist@example.com", occupation: "University Lecturer", address: "742 Evergreen Terrace, Springfield", emergency_contact: "+1-555-3006", user_id: null },
  ];

  const rawStudents: Array<[string, string, "F" | "M", number, string, string, number]> = [
    ["Maya Mercer", "2010-04-14", "F", 4, "A", "101", 1],
    ["Liam Mercer", "2012-09-22", "M", 2, "A", "102", 1],
    ["Mateo Alverez", "2010-07-03", "M", 4, "A", "103", 2],
    ["Chloe Pendelton", "2011-01-19", "F", 3, "A", "104", 3],
    ["Ethan Chen", "2009-11-08", "M", 5, "A", "105", 4],
    ["Amara Boateng", "2010-06-27", "F", 4, "B", "106", 5],
    ["Lucas Lindqvist", "2013-03-12", "M", 1, "A", "107", 6],
    ["Zoe Patel", "2011-08-05", "F", 3, "B", "108", 2],
    ["Noah Kim", "2008-12-01", "M", 6, "A", "109", 4],
    ["Aria Montgomery", "2012-05-17", "F", 2, "B", "110", 5],
    ["Oliver Brooks", "2010-02-25", "M", 4, "A", "111", 3],
    ["Sienna Gallagher", "2009-10-09", "F", 5, "B", "112", 6],
  ];

  const students: Student[] = [];
  const healthRecords: StudentHealthRecord[] = [];
  rawStudents.forEach(([name, dob, gender, clsId, secLetter, roll, parentId], idx) => {
    const sec = sections.find((s) => s.classroom_id === clsId && s.name === secLetter)!;
    const par = parents.find((p) => p.id === parentId)!;
    const id = idx + 1;
    students.push({
      id,
      admission_number: `ADM-2026-${String(id).padStart(4, "0")}`,
      full_name: name,
      date_of_birth: dob,
      gender,
      classroom_id: clsId,
      section_id: sec.id,
      academic_year_id: 2,
      roll_number: roll,
      admission_date: isoDate(addDays(today, -180)),
      parent_id: par.id,
      guardian_name: par.full_name,
      guardian_relation: par.relationship === "FATHER" ? "Father" : par.relationship === "MOTHER" ? "Mother" : "Guardian",
      contact_number: par.phone,
      email: par.email,
      address: par.address,
      emergency_contact: par.emergency_contact,
      status: "ACTIVE",
    });
    healthRecords.push({
      student_id: id,
      blood_group: Number(roll) % 2 ? "O+" : "A+",
      allergies: Number(roll) % 3 ? "None reported" : "Peanuts (mild)",
      chronic_conditions: "None",
      medications: "None",
      doctor_name: "Dr. Emily Carter",
      doctor_phone: "+1-555-8800",
      insurance_info: "BlueCross Family PPO",
      notes: "Annual physical cleared",
    });
  });

  const admissions: AdmissionApplication[] = [
    {
      id: 1,
      application_number: "APP-2026-0001",
      applicant_name: "Isabella Rossi",
      date_of_birth: "2011-05-18",
      gender: "F",
      applying_for_class_id: 3,
      academic_year_id: 2,
      parent_name: "Marco Rossi",
      parent_email: "m.rossi@example.com",
      parent_phone: "+1-555-4101",
      address: "188 Maple Avenue, Springfield",
      previous_school: "Westfield Preparatory",
      status: "PENDING",
      remarks: "",
      enrolled_student_id: null,
      reviewed_by_id: null,
      created_at: isoDate(addDays(today, -2)),
    },
    {
      id: 2,
      application_number: "APP-2026-0002",
      applicant_name: "Aiden O'Connor",
      date_of_birth: "2010-09-02",
      gender: "M",
      applying_for_class_id: 4,
      academic_year_id: 2,
      parent_name: "Claire O'Connor",
      parent_email: "c.oconnor@example.com",
      parent_phone: "+1-555-4102",
      address: "188 Maple Avenue, Springfield",
      previous_school: "Westfield Preparatory",
      status: "UNDER_REVIEW",
      remarks: "Transcripts verified, interview scheduled.",
      enrolled_student_id: null,
      reviewed_by_id: 2,
      created_at: isoDate(addDays(today, -4)),
    },
    {
      id: 3,
      application_number: "APP-2026-0003",
      applicant_name: "Nadia Al-Mansoor",
      date_of_birth: "2012-11-23",
      gender: "F",
      applying_for_class_id: 2,
      academic_year_id: 2,
      parent_name: "Tariq Al-Mansoor",
      parent_email: "t.mansoor@example.com",
      parent_phone: "+1-555-4103",
      address: "188 Maple Avenue, Springfield",
      previous_school: "Westfield Preparatory",
      status: "APPROVED",
      remarks: "Ready for section assignment.",
      enrolled_student_id: null,
      reviewed_by_id: 2,
      created_at: isoDate(addDays(today, -6)),
    },
  ];

  // Student Attendance for last 7 days (intentionally leave Grade 7 unmarked today!)
  const studentAttendance: StudentAttendance[] = [];
  let attId = 1;
  for (let offset = 6; offset >= 0; offset--) {
    const d = isoDate(addDays(today, -offset));
    students.forEach((st, idx) => {
      if (offset === 0 && st.classroom_id === 1) return; // Grade 7 unmarked today
      let status: StudentAttendance["status"] = "PRESENT";
      if ((idx + offset) % 7 === 0) status = "ABSENT";
      else if ((idx + offset) % 11 === 0) status = "LATE";
      studentAttendance.push({
        id: attId++,
        student_id: st.id,
        classroom_id: st.classroom_id,
        section_id: st.section_id,
        academic_year_id: 2,
        date: d,
        status,
        remarks: "",
        marked_by_id: 3,
      });
    });
  }

  const staffAttendance: StaffAttendance[] = staff.map((member, idx) => ({
    id: idx + 1,
    staff_id: member.id,
    date: todayIso,
    status: idx === 4 ? "ON_LEAVE" : "PRESENT",
    check_in: idx === 4 ? "" : "07:50",
    check_out: "",
    remarks: idx === 4 ? "Approved seminar leave" : "",
    marked_by_id: 5,
  }));

  const feeCategories: FeeCategory[] = [
    { id: 1, code: "TUITION", name: "Monthly Tuition Fee", description: "Standard academic tuition" },
    { id: 2, code: "LAB", name: "Science & Tech Lab Fee", description: "Laboratory consumables and equipment" },
    { id: 3, code: "TRANS", name: "Campus Bus Service", description: "Monthly school bus subscription" },
  ];

  const feeStructures: FeeStructure[] = [];
  let fsId = 1;
  classrooms.forEach((cls) => {
    feeStructures.push({
      id: fsId++,
      academic_year_id: 2,
      classroom_id: cls.id,
      category_id: 1,
      amount: 650 + cls.numeric_level * 25,
      due_day: 10,
    });
    feeStructures.push({
      id: fsId++,
      academic_year_id: 2,
      classroom_id: cls.id,
      category_id: 2,
      amount: 120,
      due_day: 15,
    });
  });

  const monthLabel = today.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const feeInvoices: FeeInvoice[] = [];
  const payments: Payment[] = [];
  const incomes: Income[] = [];
  let payId = 1;
  let incId = 1;

  students.forEach((st, idx) => {
    const discount = idx % 5 === 0 ? 100 : 0;
    const amount = 850;
    const net = amount - discount;
    const dueDate = isoDate(idx % 4 === 0 ? addDays(today, -3) : addDays(today, 10));
    let paid = 0;
    let status: FeeInvoice["status"] = dueDate < todayIso ? "OVERDUE" : "UNPAID";

    const invId = idx + 1;
    if (idx < 6) {
      paid = net;
      status = "PAID";
      const pDate = isoDate(addDays(today, -(idx % 3)));
      payments.push({
        id: payId,
        receipt_number: `RCPT-2026-${String(payId).padStart(4, "0")}`,
        invoice_id: invId,
        student_id: st.id,
        amount: net,
        payment_date: pDate,
        payment_method: "BANK_TRANSFER",
        reference_no: `TXN-${1000 + payId}`,
        notes: "Full settlement",
        received_by_id: 4,
      });
      incomes.push({
        id: incId,
        reference_no: `INC-2026-${String(incId).padStart(4, "0")}`,
        title: `Fee Payment · ${st.full_name} (INV-2026-${String(invId).padStart(4, "0")})`,
        category: "TUITION_FEES",
        amount: net,
        date: pDate,
        source: st.admission_number,
        recorded_by_id: 4,
      });
      payId++;
      incId++;
    } else if (idx === 6 || idx === 7) {
      paid = 400;
      status = dueDate < todayIso ? "OVERDUE" : "PARTIAL";
      payments.push({
        id: payId,
        receipt_number: `RCPT-2026-${String(payId).padStart(4, "0")}`,
        invoice_id: invId,
        student_id: st.id,
        amount: 400,
        payment_date: todayIso,
        payment_method: "CARD",
        reference_no: `TXN-${1000 + payId}`,
        notes: "Partial installment 1",
        received_by_id: 4,
      });
      incomes.push({
        id: incId,
        reference_no: `INC-2026-${String(incId).padStart(4, "0")}`,
        title: `Fee Payment · ${st.full_name} (INV-2026-${String(invId).padStart(4, "0")})`,
        category: "TUITION_FEES",
        amount: 400,
        date: todayIso,
        source: st.admission_number,
        recorded_by_id: 4,
      });
      payId++;
      incId++;
    }

    feeInvoices.push({
      id: invId,
      invoice_number: `INV-2026-${String(invId).padStart(4, "0")}`,
      student_id: st.id,
      academic_year_id: 2,
      category_id: 1,
      title: `Tuition Fee · ${monthLabel}`,
      due_date: dueDate,
      amount,
      discount,
      scholarship_note: idx % 5 === 0 ? "Academic Merit Grant" : "",
      paid_amount: paid,
      status,
      updated_at: new Date().toISOString(),
    });
  });

  const expenses: Expense[] = [];
  let expId = 1;
  const monthlyOps: Array<[number, number, number]> = [
    [5, 42500, 31200],
    [4, 44800, 32900],
    [3, 46200, 33400],
    [2, 45100, 31800],
    [1, 48900, 34100],
  ];
  for (const [mOff, incAmt, expAmt] of monthlyOps) {
    let yr = today.getFullYear();
    let mo = today.getMonth() + 1 - mOff;
    while (mo <= 0) {
      mo += 12;
      yr -= 1;
    }
    const dRef = `${yr}-${String(mo).padStart(2, "0")}-15`;
    const mStr = new Date(yr, mo - 1, 15).toLocaleDateString("en-US", { month: "short", year: "numeric" });
    incomes.push({
      id: incId,
      reference_no: `INC-2026-${String(incId).padStart(4, "0")}`,
      title: `Monthly Tuition Batch · ${mStr}`,
      category: "TUITION_FEES",
      amount: incAmt,
      date: dRef,
      source: "Student Billing",
      recorded_by_id: 4,
    });
    incId++;
    expenses.push({
      id: expId,
      reference_no: `EXP-2026-${String(expId).padStart(4, "0")}`,
      title: `Faculty & Staff Payroll · ${mStr}`,
      category: "PAYROLL",
      amount: expAmt,
      date: dRef,
      vendor: "Internal Payroll",
      recorded_by_id: 4,
    });
    expId++;
  }
  expenses.push({
    id: expId,
    reference_no: `EXP-2026-${String(expId).padStart(4, "0")}`,
    title: "Campus Solar & Electricity Settlement",
    category: "UTILITIES",
    amount: 1840,
    date: todayIso,
    vendor: "Springfield Power Co.",
    recorded_by_id: 4,
  });
  expId++;
  expenses.push({
    id: expId,
    reference_no: `EXP-2026-${String(expId).padStart(4, "0")}`,
    title: "Chemistry Lab Reagents & Microscope Lenses",
    category: "SUPPLIES",
    amount: 640,
    date: isoDate(addDays(today, -2)),
    vendor: "EduScience Supply",
    recorded_by_id: 4,
  });
  expId++;

  const examinations: Examination[] = [
    {
      id: 1,
      name: "Mid-Term Assessment",
      academic_year_id: 2,
      term: "Fall Term",
      start_date: isoDate(addDays(today, -21)),
      end_date: isoDate(addDays(today, -14)),
      is_published: true,
    },
  ];

  const marks: Marks[] = [];
  let markId = 1;
  students.slice(0, 6).forEach((st) => {
    subjects.slice(0, 4).forEach((sub, sIdx) => {
      const score = 76 + ((st.id * 7 + sIdx * 5) % 23);
      marks.push({
        id: markId++,
        examination_id: 1,
        student_id: st.id,
        subject_id: sub.id,
        marks_obtained: score,
        max_marks: 100,
        remarks: "Consistent effort",
        recorded_by_id: 3,
      });
    });
  });

  const events: AcademicEvent[] = [
    {
      id: 1,
      title: "Annual Science & Innovation Fair",
      academic_year_id: 2,
      event_type: "EVENT",
      start_date: isoDate(addDays(today, 14)),
      end_date: isoDate(addDays(today, 15)),
      description: "Student robotics, physics, and environmental projects showcase.",
    },
    {
      id: 2,
      title: "Parent-Teacher Conference",
      academic_year_id: 2,
      event_type: "MEETING",
      start_date: isoDate(addDays(today, 7)),
      end_date: isoDate(addDays(today, 7)),
      description: "Mid-term academic progress review with parents.",
    },
  ];

  const homework: Homework[] = [
    {
      id: 1,
      title: "Quadratic Functions Problem Set #4",
      classroom_id: 4,
      section_id: g10SecA.id,
      subject_id: 1,
      teacher_id: teachers[0].id,
      due_date: isoDate(addDays(today, 3)),
      description: "Complete exercises 4.1 to 4.18 showing full algebraic steps.",
    },
  ];

  const studyMaterials: StudyMaterial[] = [
    {
      id: 1,
      title: "Grade 10 Physics Formula & Kinematics Guide",
      classroom_id: 4,
      subject_id: 2,
      uploaded_by_id: 3,
      description: "Comprehensive reference sheet for motion graphs and Newton's laws.",
      external_link: "https://oakridge.edu/resources/physics-kinematics",
    },
  ];

  const visitors: Visitor[] = [
    {
      id: 1,
      visitor_name: "Marco Rossi",
      phone: "+1-555-4101",
      purpose: "Admission campus tour & interview",
      person_to_meet: "Nadia Kowalski",
      badge_number: "V-104",
      check_in: new Date().toISOString(),
      check_out: null,
      logged_by_id: 5,
    },
    {
      id: 2,
      visitor_name: "Elena Vance (Auditor)",
      phone: "+1-555-9021",
      purpose: "Quarterly safety inspection",
      person_to_meet: "Dr. Margaret Holloway",
      badge_number: "V-105",
      check_in: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      check_out: new Date(Date.now() - 3600 * 1000).toISOString(),
      logged_by_id: 5,
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 1,
      ticket_number: "TKT-2026-0001",
      parent_id: 1,
      student_id: 1,
      submitted_by_id: 6,
      assigned_to_id: null,
      subject: "Afternoon Bus Route #3 Delay",
      category: "Transport",
      priority: "MEDIUM",
      status: "OPEN",
      description: "Bus #3 has been arriving 15 minutes late at the Oak Street stop this week.",
      resolution_notes: "",
      created_at: todayIso,
    },
  ];

  const leaveRequests: LeaveRequest[] = [
    {
      id: 1,
      requester_user_id: 6,
      student_id: 1,
      staff_id: null,
      leave_type: "FAMILY",
      start_date: isoDate(addDays(today, 5)),
      end_date: isoDate(addDays(today, 6)),
      reason: "Attending family graduation ceremony out of state.",
      status: "PENDING",
      reviewed_by_id: null,
      review_notes: "",
    },
    {
      id: 2,
      requester_user_id: 3,
      student_id: null,
      staff_id: 2,
      leave_type: "OFFICIAL",
      start_date: isoDate(addDays(today, 12)),
      end_date: isoDate(addDays(today, 13)),
      reason: "STEM Curriculum Regional Symposium.",
      status: "PENDING",
      reviewed_by_id: null,
      review_notes: "",
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: 1,
      title: "Verify Grade 7-A morning attendance log",
      assigned_to_id: 3,
      created_by_id: 2,
      due_date: todayIso,
      priority: "HIGH",
      status: "TODO",
    },
    {
      id: 2,
      title: "Reconcile monthly lab fee receipts",
      assigned_to_id: 4,
      created_by_id: 2,
      due_date: isoDate(addDays(today, 2)),
      priority: "MEDIUM",
      status: "IN_PROGRESS",
    },
  ];

  const announcements: Announcement[] = [
    {
      id: 1,
      title: "Mid-Term Report Cards Published",
      content: "Parents and students can now view mid-term examination results and download report cards from the portal.",
      audience: "ALL",
      priority: "IMPORTANT",
      is_active: true,
      published_by_id: 2,
      created_at: todayIso,
    },
    {
      id: 2,
      title: "Parent-Teacher Conference Schedule Open",
      content: "Please confirm your 15-minute conference slot with homeroom teachers by Friday at 4:00 PM.",
      audience: "PARENTS",
      priority: "NORMAL",
      is_active: true,
      published_by_id: 2,
      created_at: todayIso,
    },
  ];

  const notifications: Notification[] = [
    {
      id: 1,
      recipient_id: 1,
      title: "3 Admission Applications Awaiting Review",
      message: "New student applications have been submitted for Grade 8, 9, and 10.",
      link: "/admissions/",
      category: "ADMISSIONS",
      is_read: false,
      created_at: new Date().toISOString(),
    },
    {
      id: 2,
      recipient_id: 1,
      title: "Grade 7-A Attendance Unmarked",
      message: "Today's attendance for Grade 7-A has not been submitted yet.",
      link: "/attendance/students/",
      category: "ATTENDANCE",
      is_read: false,
      created_at: new Date().toISOString(),
    },
  ];

  return {
    school,
    academicYears,
    users,
    staff,
    classrooms,
    sections,
    subjects,
    teacherAssignments,
    timetable,
    parents,
    students,
    healthRecords,
    studentDocuments: [],
    admissions,
    studentAttendance,
    staffAttendance,
    feeCategories,
    feeStructures,
    feeInvoices,
    payments,
    incomes,
    expenses,
    examinations,
    marks,
    events,
    homework,
    studyMaterials,
    visitors,
    complaints,
    leaveRequests,
    tasks,
    announcements,
    notifications,
    sessions: new Map(),
    nextId: {
      academicYears: 3,
      users: 7,
      staff: 9,
      classrooms: 7,
      sections: secId,
      subjects: 7,
      teacherAssignments: assignId,
      timetable: ttId,
      parents: 7,
      students: students.length + 1,
      studentDocuments: 1,
      admissions: 4,
      studentAttendance: attId,
      staffAttendance: staff.length + 1,
      feeCategories: 4,
      feeStructures: fsId,
      feeInvoices: feeInvoices.length + 1,
      payments: payId,
      incomes: incId,
      expenses: expId,
      examinations: 2,
      marks: markId,
      events: 3,
      homework: 2,
      studyMaterials: 2,
      visitors: 3,
      complaints: 2,
      leaveRequests: 3,
      tasks: 3,
      announcements: 3,
      notifications: 3,
    },
  };
}

export const store: AppStore = createSeededStore();

export function allocId(key: string): number {
  const next = store.nextId[key] || 1;
  store.nextId[key] = next + 1;
  return next;
}

export function getActiveAcademicYear(): AcademicYear {
  return store.academicYears.find((y) => y.is_current) || store.academicYears[0];
}

export function buildDashboardCharts() {
  const today = new Date();
  const todayIso = isoDate(today);

  // 1. Monthly Income vs Expenses (last 6 months)
  const monthLabels: string[] = [];
  const incomeSeries: number[] = [];
  const expenseSeries: number[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    let yr = today.getFullYear();
    let mo = today.getMonth() + 1 - offset;
    while (mo <= 0) {
      mo += 12;
      yr -= 1;
    }
    const prefix = `${yr}-${String(mo).padStart(2, "0")}`;
    const mDate = new Date(yr, mo - 1, 1);
    monthLabels.push(mDate.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
    const inc = store.incomes
      .filter((i) => i.date.startsWith(prefix))
      .reduce((acc, i) => acc + i.amount, 0);
    const exp = store.expenses
      .filter((e) => e.date.startsWith(prefix))
      .reduce((acc, e) => acc + e.amount, 0);
    incomeSeries.push(Number(inc.toFixed(2)));
    expenseSeries.push(Number(exp.toFixed(2)));
  }

  // 2. Student Attendance Trends (last 7 days)
  const attLabels: string[] = [];
  const attPresent: number[] = [];
  const attAbsent: number[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = addDays(today, -offset);
    const dIso = isoDate(d);
    attLabels.push(d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }));
    const dayLogs = store.studentAttendance.filter((a) => a.date === dIso);
    attPresent.push(dayLogs.filter((a) => a.status === "PRESENT" || a.status === "LATE").length);
    attAbsent.push(dayLogs.filter((a) => a.status === "ABSENT").length);
  }

  // 3. Fee Collection Statistics
  let feePaidTotal = 0;
  let feeNetTotal = 0;
  let feeOverdue = 0;
  let feeUnpaid = 0;
  for (const inv of store.feeInvoices) {
    const net = Math.max(inv.amount - inv.discount, 0);
    feeNetTotal += net;
    feePaidTotal += inv.paid_amount;
    if (inv.status !== "PAID") {
      const bal = Math.max(net - inv.paid_amount, 0);
      if (inv.status === "OVERDUE" || inv.due_date < todayIso) {
        feeOverdue += bal;
      } else {
        feeUnpaid += bal;
      }
    }
  }

  // 4. Enrollment by ClassRoom
  const sortedClasses = [...store.classrooms].sort((a, b) => a.numeric_level - b.numeric_level);
  const enrollLabels = sortedClasses.map((c) => c.name);
  const enrollValues = sortedClasses.map(
    (c) => store.students.filter((s) => s.classroom_id === c.id && s.status === "ACTIVE").length
  );

  return {
    finance: { labels: monthLabels, income: incomeSeries, expense: expenseSeries },
    attendance: { labels: attLabels, present: attPresent, absent: attAbsent },
    fees: {
      labels: ["Collected", "Pending", "Overdue"],
      values: [Number(feePaidTotal.toFixed(2)), Number(feeUnpaid.toFixed(2)), Number(feeOverdue.toFixed(2))],
      net_billed: Number(feeNetTotal.toFixed(2)),
    },
    enrollment: { labels: enrollLabels, values: enrollValues },
  };
}
