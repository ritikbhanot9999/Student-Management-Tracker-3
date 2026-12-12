import path from "path";
import express from "express";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";

import { attachAuthContext } from "./src/helpers";
import { accountsDashboardRouter } from "./src/routes/accounts_dashboard";
import { studentsAdmissionsRouter } from "./src/routes/students_admissions";
import { attendanceAcademicsRouter } from "./src/routes/attendance_academics";
import { feesAccountingRouter } from "./src/routes/fees_accounting";
import { staffParentsCommReportsRouter } from "./src/routes/staff_parents_comm_reports";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.resolve("views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use("/static", express.static(path.resolve("static")));

app.use(attachAuthContext);

app.use(accountsDashboardRouter);
app.use(studentsAdmissionsRouter);
app.use(attendanceAcademicsRouter);
app.use(feesAccountingRouter);
app.use(staffParentsCommReportsRouter);

app.use((req, res) => {
  res.status(404).render("404", { page_title: "Page Not Found", url: req.originalUrl });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).send("Internal Server Error");
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`EduManage Pro running at http://0.0.0.0:${PORT}`);
});
