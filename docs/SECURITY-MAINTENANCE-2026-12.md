# Security maintenance — 4 December 2026

Baseline production commit: `6448785dcc714ca2e22487f7c84f90fdbec868f8`.
Changes are prepared in a separate worktree. Unpublished billing, SEO and
YouTube data changes in the original checkout are excluded.

## Changes

- Next.js and its ESLint config: 16.4.2 → 16.4.6, within the existing minor.
- Sentry: 10.76.2 → 11.21.0, removing the vulnerable bundled build dependencies.
  Its config import uses the v11 entry point. Shared client/server/edge options
  retain transaction tracing, route session lifecycle, restrictive data
  collection, and the existing event sanitizer. Cookies, HTTP bodies, AI content,
  query data, logs and metrics remain excluded. Existing environment names,
  replay sampling and private capability path restrictions are preserved.
- Align the pinned TypeScript ESLint family to 8.73.0 and refresh compatible
  lock entries, including Sharp, WS, Cross-spawn and Systeminformation.
- Enforce the existing 72-hour package age policy during dependency resolution.
  CI now audits dependencies, typechecks and builds on Node 24, matching Vercel,
  with npm 11.11.1. Existing action pins and read-only workflow permissions remain.

No database migration, payment catalog or product UI change is included.

## Validation

- `npm ci --ignore-scripts` and `npm audit`: zero advisories, including dev tools.
- TypeScript and production build pass, including a separate build with the
  Sentry build integration enabled.
- Lint: zero errors; ten navigation warnings on existing source lines.
- Secret scan, workflow pins, package age (919 lock entries) and YouTube embed
  audit pass.
- Local `/map?channelId=demo-channel` requires DATABASE_URL and cannot render
  without the deployment environment. The server reports that missing setting;
  this is not recorded as a successful map check. Preview with the existing
  environment, authenticated flows and responsive review remain required.

No credentials were copied into this worktree. No email or paid transaction
was sent by the local checks.

## Rollback

Keep the baseline production deployment as the previous Vercel artifact. Promote
it to restore the prior artifact, then revert this patch as a unit. There are no
data changes to undo. The old dependency graph has known advisories, so use that
artifact only while repairing an observed regression.

## References

- https://github.com/vercel/next.js/releases/tag/v16.4.6
- https://docs.sentry.io/platforms/javascript/guides/nextjs/migration/v10-to-v11/
