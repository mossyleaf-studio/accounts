# Application dashboard and user settings

What a signed-in person sees: the apps their groups open, and their own account pages. Both are Authentik's own screens in the mossyleaf look.

## Sub-features

- `dashboard`: "Application Dashboard" with one tile per app the user may open: MossyDew, MossyTrunk, "mossyleaf.studio admin", Injust, GlitchTip.
- `tiles-by-group`: a tile shows only for a user in the app's group (mossydew, mossytrunk, mossyleaf-studio, injust, authentik Admins); other tiles are absent, not greyed.
- `tile-link`: a tile leads to the production address (`https://mossydew.mossyleaf.studio/`, `https://mossytrunk.mossyleaf.studio/`, `https://mossyleaf.studio/admin/`, Injust and GlitchTip addresses from the server settings).
- `tile-menu`: the three dots show the app's publisher ("mossyleaf") and description ("Orders, stock and accounting for a small business").
- `search`: box "Search for an application by name" filters the tiles.
- `list-view`: icon next to the search switches between tiles and a list.
- `empty`: "No Application available." with "Create a new application" and "Refer to documentation" for a user in no app group (the admin sees it too).
- `header`: logo, notification bell with a count, gear (user settings), "Admin interface" button for administrators, avatar menu.
- `avatar-menu`: the account name and email, "Sign out current user".
- `settings-details`: tab User details: Username, Name, Email, Locale (language) and Save; the password block with "Change password".
- `settings-sessions`: tab Sessions: the user's browser sessions with last IP, last used, expiry, and a delete action.
- `settings-consent`: tab Consent: approvals given to apps (empty: apps do not ask).
- `settings-credentials`: tab Credentials: "MFA Devices" with an enroll dropdown (static recovery codes, TOTP, WebAuthn passkey), Refresh, delete; "Tokens and App passwords" with "New Token" and "New App Password".
- `settings-services`: tab Connected services: sign-in sources linked to the account (none here).
- `change-password`: see password.md.

## How to get to it (user POV)

- After any sign-in without a pending app: `http://localhost:21050/if/user/` (the Application Dashboard, `#/library`).
- Gear icon, or `/if/user/#/settings`, then the tabs on the left: `page-details`, `page-sessions`, `page-consents`, `page-credentials`, `page-sources`.
- Avatar menu at the top right (needs the dropdown open).
- The labels follow the user's language: French for invited users ("Détails de l'utilisateur", "Sessions", "Approbation", "Identifiants", "Services connectés", "Enregistrer").
- "Admin interface" appears only for superusers.

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it invited `dash@example.com` (groups mossydew and mossytrunk, workspace "Atelier Mousse"), `dash-injust@example.com` (Injust brand) and `dash-none@example.com` (no group, duprat.cloud). The journey accepts the invitation (password `dash-pass-1234`) and then changes the password to `dash-changed-5678`, so it runs once per stack.

- **Open the dashboard.** `await acceptInvitation('mossyleaf', 'dash@example.com', 'dash-pass-1234')`. The tiles MossyDew and MossyTrunk show; "Injust" is absent. `await page.getByRole('link', { name: /MossyTrunk/ }).first().getAttribute('href')` starts with `https://mossytrunk.mossyleaf.studio` (never click it).
- **Search.** `await page.getByPlaceholder(/Search for an application|Rechercher une application/).fill('Trunk')`. The MossyDew tile disappears.
- **Settings tabs.** `await page.goto(url('mossyleaf', '/if/user/#/settings'))`, click each of "Détails de l'utilisateur", "Sessions", "Approbation", "Identifiants", "Services connectés" and `shot` once the network is idle.
- **Change password.** On the details tab, `await page.getByRole('link', { name: /Changer le mot de passe|Change password/ }).click()`, fill `input[name="password"]` and `input[name="password_repeat"]` with `dash-changed-5678`, Continue. Back on `/if/user/`.
- **Old and new.** `await signOut()`; the old password shows "Failed to authenticate."; the changed one reaches the dashboard.
- **Other brands.** `dash-injust@example.com` sees only the Injust tile; `dash-none@example.com` sees the empty state and no tile. Shots `dashboard-injust`, `dashboard-personal`.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/dashboard-and-settings.mjs` saves shots `dashboard`, `dashboard-search`, `settings-details`, `settings-sessions`, `settings-consent`, `settings-credentials`, `settings-services`, `change-password`, `old-password-refused`, `signed-in-with-changed-password`. The state read: `userByEmail('dash@example.com').password_change_date` moved, printed as `proof: password_change_date <t1> -> <t2>`; `proof: tiles MossyDew and MossyTrunk, MossyTrunk leads to https://mossytrunk.mossyleaf.studio/`.

## Gotchas

- The dashboard needs a second or two to draw: wait for a tile name before the screenshot.
- Tile launch URLs are production hosts: assert the `href`, never click.
- The "Admin interface" link is shown in `admin.md`.
- Not driven: saving User details (name, email, Locale), deleting a session, enrolling a device, creating a token or app password, the list view toggle's result, the tile menu, "Create a new application".
