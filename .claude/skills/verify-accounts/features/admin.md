# Admin interface

For the operator: Authentik's admin, signed in as `akadmin`. Everything the repo configures by blueprint can be read here; edits made here are overwritten when a blueprint reapplies.

## Sub-features

- `users`: Directory, Users: search, New User, Refresh, Revoke Sessions, Delete, per-user edit and Impersonate; Last login column.
- `user-form`: "Edit Internal User": Username, Display name, user type, then custom fields "Time zone (IANA, e.g. Europe/Paris)" (group Settings) and "Workspace joined on the first sign-in (exact name; empty = a workspace of their own)" (group MossyTrunk), Save Changes.
- `deactivate`: per-user Deactivate / Activate; a deactivated account stays off whatever emailed link is followed, including the admin's own Recovery links.
- `groups`: Directory, Groups: mossydew, mossytrunk, mossyleaf-studio, injust.
- `applications`: Applications: MossyDew, MossyTrunk, mossyleaf.studio admin, Injust, GlitchTip, each with its group binding.
- `brands`: Customization or System, Brands: mossyleaf (localhost), Injust (injust.localhost), duprat.cloud (personal.localhost) with logo, favicon, CSS.
- `flows`: Flows and Stages, Flows: mossyleaf-authentication, mossyleaf-recovery, mossyleaf-password-change.
- `overview`: Dashboards: Overview, User Statistics, System Tasks.
- `base-url-banner`: "The base URL has not been configured." on every admin page; ignore locally.
- `user-interface-button`: "User interface" returns to the dashboard.

## How to get to it (user POV)

- Sign in as `akadmin` / `admin-password`, then "Admin interface" (Interface d'administration) in the dashboard header, or `http://localhost:21050/if/admin/#/<section>` (`identity/users`, `identity/groups`, `core/applications`, `core/brands`, `flow/flows`).
- Creating a user here is the manual alternative to `invite` (see the server README).

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it created `adm@example.com` (group mossytrunk, workspace "Atelier Mousse", time zone `Europe/Paris`). The journey flips that user's time zone between `Europe/Paris` and `Europe/Lisbon`, so it can run again.

- **Sign in as the admin.** `await signIn('mossyleaf', 'akadmin', 'admin-password')`. The dashboard header has the link "Admin interface".
- **Visit the sections.** `await page.goto(url('mossyleaf', '/if/admin/#/<section>'))` for `identity/users` (shows `adm@example.com`), `identity/groups` (mossytrunk), `core/applications` (MossyTrunk), `core/brands` (injust.localhost), `flow/flows` (mossyleaf-authentication), and `shot` each.
- **Open the user form.** In the row of `adm@example.com`, the Edit button. The dialog shows "Time zone (IANA, e.g. Europe/Paris)" and "Workspace joined on the first sign-in".
- **Edit the time zone.** `await page.getByRole('textbox', { name: /Time zone/ }).fill('Europe/Lisbon')` (`Europe/Paris` when it already reads Lisbon), press "Save Changes", open the form again: the field reads the new value.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/admin.mjs` saves shots `dashboard-admin`, `admin-identity-users`, `admin-identity-groups`, `admin-core-applications`, `admin-core-brands`, `admin-flow-flows`, `admin-user-form-edited`, `admin-user-form-reopened`. The state read: `userByEmail('adm@example.com').attributes.timezone` from the admin API is the new value, printed as `proof: time zone before Europe/Paris` and `proof: time zone after reopening Europe/Lisbon, admin API attributes.timezone Europe/Lisbon` (the other way round on a second run).

## Gotchas

- The admin pages draw slowly and in the admin's language; assert on blueprint names, not interface words.
- The journey leaves `adm@example.com` on the time zone it set; a blueprint reapply does not restore it.
- Not driven: New User, Revoke Sessions, Impersonate, editing a flow or brand, Events, Customization pages, Endpoint Devices, Outposts, the empty "No Application available." state.
