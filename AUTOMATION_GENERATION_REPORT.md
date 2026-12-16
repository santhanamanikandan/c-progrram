# Automation generation report

## us-1510 — Notification tab

Seven happy paths were requested and generated. Story actors: Case Worker, Supervisor, Executive and Administrator. Automated scope approved for this delivery: Administrator. No live application, build or test run was performed. There are no execution results or measured durations.

### Coverage
- `us-1510-01`: New filters out read records and distinguishes unread cards visually.
- `us-1510-02`: Mixed-case partial title search, clearing the search and restoring the list.
- `us-1510-03`: Individual mark as read; the item leaves New and remains in All.
- `us-1510-04`: Individual mark as unread; the item returns to New.
- `us-1510-05`: Page selection, deselection, count and the two unread-selection actions.
- `us-1510-06`: Bulk mark as read changes selected records, leaving an unselected unread item untouched.
- `us-1510-07`: Mixed selection shows all three actions; bulk unread returns the selected records to New.

### Evidence used for design
- Primary: `C:\ICM\New folder\automation`. Playwright/TypeScript, separate locator/action classes and story data, admin fixture layered on the shared evidence fixture, ExcelJS reporter.
- Read-only references under `E:\icm`: `elvi-cms-app` (React/MUI notification components); `elvi-cms-service` (Java/Spring common notifications list and status-change controller); `elvi-icm-userguide` (no matching toolbar guidance found); `workbook-automation` (external-user examples, not internal-role evidence).
- `tests/doem/Notificationtab.spec.ts`: bell navigation, New/All, title search, status buttons, select-all checkbox, selection counts and bulk actions. No login steps, recorded identities, live notification timestamps, result totals or work allocation operations were copied.
- Source behavior: New means status `New`; read means `Open`. Case-insensitive substring search applies to titles within the active tab. Bulk actions depend on selected statuses. Color is theme/type dependent. Direct row actions are present; no ellipsis menu or working Delete handler was identified in the inspected notification UI. Tests assert Delete availability, not removal.

### Artifacts and reuse
- New spec: `tests/userstory/admin/us-1510-notifications.spec.ts`. The `userstory-admin` project supplies saved browser storage state and `adminPage` restores the existing admin session before navigation.
- New story data: `testData/userstory/US1510NotificationData.ts`. Seven IDs, manual steps and expectations shared by the spec and workbook generation.
- New workbook: `outputs/manual-test-cases/userstory/admin/us-1510-notifications.xlsx`. One row per case and ten columns. Actual Result, Pass/Fail and Screenshot start blank.
- New report: this file.
- Extended `pages/locators/NotificationTabLocators.ts` and `pages/actions/NotificationTabActions.ts` for navigation without a mandatory search, status actions, tab filters, checkboxes and scoped toolbar controls. The original `open(data)` module search remains available.
- Updated `reporters/excelScreenshotReporter.ts` to recognize story-prefixed IDs, reconcile story rows by ID, avoid stale screenshot reuse and expose the existing workbook writer for generation. Existing `TC_` title support remains. No shared configuration, auth fixture, module spec, CodeGen recording or reference repository was changed.

### Execution handoff
1. Provide a disposable Administrator inbox with exactly one notification of each title: `QA us-1510 Alpha`, `QA us-1510 Bravo`, `QA us-1510 Charlie`. Keep all three on one page under the cohort filter and Alpha visible on the first page of results for `pHa`. Avoid concurrent changes. The suite sets the starting read states before each case; the final case may leave those disposable records unread.
2. With permission to run tests, set `EXCEL_UPDATE=true` and `EVIDENCE_SCREENSHOT_HOLD_MS=60000` in the execution environment. Target only `tests/userstory/admin/us-1510-notifications.spec.ts` with `--project=userstory-admin`; do not run the CodeGen recording.
3. The story tops up a shorter screenshot hold locally. The base fixture and `ScreenshotUtility` attach a full-page `evidence` image (viewport fallback) after each executed case while its page is available. The reporter associates evidence with the case ID. The existing list, HTML, JUnit and optional Allure outputs remain available. No screenshot is represented as captured yet. Separate application, hold, capture and reporting times are not available from the existing reporters; Playwright total duration must not be interpreted as application time.
4. To claim coverage for the other three roles, supply corresponding saved sessions and disposable notifications and verify the flows under those identities. Administrator execution cannot establish their behavior.

### Validation status
Static review checked imports, project discovery patterns, verified selectors, shared components, all seven flows and stable IDs. The generated workbook was reopened during generation: ten expected headers, IDs `us-1510-01` through `us-1510-07`, and blank result fields. No install, compiler, build, Playwright discovery or test command was run. Live locator behavior, screenshot timing and post-execution report updates remain unverified.
