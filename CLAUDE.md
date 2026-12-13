# Claude Code Operational Guidelines

## Context
Before writing any architecture, code, or deployment scripts, you MUST read the following context files:
1. `docs/PRD.md` - Master PRD, UX requirements, and step-by-step execution plan.
2. `docs/skills.md` - Infrastructure guidelines and Madcow 5x5 domain math.
3. `docs/cicd.md` - Local Git hooks and testing requirements.

## Build & Run Commands
* Install: `npm install`
* Run dev server: `npm run dev`
* Linting: `npm run lint`

## Strict Rules
* Never use cloud-hosted database suggestions (e.g., AWS RDS, Firebase). This is a local-first application.
* Always ask for confirmation before running deployment scripts.
* Keep terminal outputs clean and concise.
