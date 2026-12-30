# Hiring Mitra

Hiring Mitra is a reverse-hiring marketplace. Visitors browse available people. Job seekers control discovery, phone, résumé and video sharing independently. Recruiters can save profiles, contact candidates, offer limited inbound calls and request a reviewed ZIP export. Administrators review evidence and reports, manage accounts and suggestions, close sessions and inspect activity.

The repository contains two independent npm projects. The browser uses React, JSX and Vite. The API uses Express 5, Mongoose and MongoDB. No sample profiles are loaded in the application. The browser and API tests create disposable records.

## Quick start

Use Node 22.19 or a compatible newer Node 22 release, npm, an accessible MongoDB database and two terminals. On Windows, use `npm.cmd` if PowerShell blocks npm scripts. Commands below start in the repository root. Keep existing local environment files if present.

```powershell
Set-Location backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Put the generated value in `backend/.env` as `JWT_SECRET`. Set `MONGODB_URI` to an Atlas connection string or start MongoDB locally at the example address. Configure a dedicated `ADMIN_EMAIL` before first login. Start the API in this terminal.

```powershell
npm run dev
```

In the other terminal run

```powershell
Set-Location frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Visit http://localhost:5173 and check http://localhost:4000/health. If Vite selects a different port, set `CLIENT_URL` accordingly and restart the API. Use separate browser profiles or private windows to test multiple roles. Password sign-in is temporarily enabled. Enter your email and a 15–128 character password. A new user chooses a role. Existing accounts retain their role. Create a seeker, enable search, then sign in separately as a recruiter to see the directory populated.

For local uploads install ClamAV with current signatures and FFmpeg with ffprobe. Run `freshclam` using your installation's update instructions. Confirm `clamscan --version` and `ffprobe -version`. Specify absolute executable paths if necessary. Scanner errors reject uploads. Plain discovery and account workflows do not depend on these tools.

## Configuration

Both .env files are ignored. Commit only the examples. The only public build setting is `frontend/.env` → `VITE_API_URL`, the absolute API origin without a trailing slash. Its development default is http://localhost:4000. Rebuild the frontend after changing it. Never prefix backend credentials with `VITE_`.

| Backend setting | Purpose |
| --- | --- |
| NODE_ENV | development locally, production on Render |
| PORT | API listener, defaults to 4000. Render supplies its own value |
| CLIENT_URL | One exact frontend origin for CORS and reminders. HTTPS in production, no path or trailing slash |
| MONGODB_URI | MongoDB URI with a dedicated database name |
| JWT_SECRET | Random private signing and code hashing key of at least 32 characters. Rotation invalidates current sessions, codes and file tickets |
| ADMIN_EMAIL | Reserved admin email. Existing user roles cannot be changed by signup |
| ADMIN_PASSWORD | Private 15–128 character admin password for password mode. Use a random unique value set only on the API. Missing credentials disable admin password login |
| OTP_ENABLED | Defaults to false. Set to true to restore email codes after configuring email delivery |
| SMTP_URL | Nodemailer transport URL including credentials, for example `smtps://USER:PASSWORD@smtp.example.org:465`. Encode reserved characters and use a provider reachable from your hosting plan |
| MAIL_FROM | Verified sender address. Required with SMTP in production |
| CLAMSCAN, FFPROBE | Executable paths, default `clamscan` and `ffprobe` |
| CLAM_DB | Optional directory containing current ClamAV signatures. The host must install and update them separately |
| MAX_SLOTS | Upper bound for unique inbound disclosures per live session. Default 50, hard cap 50. The form starts at 10 or the lower configured cap |
| MAX_EXPORT | Maximum files per approved export, defaults to 20 and cannot exceed 20 |

### MongoDB Atlas

1. Create separate development and production projects or clusters. Choose a region close to the API. Enable backups appropriate to your retention plan.
2. Create a database user restricted to read and write the application database. Keep this credential separate from your Atlas account. The application creates collections and indexes on startup.
3. Add your development IP to the development network access list. For production, allow the outbound addresses of the selected Render service. Keep the production list narrow.
4. Use the Atlas Drivers connection dialog for Node.js. Replace credentials with URL-encoded values, set the database path to `/hiringmitra` before the query string, and retain TLS. Example format is `mongodb+srv://USER:PASSWORD@CLUSTER/hiringmitra?retryWrites=true&w=majority`.
5. Set `MONGODB_URI` only on the API. Verify health, create a test profile and confirm indexes exist, including the email uniqueness, live-session partial unique index and expiry indexes. See the [Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).

### Architecture and product decisions

- `backend/core.js` defines schemas, validation, token helpers, authorization and eligibility. `app.js` mounts authentication, directory, account and moderation routes. `hiring.js` owns sessions and promotions. `files.js` handles private media and archives. `server.js` connects the database, initializes indexes and runs hourly maintenance.
- `frontend/main.jsx` manages navigation, pending actions, dialogs and feedback. `forms.jsx`, `directory.jsx` and `workspaces.jsx` contain role-specific views. `shared.jsx` provides reusable controls, request handling and policy text. The landing page reuses the supplied reference's layout and styles. Initials stand in for missing introductions.
- Password mode uses salted scrypt hashes for ordinary users. Email ownership is unverified for new registrations, so use this mode for testing only. Existing users with an active session can set their first password in Account before signing out. Logged-out code-only users must regain access through verified email login. Never let anyone claim an existing account by email alone.
- When enabled, email verification uses a six-digit, ten-minute code with a five-attempt limit. The browser stores the eight-hour bearer session in session storage. A new login invalidates the previous session. The API checks the stored session identifier and account on each authenticated request. Email verification does not verify an employer or ownership of a phone number.
- Weekly visibility is checked on reads. Hourly reminders target profiles in their last day of availability. Pausing disables new disclosures. A candidate's own download remains private. Previously shared copies and phone numbers cannot be recalled.
- Matching normalizes case and whitespace. Primary or alternate designation, every required skill, work mode, experience and overlapping monthly salary must match. On-site and hybrid sessions also require the same city. Negotiability does not override limits. A 24-hour session counts unique disclosures, not calls. MongoDB updates membership and capacity in a single write.
- Résumés support PDF, DOC, DOCX and UTF-8 TXT up to 10 MiB. Optional MP4 and WebM introductions must be 20–30 seconds and at most 30 MiB. Temporary files are scanned before storage. Private MongoDB chunks are at most 8 MiB. Only authorized routes serve originals. Published video is public while consent and availability hold.
- Promotion evidence is private text or links. Review manually before approving. A single approval permits one successfully prepared ZIP. Generation rechecks eligibility and skips inaccessible files. If no file remains or preparation fails, the approval stays available. Concurrent use is guarded by a conditional database update. A connection failure after successful preparation can require manual review.
- Current retention defaults are 365 days for uploads, 90 days for evidence and approvals from submission, 31 days for session records and 180 days for reports and activity. MongoDB TTL cleanup is asynchronous. Account deletion removes the account, uploads, sessions and promotions. Reports and audits can remain until expiry. Decide on moderation ownership, privacy language, complaint handling and backup retention before accepting real data.

## HTTP API

Routes are relative to `VITE_API_URL`. Send JSON unless specified. For protected calls use `Authorization: Bearer <token>`. Successful mutations usually return `{}`. Errors use `{"error":"message"}`. Expect 400 for invalid input, 401 for absent or invalid authentication, 403 for denied actions, 404 for unavailable records, 409 for state conflicts, 422 for scan failures and 429 for throttling. Retry only after checking the current state.

| Method and path | Access and behavior |
| --- | --- |
| GET /health | Public database readiness, 200 or 503 |
| POST /auth/set-password | Signed-in non-admin without a password can set their initial password in password mode using `{password}` |
| POST /auth/code | OTP mode only. Send `{email}`. Wait 45 seconds before requesting a replacement |
| POST /auth/login | Send `{email,password}` in password mode or `{email,code}` in OTP mode. A successful OTP sign-in clears the temporary password for that account. When `choose` is true repeat with `role` set to `seeker` or `recruiter`. Returns `token` |
| POST /auth/logout | Revoke the signed-in session |
| GET /me | Public configuration and suggestions. Signed-in users also receive their own account, activity, reports and promotion states |
| PUT /me | Full validated role profile, including privacy flags. Unrecognized fields cannot change roles |
| DELETE /me | Delete the current account and owned data |
| POST /confirm | Seeker sends `{visible:true}` to confirm for seven days or false to pause |
| GET /candidates | Public. Optional `q, role, city, exp, budget, mode, sort, page, ids`. Experience bands are 0–1, 1–3 and 3+. Budget compares candidate minimum to maximum monthly INR. Sort by Salary, Experience or recent confirmation. IDs are comma separated. Returns items, total, cities, roles and unavailable IDs. Pages contain 12 profiles |
| GET /candidates/:id | Visible profile and permitted media flags. Records a view |
| POST /save/:id | Recruiter toggles a shortlist entry, maximum 200 |
| POST /contact/:id | Recruiter receives `{phone}` when permitted. Maintains one contact record per pair |
| PUT, GET, DELETE /media/:type | Seeker uploads multipart `file`, retrieves their own file or removes it. Type is `resume` or `video` |
| GET /video/:id | Public introduction subject to current consent |
| POST /resume/:id | Recruiter obtains a 60-second signed `path` |
| GET /download/:ticket | Same authenticated recruiter downloads after a second eligibility check. Limit 20 per hour |
| GET, POST /live | Recruiter lists own sessions or creates one. Seekers can list eligible sessions only |
| PATCH /live/:id | Owner sends `{state}` with active, paused or closed |
| POST /live/:id/unlock | Eligible seeker receives a phone number while capacity remains |
| POST /promotions | Recruiter sends `{channel,evidence,consent:true}`. Channels are LinkedIn, Company careers page or WhatsApp community |
| DELETE /promotions/:id | Owner withdraws pending evidence |
| POST /bulk/:id | Recruiter sends `{ids:[...]}` with an approved promotion ID in the path. Returns ZIP with omitted IDs in `X-Omitted` |
| POST /inquiries | Public Contact Us form. Send `{name,email,message}`. Limit 5 per hour per IP. Admins view messages in Inbox and mark them handled with the `handled` action. Inquiries expire after 90 days. |
| POST /reports | Signed-in user sends `{subject,reason,block}`. Use own ID to appeal |
| DELETE /blocks/:id | Remove a block |
| GET /admin | Admin dashboard with optional `q` user search and `page`. Returns 50 records per section and aggregated metrics |
| POST /admin | Admin sends `{action,target,reason}`. Actions include suspend, restore, hide, show, delete, close, resolve, approved, rejected, revoked and remove. For taxonomy use `{action:"add",kind,value}` with city, designation or skills |

### Request examples

All profile types require name, city, phone, designation, mode and accepted terms. Use a phone with 8–15 digits and optional leading plus. Work mode is Remote, On-site, Hybrid or Freelance. The values below are illustrative API inputs only.

```json
{
  "name": "Example Seeker", "phone": "+919000000000", "city": "Pune",
  "designation": "Developer", "mode": "Remote", "terms": true,
  "exp": 1.5, "skills": ["React", "SQL"], "other": ["Web Developer"],
  "min": 25000, "max": 35000, "negotiable": true,
  "bio": "", "education": "", "history": [], "certificates": [],
  "visible": false, "contact": false, "share": false, "intro": false
}
```

Each history entry contains `title, company, period, highlights`. Certificate fields are `name, issuer, year` with a four-digit year string. Recruiter profiles replace the seeker-specific fields with `company`, `size` and `website` (empty string or HTTP/S URL).

```json
{
  "name": "Example Recruiter", "phone": "+919000000001",
  "company": "Example Studio", "city": "Pune",
  "designation": "Developer", "mode": "Remote", "skills": ["React"],
  "from": 1, "to": 3, "min": 25000, "max": 40000,
  "cap": 10, "consent": true
}
```

## Deployment

### API on Render

1. Push the repository without local environment files. Reserve the production frontend domain so the API can use its exact origin.
2. Create a [Render Blueprint](https://render.com/docs/blueprint-spec) from `render.yaml` at the repository root. For manual deployment select **New → Web Service → Git Provider**, connect the repository and use branch `main`, language **Node**, root directory `backend`, build command `npm ci --omit=dev`, start command `npm start` and health check `/health`. Set `NODE_VERSION=22` and `NODE_ENV=production`.
3. Enter the Atlas URI, HTTPS client origin, admin mailbox and ADMIN_PASSWORD (password mode) or verified mail sender and SMTP transport (OTP mode) as private service settings. The Blueprint generates the signing key. For manual deployment generate it separately. Allow the service's outbound IPs in Atlas. [Render Free](https://render.com/docs/free) blocks outbound SMTP ports 25, 465 and 587. Use a plan and transport that support your mail provider before enabling OTP.
4. The native Node build installs npm production dependencies only. For uploads, provision `clamscan` with regularly updated signatures and `ffprobe` on the API host. Set `CLAMSCAN`, `CLAM_DB` and `FFPROBE` if the defaults do not match. Uploads fail closed if scanning is unavailable. Use an always-on instance with enough memory for scanning, upload buffers and ZIP preparation. Verify both upload types independently of the database health endpoint.
5. Verify the HTTPS health endpoint and copy the service origin. Keep one API instance for the current in-process throttles and maintenance scheduler. Before horizontal scaling, move throttles and job coordination to shared infrastructure.

### Frontend on Vercel

1. Import the same repository separately. Set Root Directory to `frontend`, framework to Vite, install command to `npm ci`, build command to `npm run build` and output to `dist`. The project includes `vercel.json`. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).
2. Set `VITE_API_URL` to the Render HTTPS origin. Configure staging previews against a separate staging API and database. Deploy and confirm the final domain matches the API's `CLIENT_URL` exactly. Update and restart the API if needed.
3. Open the production directory, check the browser network panel for successful `/me` and `/candidates` requests, then test login in the selected authentication mode. Sign in with the dedicated admin mailbox. Check that public sign-up cannot grant administrator privileges.

## Tests and launch checklist

Run `npm ci` in each directory first. The backend suite uses Supertest and mongodb-memory-server. The browser suite uses both projects, isolated MongoDB, ports 4174 and 4175, and installed Chrome. Set `BROWSER_CHANNEL=msedge` to use Edge. A test MongoDB binary may download on first use. Set `MONGOMS_SYSTEM_BINARY` to a compatible local mongod executable for offline use.

```powershell
Set-Location backend
npm test
npm audit
Set-Location ../frontend
npm test
npm run build
npm audit
```

The tests exercise role checks, email challenges, contact and availability, search, quota contention, approval transitions, file access, ZIP use, reporting and moderation. Browser coverage includes five viewport widths, recruiter and seeker onboarding, a deferred contact, shortlist, profile editing and administration. The fixtures use isolated test credentials and insert a sample stored résumé. They do not validate a real mail provider or virus scanner.

Before a public launch, use a private staging environment to complete these checks.

- Verify SMTP delivery and expiry reminders. Check valid and invalid document formats, scanner failure, video boundaries, file replacement, consent withdrawal and private downloads on iOS Safari and Android Chrome.
- Measure search p95 against the intended dataset with a target below two seconds. Measure memory and timeouts with 20 large files. ZIP generation and scanning currently run within API requests. Introduce a private worker queue if hosting limits require it.
- Monitor health, errors, throttling, failed reminders, scanner updates and audit failures. Keep tokens, codes, contact details and signed ticket paths out of logs. Assign incident response and moderation owners.
- Enable Atlas snapshots. Restore a backup into a separate restricted staging cluster. Verify indexes, counts, expiry, media and permissions, record recovery time, reconcile deletion requests and retire the temporary copy. Confirm a rollback with the previous release before migrating production data.
- Review the in-app terms, retention choices and recruitment rules with qualified counsel. Confirm production quotas and support procedures with the operator.
