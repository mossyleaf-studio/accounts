# mossyleaf accounts verification map

Every thing a person sees or does on mossyleaf accounts, with how to reach it. Read this index, find the file by the words you were given (grep works), then open it. Each file has Sub-features, How to get to it, Driving it with verify, Gotchas, and its own journey `steps/<feature>.mjs`; `verify tour` (`steps/tour.mjs`) walks all of them at once.

## Baseline

- Stack up (`verify up`), `verify doctor` ok. Only `akadmin` / `admin-password` exists; `verify tour` (or `verify invite`) creates the others.
- Browser addresses: `http://localhost:21050` (mossyleaf), `http://injust.localhost:21050` (Injust), `http://personal.localhost:21050` (duprat.cloud). Emails: `http://localhost:21051`.
- `verify seed` invites the users the journeys use (`ada`, `signin`, `dash`, `adm`, `pass`, `apps`, `mail-a`, `mail-b`, `mail-c`, all `@example.com`); each journey accepts its own invitation, so run `verify seed` once on a fresh stack and run each journey once (`verify down` then `verify up` and `verify seed` to start over; `VERIFY_EMAIL` overrides the user of `invitation` and `password`, after `verify invite` for a new address).
- Tour users (password `tour-password-1234` after accepting the invitation): `grace@example.com` (groups mossydew and mossytrunk, workspace "Atelier Mousse", mossyleaf brand), `inge@example.com` (group injust, Injust brand), `pam@example.com` (no group, duprat.cloud brand). `invitation.mjs` uses `ada@example.com` (group mossydew).
- Apps (group -> client id): mossydew -> `mossydew`, mossytrunk -> `mossytrunk`, mossyleaf-studio -> `mossyleaf-studio`, injust -> `injust`, authentik Admins -> `glitchtip`.

## Driving conventions

- Start every journey from the baseline unless its `Preconditions:` say otherwise; a journey that saves something is run once per stack, and `verify down`, `verify up`, `verify seed` start over.
- Prefer ARIA roles and the visible English labels (`getByRole`, `getByText`, `getByPlaceholder`); Authentik's pages use shadow DOM, so the fields are `input[name="uidField"]`, `input[name="password"]` and `input[name="password_repeat"]`. Wait for an element or a URL, never a fixed sleep.
- Every command in a recipe is literal: the Playwright call goes into a steps file as written, and `verify mail` and the stored-state reads run as written.
- Each feature has its journey `steps/<feature>.mjs`: `verify run .claude/skills/verify-accounts/steps/<feature>.mjs`. Helpers from `drive.mjs`: `signIn`, `acceptInvitation(brand, email, password)`, `signOut(brand)`, `mailLink`, `mailView`, `mails`, `url`, `shot`, `appRedirects`, `adminApi(path)` (GET on `/api/v3` as `akadmin`) and `userByEmail(email)` (the user row from the admin API: `last_login`, `password_change_date`, `groups_obj`, `attributes`).
- Never click an app tile or let the browser reach an app: tiles lead to production hosts. The harness blocks `localhost:8080/8090/8098`.
- Read data that moves with today (links, timestamps, tokens) from the page, Mailpit or the admin API, never hard-code it.

## Proof and skip reporting

- Capture the action and its result, not only the last screen: a `shot()` before and after each step that changes something.
- A save is proven by a second, read-only view of the stored state: the email in Mailpit (`verify mail`, `mails()`), the user row from the admin API (`userByEmail`), or the claims from the userinfo endpoint. These stand where mossytrunk reads SQL.
- Name the feature file and the entry point used with each proof.
- Report an unreachable path with the command tried and the missing precondition. Never report a skipped entry point as verified through another one.

## Feature entry contract

Each feature file starts with an H1 and one paragraph on what the user sees. Then exactly four H2s, in this order:

1. `Sub-features`: short IDs, one line each.
2. `How to get to it (user POV)`: every entry point.
3. `Driving it with verify`: starts with `Preconditions:`, then labeled bullets `**Action.** what the user does. `command`. What they then see.`, ending with a `**Proof.**` bullet (screenshots and the state read with its expected value).
4. `Gotchas`: traps that waste or invalidate a run, and each path left undriven with its missing precondition.

## Features

| File | What is in it |
| --- | --- |
| [sign-in.md](sign-in.md) | sign-in page, Email or Username, Password, Log in, wrong password "Failed to authenticate.", Forgot username or password? link, language menu, three looks by address (mossyleaf, Injust dark, duprat.cloud personal), phone layout, second factor (code, passkey, recovery code), five wrong passwords, 30-day session, sign out Journey: `steps/sign-in.mjs`. |
| [invitation.md](invitation.md) | operator invitation (`make invite`), unknown group refusal, re-invite, user attributes (time zone, language, MossyTrunk workspace), invitation email link valid 7 days, confirmation step, first password, "Choose a new password" on arrival, signed in at the dashboard Journey: `steps/invitation.mjs`. |
| [password.md](password.md) | forgotten password (Email, same answer for an unknown address, Resend Email, link valid 30 minutes), 12-character rule "Use at least 12 characters.", New password, Repeat the password, change password from the user settings, per-brand reset email Journey: `steps/password.mjs`. |
| [emails.md](emails.md) | the six emails (invitation and reset for mossyleaf, Injust, duprat.cloud), French and English text, button, plain link, subject, sender, Mailpit Journey: `steps/emails.mjs`. |
| [dashboard-and-settings.md](dashboard-and-settings.md) | Application Dashboard, app tiles by group, search, tile menu, list view, notifications, avatar menu, Sign out current user, empty state, user settings tabs (User details, Sessions, Consent, Credentials with MFA devices and tokens, Connected services), Locale, Save, Change password, Admin interface link Journey: `steps/dashboard-and-settings.mjs`. |
| [app-access.md](app-access.md) | which apps a user's groups open: tiles, OpenID authorize and Permission denied, code redirect, token and userinfo claims (groups, zoneinfo, mossytrunk_workspace), end-session logout, discovery documents, no consent screen Journey: `steps/app-access.mjs`. |
| [admin.md](admin.md) | admin interface: Users list and user form (Time zone, Workspace joined on the first sign-in), Groups, Applications, Brands, Flows, base URL warning Journey: `steps/admin.mjs`. |
