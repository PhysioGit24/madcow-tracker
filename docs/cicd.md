# CI/CD Rules — Local Workflow

## Pre-commit Gate
A pre-commit hook must run before every commit. It will:
1. Run `npm run lint` — commit is blocked if linting fails.
2. Run `npm run test --workspace=server` — commit is blocked if any unit test fails.

No exceptions. Fix the issue, don't bypass with `--no-verify`.

## Testing Requirements
- Every utility in `server/src/` that contains domain logic **must** have a co-located `*.test.js` file.
- Tests use Node's built-in test runner (`node --test`). No external test framework required.
- Coverage target: all happy paths and edge cases for `ProgressivePlateMath`, `MadcowEngine`, and `FoodTranslationService`.

## Branch & Merge Rules
- Work directly on `main` for this local-first project. No pull request workflow required.
- Deployments (via `docker-compose`) require an explicit manual confirmation step — never auto-deploy.

## Environment
- All secrets live in `.env` (gitignored). `.env.example` is the committed reference.
- Never commit `.env`, `node_modules/`, or the SQLite database file (`*.db`).
