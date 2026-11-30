# SmartLife — Development Specification

> **Project:** SmartLife – Personal Productivity Ecosystem  
> **Document:** Development Blueprint  
> **Status:** Consolidated from approved product and architecture decisions  
> **Primary audience:** Developers, project contributors, reviewers  
> **Implementation target:** Free-tier-friendly web application, installable as a Progressive Web App

---

## 1. Document purpose

This document is the implementation guide for SmartLife. It consolidates the approved product scope, architecture choices, database principles, offline/PWA requirements, and development guidance currently available from the project discussions.

**Decision discipline**

- Implement approved features as written.
- Do not reintroduce excluded modules or removed functionality.
- Treat items marked **TBD** as unresolved; do not silently make product decisions for them.
- If a technical detail is necessary to implement an approved requirement but has not been decided, use the simplest compatible implementation and document the assumption for review.

## 2. Product overview

SmartLife is a personal productivity ecosystem that brings task management, habit tracking, goal tracking, planning assistance, gamification, and productivity reporting into one personal workspace.

The application is intended for individual users. Each account has private data, and users can access their synchronized information across supported devices. The application must also work as an installable PWA with offline task and habit actions and later synchronization.

### 2.1 Product objectives

1. Give users one place to organize tasks, habits, and goals.
2. Make daily progress easy to understand through a personalized dashboard.
3. Help users plan their day using rule-based recommendations.
4. Encourage consistency through XP, achievement badges, and celebrations.
5. Show productivity trends through daily, weekly, monthly, and yearly reporting.
6. Support installation and meaningful offline use.
7. Protect each user's information through authentication, authorization, and database-level integrity.

### 2.2 Product boundaries

- Individual accounts only.
- No shared workspaces or collaboration functionality is included in the approved scope.
- Smart planning uses rule-based recommendations; AI is not required.
- The product is a web application/PWA, not a separately hosted native mobile application.
- The architecture should remain suitable for free-tier hosting and services.

## 3. Approved technology stack

| Layer | Approved technology |
|---|---|
| Frontend | React + TypeScript |
| Build tooling | Vite |
| Styling | Tailwind CSS |
| Backend platform / database | Supabase |
| Database | PostgreSQL through Supabase |
| Authentication | Supabase Auth |
| Frontend data access | Official Supabase JavaScript Client SDK |
| Local offline database | IndexedDB with Dexie.js |
| PWA | Vite PWA Plugin + Workbox |
| Charts | Recharts |
| Hosting / deployment | Vercel |
| File and profile-image storage | Supabase Storage |

**Cost target:** Use free tiers where practical. Monitor quotas and avoid adding a separate always-on backend unless a later approved requirement makes it necessary.

### 3.1 Architecture decision

The React frontend communicates directly with Supabase using the official Supabase JavaScript SDK. A separate Spring Boot or Node.js backend is not part of the approved baseline architecture.

Security and integrity are enforced through:

- Supabase Authentication.
- PostgreSQL Row Level Security (RLS).
- Application/service-layer business validation.
- PostgreSQL constraints, foreign keys, functions, and triggers.
- Database functions (RPC) for operations that should not be implemented as unrestricted client-side writes.

Never expose the Supabase service-role key in frontend code. Use only the public client configuration intended for browser applications.

## 4. Approved functional scope

The approved feature modules are listed below. The numbering follows the product feature review; excluded modules remain excluded.

### 4.1 User authentication and personal account

**Approved functionality**

- User registration.
- Login and logout.
- Forgot password and password recovery.
- Profile management.
- Profile picture and username.
- Individual account privacy and data isolation.
- Remember login sessions.
- Account deletion.

**Implementation notes**

- Use Supabase Auth for identity and session management.
- Associate user-owned records with the authenticated user's ID.
- Enforce ownership with RLS, not merely by hiding records in the UI.
- Profile data belongs in an application profile table; image files belong in Supabase Storage.
- Account deletion must account for dependent user data and stored files according to the approved foreign-key and deletion rules.

### 4.2 Personal dashboard

**Approved functionality**

- Today's Overview: today's tasks, completed tasks, and pending tasks.
- Quick Task Creation.
- Upcoming Deadlines.
- Daily Progress.
- Habit Overview.
- Goal Progress.
- Personalized time-based greeting.

**Implementation notes**

- Dashboard data should be derived from the user's tasks, habit records, and goals.
- Dashboard personalization may show or hide only approved dashboard sections.
- Do not add customizable dashboard widgets or the four dashboard features removed during product review.

### 4.3 Advanced task management

**Approved functionality**

- Create tasks.
- Edit tasks.
- Delete tasks.
- Task status: `Not Started`, `In Progress`, `Completed`.
- Due dates and deadlines.
- Task categories.
- Task search.
- Filters and sorting.
- Task notes.

**Explicitly excluded task functionality**

- Recurring tasks.
- Priority levels.
- Subtasks.
- Tags.
- Task archive/recovery.
- Task-goal linking.

**Implementation notes**

- Do not add priority or recurrence controls to task forms, filters, APIs, or UI.
- Search, filters, and sorting must operate only on supported task fields.
- Task deletion must follow the approved referential-integrity policy.
- Offline create, update, and delete operations must be queued locally and synchronized safely.

### 4.4 Smart planning assistant

**Approved functionality**

- Smart Task Recommendations.
- Deadline Monitoring.
- Daily Planning.
- Workload Analysis.
- Initial planning approach: rule-based recommendations.

**Implementation notes**

- Implement deterministic, explainable rules using available task due dates, statuses, and workload information.
- AI/LLM integration is not required.
- Do not invent task priority levels; priority was explicitly removed.
- Recommendation rules and thresholds are **TBD** and should be documented/configurable in code rather than presented as already-approved product rules.

### 4.5 Habit and routine management

**Approved functionality**

- Create Habits.
- Daily Habit Tracking.
- Habit Scheduling.
- Habit Streaks.
- Habit Categories.
- Habit Progress.
- Habit History.

**Explicitly excluded habit functionality**

- Habit reminders.
- Habit calendar.

**Implementation notes**

- Habit completion must be recorded by habit and valid completion date.
- Support marking a habit complete while offline.
- Streak and progress values should be derived consistently from stored completion records and the habit schedule.
- Do not implement reminders or a separate habit-calendar feature.

### 4.6 Gamification and rewards system

**Approved functionality**

- XP Points.
- Achievement Badges.
- Achievement Gallery, displaying only achieved/unlocked badges.
- Celebration Effects.
- Personal Productivity Journey.

**Explicitly excluded**

- Levels.
- Challenges.
- Reward history.

**Implementation notes**

- XP rules and badge-unlock criteria are **TBD**; define them explicitly before implementation.
- Prevent duplicate XP awards for the same qualifying event.
- The gallery must not display locked/unearned badges as if they were achieved.
- XP changes should be performed through trusted application/database logic, not accepted as arbitrary client-supplied values.

### 4.7 Goals and milestone management

**Approved functionality**

- Create Goals.
- Goal Description.
- Goal Categories.
- Goal Status: `Not Started`, `In Progress`, `Completed`.
- Goal Completion Celebration.
- Goal History.
- Goal Progress Dashboard.
- Goal Countdown: remaining days until the target date.

**Explicitly excluded**

- Goal milestones.
- Task-goal linking.

**Implementation notes**

- A goal has its own status and target date where applicable.
- Do not add milestone records or task-to-goal associations.
- Countdown values should be calculated from the goal target date and current date using the agreed date/time conventions.

### 4.8 Productivity analytics and reports

**Approved functionality**

- Daily Report.
- Weekly Report.
- Monthly Report.
- Task Completion Rate.
- Habit Consistency Report.
- Task Status Analytics.
- Yearly Productivity Recap.

**Explicitly excluded**

- Productivity heatmaps.
- Productivity score.

**Implementation notes**

- Analytics should be derived dynamically from source records rather than maintained as duplicated totals without a clear need.
- Ensure date boundaries are consistent with the approved local-time storage approach.
- Do not add heatmaps or a composite productivity score.

### 4.9 Appearance, personalization, and user settings

**Approved functionality**

- Dark Mode.
- Theme Selection using predefined color themes.
- Font Customization, including font size and reading preferences.
- Dashboard Personalization limited to approved dashboard sections.
- Profile Settings.
- Account Security: change password and manage login sessions.
- Data Management: export personal data and request account deletion.

**Removed from this module**

- Date and time preferences.
- Language preferences.
- Accessibility settings.

### 4.10 Progressive Web App (mandatory)

PWA support is a mandatory product requirement, not an optional enhancement.

#### A. Installation and app experience

- Installable on supported browsers.
- Custom application icon.
- Custom splash screen.
- Standalone application experience.
- Responsive mobile, tablet, and desktop interface.
- App shortcuts.

#### B. Offline functionality

- Open the application without an internet connection.
- View synchronized tasks, habits, and goals offline.
- Create tasks offline.
- Edit tasks offline.
- Delete tasks offline.
- Mark habits completed offline.
- View previously loaded dashboard information offline.
- Show an online/offline connection indicator.

#### C. Automatic synchronization

- Automatically synchronize when connectivity returns.
- Prevent duplicate tasks during synchronization.
- Handle synchronization conflicts.
- Display synchronization progress and status.
- Preserve unsynchronized data when the application closes.
- Support multiple devices per account.

#### D. Application updates

- Detect new application versions.
- Notify users when an update is available.
- Allow users to apply updates.
- Preserve unsynchronized data during updates.

#### E. PWA technical requirements

- Web App Manifest.
- Service Worker.
- HTTPS support.
- Appropriate caching strategies.
- Persistent local data storage.
- Installability and offline functionality testing.

**Offline scope boundary:** The specifically approved offline mutations are task create/edit/delete and habit completion. The requirements also include offline viewing of synchronized tasks, habits, goals, and previously loaded dashboard information. Do not assume that every settings, profile, analytics, or goal-editing operation must work offline unless separately approved.

## 5. Excluded modules and functionality

These exclusions are part of the approved product scope and must be respected throughout design and implementation.

| Excluded module or functionality | Scope decision |
|---|---|
| Focus & Time Management | Entire module excluded |
| Time Capsule & Personal Journal | Entire module excluded |
| Notification & Reminder Management | Entire module excluded |
| Recurring tasks | Excluded |
| Task priority levels | Excluded |
| Subtasks | Excluded |
| Task tags | Excluded |
| Task archive/recovery | Excluded |
| Habit reminders | Excluded |
| Habit calendar | Excluded |
| Goal milestones | Excluded |
| Task-goal linking | Excluded |
| Productivity heatmaps | Excluded |
| Productivity score | Excluded |
| Customizable dashboard widgets | Excluded |
| Levels, challenges, reward history | Excluded |

Do not reintroduce these items as “small enhancements” during implementation.

## 6. Database and data-access decisions

The following decisions are recorded from the database design discussion and should guide schema and service implementation.

| Decision | Approved approach |
|---|---|
| Database model | Normalized relational PostgreSQL |
| User data isolation | Supabase RLS with user ownership (`user_id`) |
| Task recurrence modeling | A separate task/recurrence structure was discussed; this conflicts with the later explicit removal of recurring tasks. See the open decision below. |
| Time handling | Store and interpret date/time values using the approved local-time approach; exact column conventions must be documented consistently. |
| Data export and recovery | Manual JSON/CSV export plus recovery approach |
| Indexing | Add strategic indexes for common ownership, filtering, sorting, and lookup paths |
| Schema migrations | Version-controlled SQL migrations using Supabase CLI |
| Database-side logic | PostgreSQL functions and triggers where appropriate |
| Activity tracking | `activity_logs` table |
| Analytics | Dynamic analytics derived from application records |
| Referential integrity | Explicit foreign-key rules and deletion behaviors |
| Validation | Multi-layer validation |
| API access | Supabase Client SDK |
| File storage | Supabase Storage |
| Search | Approved database search strategy; details should follow the selected Decision 22 option |

### 6.1 Database normalization and ownership

- Use relational tables for distinct entities rather than placing unrelated repeating data into one large table.
- User-owned tables must include an ownership relationship suitable for RLS.
- Enforce access policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE` as appropriate.
- A user must not be able to read or modify another user's records by changing an ID in a request.
- Validate ownership in database policies and any security-sensitive database functions.

### 6.2 Referential integrity and deletion behavior

- Define foreign keys for related records.
- Explicitly choose `ON DELETE` behavior for every foreign key.
- Protect historical records where required.
- Prevent orphaned records.
- Do not use cascading deletion without considering whether the child data is historical or independently meaningful.
- Document account-deletion behavior and storage-file cleanup.

### 6.3 Multi-layer data validation

Validation must occur at three layers:

1. **Frontend:** immediate input validation and clear user-facing error messages.
2. **Application/service layer:** enforce business rules before writes.
3. **PostgreSQL:** final integrity protection using `NOT NULL`, `CHECK`, `UNIQUE`, foreign-key constraints, and database functions where appropriate.

Never rely exclusively on frontend validation.

Examples of data rules to enforce:

- Required text fields must not be empty or whitespace-only.
- Status values must belong to their approved set.
- Dates must be valid.
- XP values must follow defined rules.
- Relationships must reference valid records owned by the same user where applicable.
- Duplicate records or duplicate event awards must be prevented where the business rule requires uniqueness.

### 6.4 Database functions, triggers, and activity logs

- Use PostgreSQL functions/RPC for sensitive operations that should not be trusted to arbitrary client-side values.
- Use triggers only where database-enforced consistency or audit behavior is appropriate.
- Record relevant events in `activity_logs` according to a documented event policy.
- Do not store secrets or unnecessary sensitive information in activity logs.
- Keep activity logging from becoming a source of duplicate or recursive writes.

### 6.5 Supabase Storage

- Store profile pictures in Supabase Storage, not as binary blobs in PostgreSQL.
- Store the file path and relevant metadata in PostgreSQL.
- Organize objects using user-specific paths.
- Apply Storage policies so users can access only permitted objects.
- Restrict allowed file types and upload sizes.
- Handle replacement and deletion of old profile images.
- Keep storage objects separate from structured relational records.

### 6.6 Local database and synchronization

Use IndexedDB through Dexie.js for persistent offline application data.

The local data layer must support:

- Cached synchronized records needed for offline viewing.
- Offline task create, update, and delete operations.
- Offline habit-completion operations.
- A durable pending-operation queue.
- Preservation of pending changes across application restarts and updates.
- Retry and synchronization status tracking.
- Duplicate prevention.
- Conflict detection and resolution.

**Conflict policy is not yet specified.** Do not silently assume last-write-wins or overwrite server data. Implement conflict detection and define a user-safe policy before finalizing synchronization behavior.

### 6.7 Important scope conflict: recurring-task schema

An earlier database decision discussed separating tasks and task recurrence records. The later approved feature list explicitly excludes recurring tasks. The product scope takes precedence for user-facing functionality.

Before creating production migrations, confirm whether the recurrence table should:
- be omitted from the current schema, or
- be retained as dormant future-proofing without any recurrence UI or behavior.

Until confirmed, do not implement recurring-task functionality.

## 7. Suggested application architecture

The following is a code-organization recommendation consistent with the approved stack. It is not a claim that every folder name has already been approved.

```text
smartlife/
├── public/
│   ├── icons/
│   └── manifest assets
├── src/
│   ├── app/
│   │   ├── routes/
│   │   ├── providers/
│   │   └── layouts/
│   ├── components/
│   │   ├── ui/
│   │   ├── forms/
│   │   └── feedback/
│   ├── features/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── tasks/
│   │   ├── planning/
│   │   ├── habits/
│   │   ├── gamification/
│   │   ├── goals/
│   │   ├── analytics/
│   │   ├── settings/
│   │   └── profile/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── database/
│   │   ├── offline/
│   │   └── validation/
│   ├── services/
│   ├── hooks/
│   ├── types/
│   ├── utils/
│   └── styles/
├── supabase/
│   ├── migrations/
│   └── config.toml
├── tests/
├── .env.example
├── package.json
└── README.md
```

### 7.1 Architectural responsibilities

- **UI/components:** reusable presentation and input controls.
- **Feature modules:** feature-specific screens, components, hooks, and logic.
- **Services:** application operations and business rules.
- **Supabase client:** one configured browser client; no service-role credentials.
- **Offline layer:** Dexie schema, local repositories, pending-operation queue, and synchronization coordinator.
- **Validation:** shared schemas/rules for frontend and service validation; database constraints remain authoritative.
- **Types:** shared TypeScript domain and database types.
- **Migrations:** versioned SQL changes committed to source control.

Keep business rules out of large presentation components. Avoid duplicating the same Supabase query and validation logic across multiple screens.

## 8. Core data entities

The following is a conceptual starting point, not a final SQL schema. Exact columns, nullability, unique constraints, indexes, and delete behavior must be specified in the database design before migrations are considered complete.

| Entity | Purpose |
|---|---|
| `profiles` | User profile information and profile-image path |
| `tasks` | User-owned tasks, status, category, due date, and notes |
| `task_categories` | Task category records if categories are user-managed |
| `habits` | User-defined habits, schedule, and category |
| `habit_categories` | Habit category records if categories are user-managed |
| `habit_completions` | Dated completion records for habits |
| `goals` | User-owned goals, descriptions, categories, status, and target date |
| `goal_categories` | Goal category records if categories are user-managed |
| `xp_transactions` or equivalent | Auditable XP awards, if the selected XP model requires transactions |
| `user_badges` | Badges actually unlocked by a user |
| `activity_logs` | Relevant user activity records |
| `user_settings` | Approved appearance and dashboard preferences |

**Do not add** goal-milestone, task-goal-link, recurring-task, reminder, journal, focus-session, heatmap, or productivity-score tables for the excluded features.

The XP transaction entity is a proposed implementation pattern, not a confirmed table decision. Confirm the XP accounting model before creating it.

## 9. Application workflows

### 9.1 Authentication

1. User registers or logs in through Supabase Auth.
2. The application obtains the authenticated session.
3. The application loads the user's profile and approved settings.
4. RLS ensures that all retrieved user data belongs to the authenticated user.
5. Logout clears the active session and protected client state.

### 9.2 Task creation and editing

1. User opens quick task creation or the task form.
2. Frontend validates required fields and allowed status.
3. Service logic applies task business rules.
4. If online, write through the Supabase client.
5. If offline, persist the operation in IndexedDB and mark it pending.
6. Refresh the relevant task and dashboard views.
7. When online, synchronize pending changes and report their status.

### 9.3 Habit completion

1. User selects a habit as completed for a date.
2. Validate the habit, date, and ownership.
3. Save immediately to the local database if offline.
4. Synchronize the completion when connectivity returns.
5. Recalculate or refresh streak and progress information consistently.
6. Prevent duplicate completion records for the same habit/date where the rule requires one completion per day.

### 9.4 Goal tracking

1. User creates or edits a goal.
2. Validate title, status, and target date.
3. Display status and progress in the goal area and dashboard.
4. Calculate remaining days until the target date.
5. On completion, trigger the approved celebration behavior.
6. Preserve goal history according to the approved history model.

### 9.5 Data export and account deletion

- Provide manual personal-data export in JSON/CSV as approved.
- Ensure export includes only the authenticated user's data.
- Explain the export format and date/time conventions.
- Account deletion must require an explicit confirmation step.
- Apply the approved foreign-key deletion rules and remove associated storage objects as appropriate.
- Do not claim that deleting an Auth account automatically removes every storage object unless that behavior is implemented and tested.

## 10. UI and experience requirements

- Responsive layouts for mobile, tablet, and desktop.
- Installable PWA experience with a standalone display mode where supported.
- Consistent navigation between approved modules.
- Clear empty, loading, success, and error states.
- Clear online/offline and synchronization status.
- Accessible form labels and validation messages.
- Light and dark themes.
- Predefined theme choices.
- User-adjustable font size/reading preferences.
- Dashboard section visibility settings limited to approved sections.
- Celebration effects for approved completion/unlock events.

### 10.1 Screens implied by the approved scope

The following screen list is a practical mapping of the approved features, not a separately approved wireframe:

- Registration, login, password recovery.
- Main dashboard.
- Task list and task create/edit form.
- Planning assistant area.
- Habit list, habit create/edit, and habit history/progress.
- Goals list, goal create/edit, and goal progress/history.
- Gamification summary and unlocked badge gallery.
- Analytics and reports.
- Profile and account settings.
- Appearance and dashboard settings.
- Data export and account deletion confirmation.

List/Kanban/Calendar task-view modes were suggested in the product discussion but were not explicitly approved. Do not treat them as committed requirements until decided.

## 11. Non-functional requirements

### 11.1 Security and privacy

- Use Supabase Auth.
- Enable and test RLS on every user-owned table.
- Apply least-privilege policies.
- Never expose service-role credentials in the client.
- Validate file uploads and enforce Storage policies.
- Validate all writes at frontend, service, and database layers.
- Protect account data during export and deletion.

### 11.2 Reliability

- Preserve unsynchronized data across application restarts.
- Avoid duplicate records during retries.
- Handle interrupted synchronization.
- Keep schema changes in version-controlled migrations.
- Use explicit referential-integrity rules.

### 11.3 Performance

- Add strategic PostgreSQL indexes based on real query patterns.
- Paginate or limit large record lists where appropriate.
- Avoid unnecessary repeated queries on dashboard rendering.
- Cache only data needed for the approved offline experience.
- Keep charts and reports responsive for normal personal-use data volumes.

### 11.4 Maintainability

- Use TypeScript types for domain entities and API results.
- Separate feature logic, services, UI, and persistence.
- Use repeatable migrations.
- Keep validation rules and status enums consistent across layers.
- Document synchronization and conflict behavior.

### 11.5 Compatibility

- Support current browsers with PWA installation support.
- Provide a usable responsive web experience where installation is unavailable.
- Test offline and update behavior on target browsers and devices.

## 12. Testing strategy

### 12.1 Unit tests

Test:
- Task and goal validation.
- Status transitions.
- Habit schedule and streak calculations.
- XP award rules and duplicate prevention.
- Rule-based planning recommendations.
- Analytics calculations.
- Date/time calculations.
- Offline queue behavior and conflict detection.

### 12.2 Integration tests

Test:
- Supabase authentication flows.
- RLS isolation between two different users.
- CRUD operations for each approved entity.
- Foreign-key and deletion behavior.
- Database constraints and RPC operations.
- Supabase Storage access policies.
- JSON/CSV export boundaries.

### 12.3 PWA and offline tests

Test:
- Installation on supported browsers.
- Manifest and icons.
- Service worker registration and update lifecycle.
- Opening the app offline.
- Offline viewing of previously synchronized tasks, habits, goals, and dashboard data.
- Offline task creation, editing, and deletion.
- Offline habit completion.
- Closing and reopening the app with pending changes.
- Automatic synchronization after reconnection.
- Duplicate prevention and conflict handling.
- Preservation of pending changes during an application update.
- Multiple devices updating the same account.

### 12.4 Acceptance criteria

A release should not be considered complete unless:

- All approved modules work within their stated scope.
- Excluded functionality is absent.
- Users cannot access another user's records.
- Database constraints reject invalid data even if frontend validation is bypassed.
- Offline-approved operations survive restarts and synchronize correctly.
- No pending offline changes are silently discarded during updates.
- Data export contains only the current user's data.
- Core flows work on mobile, tablet, and desktop layouts.

## 13. Deployment and environment configuration

### 13.1 Environments

Use separate development and production configuration values. At minimum, document:

- Supabase project URL.
- Supabase anon/public key.
- Public application URL.
- Any non-secret public configuration needed by the frontend.

Keep secrets out of source control. Provide `.env.example` with variable names and placeholder values only.

### 13.2 Deployment target

- Deploy the Vite-built frontend to Vercel.
- Configure the production domain and HTTPS.
- Configure Supabase Auth redirect URLs for the deployed domain.
- Apply SQL migrations to the intended Supabase project.
- Verify RLS and Storage policies in the deployed environment.
- Confirm PWA manifest, service worker, caching, and update behavior after deployment.

### 13.3 Free-tier monitoring

Monitor hosting, database, authentication, storage, and bandwidth quotas. Avoid unnecessary background jobs or infrastructure that could exceed free-tier limits. Any future paid dependency should be identified before adoption.

## 14. Recommended development sequence

This is an implementation sequence, not a change to the approved product scope.

### Phase 1 — Project foundation
- Create React + TypeScript + Vite project.
- Configure Tailwind CSS.
- Configure linting, formatting, and TypeScript strictness.
- Set up environment variables.
- Configure Supabase client.
- Establish application layout, routing, and shared UI primitives.

### Phase 2 — Database and security foundation
- Finalize entity definitions and relationships.
- Resolve the recurring-task schema conflict.
- Create version-controlled Supabase migrations.
- Add constraints, indexes, foreign keys, functions, and triggers.
- Enable and test RLS policies.
- Configure Supabase Storage and policies.
- Generate and maintain TypeScript database types.

### Phase 3 — Authentication and profile
- Registration, login, logout, and recovery.
- Profile loading and editing.
- Profile picture upload.
- Session persistence and protected routes.

### Phase 4 — Core productivity features
- Task CRUD, categories, search, filters, and sorting.
- Dashboard and quick task creation.
- Habit CRUD, scheduling, completion, streaks, and history.
- Goal CRUD, status, countdown, history, and progress.

### Phase 5 — Planning and motivation
- Rule-based planning recommendations.
- Deadline monitoring and workload analysis.
- XP rules and award logic.
- Badge unlock logic and gallery.
- Celebration effects and productivity journey.

### Phase 6 — Analytics and settings
- Daily, weekly, monthly, and yearly reports.
- Task completion and status analytics.
- Habit consistency reporting.
- Theme, dark mode, font, dashboard, profile, and security settings.
- Manual JSON/CSV export and account deletion flow.

### Phase 7 — Offline and PWA
- Configure Vite PWA Plugin and Workbox.
- Add manifest, icons, splash experience, and shortcuts.
- Create Dexie.js local schema.
- Implement offline reads and approved offline writes.
- Implement durable operation queue and synchronization.
- Implement conflict handling after its policy is decided.
- Implement update notification/application behavior.

### Phase 8 — Quality assurance and release
- Unit, integration, security, and end-to-end tests.
- Cross-device responsive testing.
- Offline and synchronization testing.
- Production migration and deployment.
- Verify monitoring, recovery, and user-data export.

## 15. Open decisions and implementation blockers

These items were not fully settled in the available project material. Resolve them before implementing the affected behavior.

| Item | Current status | Required clarification |
|---|---|---|
| Task views | List, Kanban, and Calendar were suggested but not approved | Select the task-view modes, or keep a simple list initially |
| Offline conflict policy | Conflict handling is required, but the resolution rule is unspecified | Decide how simultaneous edits/deletes from multiple devices are resolved |
| Recurrence schema | Earlier database modeling discussed recurrence, but recurring tasks were later excluded | Omit recurrence schema or retain dormant structures only |
| XP rules | XP is approved; exact award values and qualifying events are unspecified | Define award rules and duplicate prevention |
| Badge criteria | Badges are approved; unlock conditions are unspecified | Define badge catalog and unlock rules |
| Planning rules | Rule-based recommendations are approved; exact rules are unspecified | Define recommendation inputs, thresholds, and explanations |
| Analytics definitions | Report types are approved; exact calculation definitions are unspecified | Define reporting periods, denominators, and date boundaries |
| Goal progress | Goal progress is approved; exact progress-entry/calculation method is unspecified | Define how progress is measured without adding excluded milestones or task links |
| Data recovery | Manual JSON/CSV export plus recovery was selected; exact restore workflow is unspecified | Define import validation, duplicate handling, and restore confirmation |
| Decision 22 search details | Search strategy was selected in the database discussion; exact option description is not reproduced in the supplied excerpt | Confirm the selected search implementation details before coding |

## 16. Definition of done

A feature is complete only when:

1. It matches the approved scope.
2. UI states and validation messages are implemented.
3. Service/business rules are enforced.
4. Database constraints and RLS protect the data.
5. Loading, empty, error, and success states are handled.
6. Relevant tests pass.
7. Offline behavior is implemented where explicitly required.
8. Documentation and migrations are updated.
9. No excluded functionality has been introduced.

## 17. Source and decision provenance

This document is based on the SmartLife feature decisions and database architecture choices available in the project conversation material, including the supplied conversation excerpt.

The following are treated as approved:
- Product modules 1–4, 6–9, and 12.
- Mandatory PWA module and its five approved requirement categories.
- Exclusions listed in Section 5.
- React + TypeScript, Vite, Tailwind CSS, Supabase, IndexedDB + Dexie.js, Vite PWA Plugin + Workbox, Recharts, and Vercel.
- Normalized PostgreSQL, RLS user isolation, multi-layer validation, Supabase Client SDK, version-controlled migrations, explicit foreign keys, and Supabase Storage.

Where the source material does not define exact business rules, schema columns, conflict resolution, or screen behavior, this document marks those details as open rather than presenting assumptions as approved decisions.
