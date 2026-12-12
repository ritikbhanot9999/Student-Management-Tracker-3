# EduManage Pro — Complete School Management System

Production-structured School Management System built with **Python 3**, **Django 5**, **Django REST Framework**, **HTMX**, **Tailwind CSS**, **Chart.js**, and **Lucide Icons**.

## Architecture & Modules

- `accounts`: Custom role-based `User` model (`SUPER_ADMIN`, `PRINCIPAL`, `TEACHER`, `ACCOUNTANT`, `RECEPTIONIST`, `PARENT`), `School`, `AcademicYear`, initial setup wizard, login/logout, password reset, and role-based permissions.
- `dashboard`: Real-time executive dashboard, orange gradient welcome banner, pastel stat cards, 4 Chart.js analytics charts backed by live database queries, priority attention alerts, and global search.
- `students`: Full student CRUD, photo uploads, archive/delete, ID card printing, academic/fee/attendance history tabs, document uploads, and restricted health records.
- `admissions`: Application submission, status review (`PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`), auto-generated application/admission numbers, and one-click enrollment.
- `attendance`: Separate Student & Staff attendance modules with bulk class marking, check-in/out tracking, monthly summaries, and database-level duplicate prevention.
- `fees`: Fee categories, class fee structures, bulk invoice generation, partial payments, scholarships/discounts, printable receipts, and exact `Decimal` arithmetic.
- `accounting`: Income and expense ledgers, automatic fee payment syncing, and daily/monthly net balance tracking.
- `staff`: Faculty and non-teaching staff directory, auto employee IDs, departments, designations, and profiles.
- `parents`: Parent profiles, child linking, and a strictly isolated **Parent Portal** where parents only view their own linked children.
- `academics`: Classes, sections, subjects, teacher-subject assignments, weekly timetables, examinations, bulk marks entry with automatic grade calculation, printable report cards, academic calendar, homework, and study materials.
- `communication`: Gate & visitor log, parent complaints/support tickets, leave request approval workflow, task board, announcements, and user notifications.
- `reports`: Monthly & annual financial, attendance, fee collection, and admission reports with CSV exports.

## Local Setup

1. Create and activate a Python virtual environment, then install dependencies:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. Build Tailwind CSS and run database migrations:
   ```bash
   npm run css:build
   python manage.py migrate
   ```
3. Create a Superuser (or launch the server and complete the built-in browser setup at `/accounts/setup/`):
   ```bash
   python manage.py createsuperuser
   ```
4. Seed sample school data (optional — pass a password of at least 8 characters):
   ```bash
   python manage.py seed_demo_data --password "YourSecurePassword123"
   ```
5. Start the development server on port 3000:
   ```bash
   python manage.py runserver 0.0.0.0:3000
   ```

## Automated Tests

Run the full Django test suite:
```bash
python manage.py test tests
```

## Production Deployment (PostgreSQL + Gunicorn)

1. Configure environment variables:
   - `DJANGO_SECRET_KEY`: Strong random secret key
   - `DJANGO_DEBUG=False`
   - `DJANGO_ALLOWED_HOSTS=yourdomain.com`
   - `DATABASE_URL=postgres://USER:PASSWORD@HOST:5432/DBNAME`
2. Collect static files and migrate:
   ```bash
   python manage.py migrate
   python manage.py collectstatic --noinput
   ```
3. Serve with Gunicorn:
   ```bash
   gunicorn edumanage.wsgi:application --bind 0.0.0.0:3000 --workers 3
   ```
