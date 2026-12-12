import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import {
  computeGrade,
  formatCurrency,
  formatDateShort,
  formatMonthDay,
  getActiveAcademicYear,
  getInitials,
  getUserPermissions,
  ROLE_LABELS,
  store,
  userDisplayName,
  type RoleCode,
  type User,
} from "./store";

const SESSION_COOKIE = "edumanage_sid";
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.createHash("sha256").update("edumanage-local-dev-secret").digest("hex");

function signSid(sid: string): string {
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(sid).digest("hex");
  return `${sid}.${sig}`;
}

function unsignSid(raw: string | undefined): string | null {
  if (!raw || !raw.includes(".")) return null;
  const [sid, sig] = raw.split(".", 2);
  if (!sid || !sig) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(sid).digest("hex");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return sid;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || proto === "https";
}

export function setSessionCookie(req: Request, res: Response, sid: string) {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(signSid(sid))}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${60 * 60 * 12}`,
  ];
  if (https) {
    parts.push("SameSite=None", "Secure", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const parts = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "Max-Age=0"];
  if (https) {
    parts.push("SameSite=None", "Secure", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export interface RequestWithAuth extends Request {
  currentUser: User | null;
  sid: string | null;
}

export function attachAuthContext(req: Request, res: Response, next: NextFunction) {
  const r = req as RequestWithAuth;
  const rawCookie = req.cookies?.[SESSION_COOKIE];
  const sid = unsignSid(rawCookie);
  let user: User | null = null;
  let flash: Array<{ type: string; text: string }> = [];

  if (sid && store.sessions.has(sid)) {
    const sess = store.sessions.get(sid)!;
    user = store.users.find((u) => u.id === sess.userId && u.is_active) || null;
    if (sess.flash.length > 0) {
      flash = [...sess.flash];
      sess.flash = [];
    }
  }
  r.currentUser = user;
  r.sid = sid;

  const perms = getUserPermissions(user);
  const unreadNotifs = user
    ? store.notifications.filter((n) => n.recipient_id === user!.id && !n.is_read).length
    : 0;
  const recentNotifs = user
    ? [...store.notifications]
        .filter((n) => n.recipient_id === user!.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 6)
    : [];

  res.locals.user = user;
  res.locals.perms = perms;
  res.locals.userDisplayName = userDisplayName;
  res.locals.ROLE_LABELS = ROLE_LABELS;
  res.locals.current_school = store.school;
  res.locals.current_academic_year = getActiveAcademicYear();
  res.locals.unread_notifications_count = unreadNotifs;
  res.locals.recent_notifications = recentNotifs;
  res.locals.messages = flash;
  res.locals.currentPath = req.path;
  res.locals.query = req.query;
  res.locals.currency = (v: number | string | null | undefined) =>
    formatCurrency(v, store.school.currency_symbol);
  res.locals.initials = getInitials;
  res.locals.formatDate = formatDateShort;
  res.locals.formatMonthDay = formatMonthDay;
  res.locals.computeGrade = computeGrade;
  res.locals.nowLabel = new Date().toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
}

export function addFlash(req: Request, type: "success" | "error" | "info" | "warning", text: string) {
  const r = req as RequestWithAuth;
  if (r.sid && store.sessions.has(r.sid)) {
    store.sessions.get(r.sid)!.flash.push({ type, text });
  }
}

export function createSession(req: Request, res: Response, userId: number): string {
  const sid = crypto.randomBytes(24).toString("hex");
  store.sessions.set(sid, { userId, flash: [] });
  (req as RequestWithAuth).sid = sid;
  setSessionCookie(req, res, sid);
  return sid;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const r = req as RequestWithAuth;
  if (!r.currentUser) {
    return res.redirect(`/accounts/login/?next=${encodeURIComponent(req.originalUrl)}`);
  }
  return next();
}

export function requireRoles(...allowedRoles: RoleCode[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const r = req as RequestWithAuth;
    if (!r.currentUser) {
      return res.redirect(`/accounts/login/?next=${encodeURIComponent(req.originalUrl)}`);
    }
    if (r.currentUser.is_superuser || allowedRoles.includes(r.currentUser.role)) {
      return next();
    }
    return res.status(403).render("403", { page_title: "Access Restricted" });
  };
}

export function paginate<T>(items: T[], pageRaw: unknown, perPage = 15, baseQuery: Record<string, unknown> = {}) {
  const count = items.length;
  const num_pages = Math.max(1, Math.ceil(count / perPage));
  let number = Number(pageRaw) || 1;
  if (number < 1) number = 1;
  if (number > num_pages) number = num_pages;
  const start = (number - 1) * perPage;
  const slice = items.slice(start, start + perPage);

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(baseQuery)) {
    if (k !== "page" && v !== undefined && v !== null && String(v) !== "") {
      params.set(k, String(v));
    }
  }

  return {
    items: slice,
    number,
    num_pages,
    count,
    has_other_pages: num_pages > 1,
    has_previous: number > 1,
    has_next: number < num_pages,
    previous_page_number: Math.max(1, number - 1),
    next_page_number: Math.min(num_pages, number + 1),
    start_index: count === 0 ? 0 : start + 1,
    end_index: Math.min(start + perPage, count),
    query_string: params.toString(),
  };
}
