# Git workflow (Windows PowerShell)

The guidelines give **extra weight** to feature branches, a development branch, functionality-based commits and regular activity. Follow this exactly.

## One-time setup (Member 1)
```powershell
cd documind
git init -b main
git add .gitignore README.md package.json
git commit -m "chore: initialise repository with README and .gitignore"
git remote add origin https://github.com/<northeastern-org>/documind.git
git push -u origin main
git checkout -b develop
git push -u origin develop
```
Then add the other three as collaborators. On GitHub: **Settings → Branches → protect `main`** (require pull request).

## Everyone else
```powershell
git clone https://github.com/<northeastern-org>/documind.git
cd documind
git checkout develop
```

## Daily loop for a feature
```powershell
git checkout develop
git pull
git checkout -b feature/file-upload        # one branch per feature
# ...work, test...
git add server/src/middleware/upload.js server/src/controllers/document.controller.js
git commit -m "feat(upload): validate file type, size and signature with Multer"
git push -u origin feature/file-upload
# open a Pull Request into develop on GitHub, get a review, merge
```

## Branch names
`feature/<thing>` · `bugfix/<thing>` · `enhancement/<thing>` · `docs/<thing>` · `test/<thing>` (examples are in `TEAM_PLAN.md`).

## Commit message style
`type(scope): what changed` – types: `feat`, `fix`, `docs`, `test`, `refactor`, `style`, `chore`.
Good: `feat(auth): add Google OAuth callback and account linking`
Bad: `update`, `final`, `changes`

## Release
```powershell
git checkout main
git merge --no-ff develop -m "release: v1.0.0"
git tag v1.0.0
git push origin main --tags
```

## Submission reminders
- Only **one** member submits to Canvas (zip / repo link / live URL / PPT) – agree who in advance.
- Push the final code to the GitHub (Northeastern) repo **within minutes** of the Canvas submission; the timestamp gap is checked.
- Never commit `.env`, `node_modules/`, or `server/uploads/*` (already git-ignored). If a secret is ever committed, **rotate it** – deleting the file is not enough.
