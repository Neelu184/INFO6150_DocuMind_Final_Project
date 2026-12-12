# DocuMind – Team Plan (4 members)

**Names:** Member 1 = Karthik · Member 2 = Nidhi · Member 3 = Yakai · Member 4 = Neelu (also repo owner and integrator, with deployment on Netlify + Render). Due 16 Dec 2026.

**Principle:** every teammate owns a **vertical slice** (backend + frontend + Swagger docs + testing for that slice). That way each person can demo and explain a complete feature end-to-end, and Git history shows genuine per-feature work.

> Replace *Member 1–4* with real names. Swap slices to match strengths – just keep each slice owned by exactly one person.

| | Member 1 | Member 2 | Member 3 | Member 4 |
|---|---|---|---|---|
| **Role** | Security & Platform Lead | Documents & Workflow Engineer | AI Engineer | Design, Analytics & DevOps/QA Lead |
| **Also acts as** | Git repo owner / integrator | Workflow demo owner | AI demo owner | Product owner / presenter |
| **Demo flow** | Admin flow + login | Employee + Manager flows | AI chat segment | Dashboard, analytics, deployment |

---

## Member 1 – Security & Platform Lead
**Backend:** `server/src/app.js`, `server.js`, `config/db.js`, `config/passport.js`, `models/User.js`, `controllers/auth.controller.js`, `controllers/user.controller.js`, `routes/auth.routes.js`, `routes/user.routes.js`, `middleware/auth.js` (RBAC), `middleware/error.js`, `middleware/validate.js`, `seed.js`.
**Frontend:** `context/AuthContext.jsx`, `components/ProtectedRoute.jsx`, `components/AuthShell.jsx`, `pages/Login.jsx`, `Register.jsx`, `Profile.jsx`, `AdminUsers.jsx`.
**Requirements owned:** 4.1 roles · 4.2 login/bcrypt/sessions/Google OAuth · 4.3 authorization · 3.1 Express/MVC structure · 8.1 repo setup & `.gitignore`.
**Tasks**
1. Create the GitHub (Northeastern) repo, `main` + `develop`, branch protection, `.gitignore`, issue list.
2. Own Google Cloud project + OAuth credentials; test locally and on the live URL.
3. Harden auth: test lockouts, session expiry, deactivated-user sign-out, last-admin protection.
4. Write the RBAC test matrix (role × endpoint → expected 200/403) and run it through Swagger.
5. Review & merge every PR into `develop`; cut the final `main` release.
**Branches:** `feature/project-setup` · `feature/authentication` · `feature/google-oauth` · `feature/rbac-middleware` · `feature/user-management`
**Stretch:** password-reset flow, email verification, "sessions" list in Profile.

## Member 2 – Documents & Workflow Engineer
**Backend:** `models/Document.js`, `controllers/document.controller.js`, `routes/document.routes.js`, `middleware/upload.js` (Multer + validation).
**Frontend:** `pages/Documents.jsx`, `Upload.jsx`, `DocumentDetail.jsx` (overview, sharing, review tabs, modals), `ReviewQueue.jsx`.
**Requirements owned:** 3.2 CRUD · 3.4 uploads/validation/errors · 7.1–7.4 transactional flows, data consistency, error handling · 2.3 pages for documents.
**Tasks**
1. Verify every upload rejection case (type, size, fake extension, empty file) and the error messages.
2. Test concurrent behaviour: two tabs editing, double-submit, two reviewers (expect 409s).
3. Test sharing expiry and revoke; confirm managers see only submitted docs.
4. Document these endpoints in Swagger (section already scaffolded in `config/swagger.js`).
**Branches:** `feature/document-crud` · `feature/file-upload` · `feature/document-sharing` · `feature/review-workflow` · `feature/document-ui` · `feature/export`
**Stretch:** document versions, bulk upload, cloud storage (Cloudinary).

## Member 3 – AI Engineer
**Backend:** `services/ai.service.js`, `extract.service.js`, `retrieval.service.js`, `processing.service.js`, `models/ChatMessage.js`, `controllers/chat.controller.js`, `routes/chat.routes.js`.
**Frontend:** `components/ChatPanel.jsx`, `pages/Assistant.jsx`, AI summary + key-fields UX in `DocumentDetail` (Overview tab).
**Requirements owned:** 5.1 LLM chatbot with domain value · 6.1 external API integration + error handling + README documentation.
**Tasks**
1. Get the Gemini key, test model names, tune prompts (extraction JSON, grounded answers, "not found" behaviour).
2. Build an **evaluation set**: 10 documents × 5 questions with expected answers; record accuracy before/after prompt changes (great for the demo/report).
3. Test failure modes: no key, 429, bad JSON, scanned PDF, huge file – confirm graceful degradation.
4. Improve retrieval (chunk size, top-k) and measure.
**Branches:** `feature/ai-extraction` · `feature/chatbot-api` · `feature/retrieval` · `feature/chat-ui` · `enhancement/prompt-tuning`
**Stretch:** streaming answers, suggested questions per document type, embeddings-based search.

## Member 4 – Design, Analytics & DevOps/QA Lead
**Backend:** `controllers/admin.controller.js`, `routes/admin.routes.js`, `models/Activity.js`, `services/audit.service.js`, `config/swagger.js` (assembles/validates the whole spec).
**Frontend:** design system (`tailwind.config.js`, `index.css`, `components/ui.jsx`, `Layout.jsx`), `pages/Dashboard.jsx`, `AdminAnalytics.jsx`, toast system, responsive QA.
**Requirements owned:** 2.1–2.3 framework/UI library/responsive/6-8+ pages · 3.3 Swagger completeness · 8.2–8.3 commit & branching discipline checks · 9 documentation · 10 submission & **deployment bonus**.
**Tasks**
1. Own the Swagger spec: every endpoint has description, parameters, body, response schemas; verify with "Try it out".
2. Responsive QA at 375 / 768 / 1280 px; keyboard & contrast pass.
3. Deploy: Atlas + Render, env vars, live URL in README; run the seed on production.
4. Final README, 5-minute demo script, slides (PPT is part of the submission), and the dual Canvas + Git submission.
**Branches:** `feature/design-system` · `feature/dashboard` · `feature/admin-analytics` · `feature/swagger-docs` · `feature/deployment` · `docs/readme`
**Stretch:** dark mode, CSV export of the audit log, Lighthouse accessibility score ≥ 90.

---

## Shared rules
- **Never push to `main`.** Work on `feature/*` → PR into `develop` → at least one reviewer who is **not** the author.
- Commit each finished piece of functionality with a clear message (see `GIT_WORKFLOW.md`). No "final", "fix", "asdf" messages; commit throughout the project, not the night before.
- Secrets live only in `server/.env` (git-ignored). Share keys privately; each person uses their **own** Gemini key to stay inside the free tier.
- Everyone must be able to explain their slice's code in the demo and Q&A.

## Timeline (adjust to your real deadline)
| Phase | Goal | Done when |
|---|---|---|
| 1 – Setup | Repo, branches, env, everyone runs the app locally, seed works | All 4 laptops show the dashboard |
| 2 – Slices | Each member reviews, tests and extends their slice on feature branches | All 3 flows work end-to-end |
| 3 – Integrate | PRs merged to `develop`, bug-bash using the README checklist | Checklist all green |
| 4 – Polish & deploy | Swagger complete, responsive QA, deploy, README + slides | Live URL works |
| 5 – Freeze & submit | Merge `develop` → `main`, tag release, submit Canvas **and** Git within minutes of each other | Both submissions done |

## 5-minute demo script (who speaks)
1. **M4** (30 s) – problem + product overview, dashboard.
2. **M1** (45 s) – register / Google sign-in, roles, admin creates a manager.
3. **M2** (90 s) – employee uploads an invoice → **M3** (60 s) shows AI summary, edits & confirms fields, asks a question with sources.
4. **M2** (30 s) – submit for review → manager approves.
5. **M4** (30 s) – analytics + audit log, Swagger `/docs`, live URL, Git branches.
6. **M1** (15 s) – wrap-up & Q&A.
