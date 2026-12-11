# Application dashboard and user settings

What a signed-in person sees: the apps their groups open, and their own account pages. Both are Authentik's own screens in the mossyleaf look.

## Sub-features

- `dashboard`: "Application Dashboard" with one tile per app the user may open: MossyDew, MossyTrunk, "mossyleaf.studio admin", muhmeal, Injust.
- `tiles-by-group`: a tile shows only for a user in the app's group (mossydew, mossytrunk, mossyleaf-studio, muhmeal, injust); other tiles are absent, not greyed.
- `tile-link`: a tile leads to the production address (`https://mossydew.mossyleaf.studio/`, `https://mossytrunk.mossyleaf.studio/`, `https://mossyleaf.studio/admin/`, muhmeal and Injust addresses from the server settings).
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

- Tour: grace's dashboard (MossyDew and MossyTrunk present, muhmeal and Injust absent, MossyTrunk tile href checked without clicking), search "Trunk", the tile menu, the five settings tabs with a screenshot each, the change-password flow; inge's and pam's dashboards; the admin's dashboard with its "Admin interface" link.
- Stable handles: tab buttons by role `tab`, `#add-mfa-toggle`, the link "Changer le mot de passe" / "Change password".
- Observable: tile names, tab content screenshots.

## Gotchas

- The dashboard needs a second or two to draw: wait for a tile name before the screenshot.
- Tile launch URLs are production hosts: assert the `href`, never click.
- Not driven: saving User details (name, email, Locale), deleting a session, enrolling a device, creating a token or app password, the list view toggle's result, "Create a new application".
