# Admin interface

For the operator: Authentik's admin, signed in as `akadmin`. Everything the repo configures by blueprint can be read here; edits made here are overwritten when a blueprint reapplies.

## Sub-features

- `users`: Directory, Users: search, New User, Refresh, Revoke Sessions, Delete, per-user edit and Impersonate; Last login column.
- `user-form`: "Edit Internal User": Username, Display name, user type, then custom fields "Time zone (IANA, e.g. Europe/Paris)" (group Settings) and "Workspace joined on the first sign-in (exact name; empty = a workspace of their own)" (group MossyTrunk), Save Changes.
- `groups`: Directory, Groups: mossydew, mossytrunk, mossyleaf-studio, muhmeal, injust.
- `applications`: Applications: MossyDew, MossyTrunk, mossyleaf.studio admin, muhmeal, Injust, each with its group binding.
- `brands`: Customization or System, Brands: mossyleaf (localhost), Injust (injust.localhost), duprat.cloud (personal.localhost) with logo, favicon, CSS.
- `flows`: Flows and Stages, Flows: mossyleaf-authentication, mossyleaf-recovery, mossyleaf-password-change.
- `overview`: Dashboards: Overview, User Statistics, System Tasks.
- `base-url-banner`: "The base URL has not been configured." on every admin page; ignore locally.
- `user-interface-button`: "User interface" returns to the dashboard.

## How to get to it (user POV)

- Sign in as `akadmin` / `admin-password`, then "Admin interface" (Interface d'administration) in the dashboard header, or `http://localhost:21050/if/admin/#/<section>` (`identity/users`, `identity/groups`, `core/applications`, `core/brands`, `flow/flows`).
- Creating a user here is the manual alternative to `invite` (see the server README).

## Driving it with verify

- Tour: signs in as the admin, visits users (grace present), groups (mossytrunk), applications (muhmeal), brands (injust.localhost), flows (mossyleaf-authentication), opens the edit dialog of grace and asserts the two custom field labels; screenshot of each.
- Observable: the lists name the blueprint objects; the dialog shows the fields.

## Gotchas

- The admin pages draw slowly and in the admin's language; assert on blueprint names, not interface words.
- Not driven: New User, Revoke Sessions, Impersonate, editing a flow or brand, Events, Customization pages, Endpoint Devices, Outposts.
