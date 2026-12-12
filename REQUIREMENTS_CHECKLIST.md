# Requirements traceability – Final Project Guidelines v2 (Nov 12, 2026)

Every numbered point of the guidelines, where it is satisfied, and who owns it (M1–M4 = see `TEAM_PLAN.md`).

| § | Requirement | Where / how | Owner |
|---|---|---|---|
| 1.1 | Complete functional app, role-based workflows, data integrity, end-to-end flows | Whole app; flows in README | All |
| 1.2 | Clarifications/deviations documented | README → *Deviations & clarifications* | M4 |
| 2.1 | React **or** Angular | React 18 + Vite (`client/`) | M4 |
| 2.2 | HTML5, CSS3, UI library (≥1) | Semantic HTML, Tailwind CSS (`tailwind.config.js`, `index.css`) | M4 |
| 2.3 | Responsive, **6–8+ pages**, clear navigation | 11 views: Login, Register, Dashboard, Documents, Upload, Document detail (4 tabs), AI Assistant, Review queue, Users, Analytics & audit, Profile; mobile drawer nav | M4 + all |
| 3.1 | Node.js, Express, REST (methods/status codes), **MVC** | `server/src/{models,controllers,routes}` | M1 |
| 3.2 | MongoDB; **CRUD** on all projects | Mongoose models; full CRUD for Documents and Users (+ chat/activity) | M1/M2 |
| 3.3 | **Swagger UI** for all endpoints at `/docs` | `config/swagger.js` – 27 paths with params, bodies, schemas | M4 |
| 3.4 | File/image upload, Multer, validation, errors | `middleware/upload.js` (type, size, signature) + client checks | M2 |
| 4.1 | ≥2 roles (Admin + user roles) | admin, manager, employee | M1 |
| 4.2 | Login for all roles, **bcrypt**, sessions, **Google OAuth 2.0** | `auth.controller.js`, `config/passport.js`, express-session + connect-mongo | M1 |
| 4.3 | Endpoint protection, RBAC, session validation, protect sensitive data | `requireAuth`, `requireRole`, document-level `canView/loadDoc` | M1/M2 |
| 5.1 | Real **LLM chatbot** with domain value | Gemini via `services/ai.service.js`; `chat.controller.js`; ChatPanel | M3 |
| 6.1 | External API integration, error handling, **documented in README** | Gemini + Google OAuth; README → *External APIs used* | M3 |
| 6.2 | Payment gateway (conditional) | Not required – not an e-commerce project (documented deviation) | M4 |
| 7.1 | Complete transactional flows | Upload → analyse → confirm → ask → share → submit → review | M2 |
| 7.2 | ≥3 flows; every role in ≥1 flow | Employee, Manager, Admin flows | All |
| 7.3 | Data consistency, FE+BE validation, concurrency | express-validator + client validation; optimistic concurrency; atomic transitions | M2 |
| 7.4 | Error handling at each step, clear feedback | Central error handler, toasts, inline errors, empty/loading/error states | M4 |
| 8.1 | Git repo, README (description, install, stack, API docs, deviations), `.gitignore` excluding node_modules & secrets | `README.md`, `.gitignore` | M1/M4 |
| 8.2 | Functionality-based, regular, descriptive commits | `GIT_WORKFLOW.md` | All |
| 8.3 | Feature branches, development branch, main | `GIT_WORKFLOW.md`, `TEAM_PLAN.md` branch names | M1 |
| 9.1 | Comments, naming, structure | Commented controllers/services; consistent naming | All |
| 9.2 | Style, error handling, maintainable code | Async wrapper, central errors, small modules | All |
| 10.1 | Dual submission Canvas + Git, minimal timestamp gap, one submitter | `GIT_WORKFLOW.md` → *Submission reminders* | M1 |
| 10.2 | Deployment (+10 bonus) with live URL in README | README → *Deployment* (Atlas + Render) | M4 |
| 11 | Start early, quality over quantity, testing, documentation | Timeline in `TEAM_PLAN.md`; README test checklist | All |
| 12 | Grading (200 pts): mandatory reqs, code quality, UI, features, docs, Git history | Covered above | All |
| Disclaimer | Monitor API usage/costs; use free tiers, alerts | Gemini free tier; set a quota alert; rate limits on chat | M3 |
| Ideas guide | DocuMind: upload + AI Q&A, roles Admin/Manager/Employee, flow Upload → review → ask → share/export | Implemented exactly, plus approval workflow & audit log | All |
