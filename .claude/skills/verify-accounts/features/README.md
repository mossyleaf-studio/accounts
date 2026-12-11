# mossyleaf accounts verification map

Every thing a person sees or does on mossyleaf accounts, with how to reach it. Read this index, find the file by the words you were given (grep works), then open it. All files are driven by one tour: `verify tour` (steps in `steps/tour.mjs`), and each feature also has a small step file or an inline recipe.

## Baseline

- Stack up (`verify up`), `verify doctor` ok. Only `akadmin` / `admin-password` exists; `verify tour` (or `verify invite`) creates the others.
- Browser addresses: `http://localhost:21050` (mossyleaf), `http://injust.localhost:21050` (Injust), `http://personal.localhost:21050` (duprat.cloud). Emails: `http://localhost:21051`.
- Tour users (password `tour-password-1234` after accepting the invitation): `grace@example.com` (groups mossydew and mossytrunk, workspace "Atelier Mousse", mossyleaf brand), `inge@example.com` (group injust, Injust brand), `pam@example.com` (group muhmeal, duprat.cloud brand). Steps files use `ada@example.com` (group mossydew).
- Apps (group -> client id): mossydew -> `mossydew`, mossytrunk -> `mossytrunk`, mossyleaf-studio -> `mossyleaf-studio`, muhmeal -> `muhmeal`, injust -> `injust`.

## Conventions

- Proof = screenshot of the action, screenshot of the result, plus the stored side effect (email in Mailpit, claims, admin list). Evidence goes to `.claude/verify-evidence/`.
- Unreachable path: report the command and the missing precondition; do not call a skipped path verified.
- Never click an app tile or let the browser reach an app: tiles lead to production hosts. The harness blocks `localhost:8080/8090/8095/8098`.

## Features

| File | What is in it |
| --- | --- |
| [sign-in.md](sign-in.md) | sign-in page, Email or Username, Password, Log in, wrong password "Failed to authenticate.", Forgot username or password? link, language menu, three looks by address (mossyleaf, Injust dark, duprat.cloud personal), phone layout, second factor (code, passkey, recovery code), five wrong passwords, 30-day session, sign out |
| [invitation.md](invitation.md) | operator invitation (`make invite`), unknown group refusal, re-invite, user attributes (time zone, language, MossyTrunk workspace), invitation email link valid 7 days, confirmation step, first password, "Choose a new password" on arrival, signed in at the dashboard |
| [password.md](password.md) | forgotten password (Email, same answer for an unknown address, Resend Email, link valid 30 minutes), 12-character rule "Use at least 12 characters.", New password, Repeat the password, change password from the user settings, per-brand reset email |
| [emails.md](emails.md) | the six emails (invitation and reset for mossyleaf, Injust, duprat.cloud), French and English text, button, plain link, subject, sender, Mailpit |
| [dashboard-and-settings.md](dashboard-and-settings.md) | Application Dashboard, app tiles by group, search, tile menu, list view, notifications, avatar menu, Sign out current user, empty state, user settings tabs (User details, Sessions, Consent, Credentials with MFA devices and tokens, Connected services), Locale, Save, Change password, Admin interface link |
| [app-access.md](app-access.md) | which apps a user's groups open: tiles, OpenID authorize and Permission denied, code redirect, token and userinfo claims (groups, zoneinfo, mossytrunk_workspace), end-session logout, discovery documents, no consent screen |
| [admin.md](admin.md) | admin interface: Users list and user form (Time zone, Workspace joined on the first sign-in), Groups, Applications, Brands, Flows, base URL warning |
