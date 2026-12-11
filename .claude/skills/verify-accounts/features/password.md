# Forgotten and changed passwords

One flow, `mossyleaf-recovery` (title "Choose a new password"), serves forgotten passwords and invitations. Signed-in users change their password from their settings.

## Sub-features

- `forgot-link`: "Forgot username or password?" under the sign-in button.
- `ask-email`: "Choose a new password", "Enter the email address or username associated with your account.", field "Email", Continue.
- `same-answer`: an unknown address gets the same next screen as a known one, so the page does not reveal which accounts exist.
- `check-inbox`: "Check your Inbox for a verification email." with "Resend Email".
- `reset-email`: the brand's "Nouveau mot de passe <brand> · Reset your <brand> password" email, link valid 30 minutes.
- `second-factor`: a user with a two-factor device gives its code before the new password; a user without one never sees this step. Who lost the device too asks an admin, who deletes it.
- `choose-password`: Continue on the confirmation, then "New password" and "Repeat the password".
- `rules`: at least 12 characters ("Use at least 12 characters."), both fields equal; no other rule.
- `signed-in`: after the new password the user is signed in on the dashboard.
- `change-password`: user settings, User details, "Change password" button, flow "Change your password" with the same two fields and rule, back to the settings.

## How to get to it (user POV)

- Sign-in page, "Forgot username or password?", or `/if/flow/mossyleaf-recovery/` on any brand's address.
- An invitation link lands on the same flow with the address already known.
- Settings: gear icon in the dashboard header, tab User details (Détails de l'utilisateur), button at the bottom ("Changer le mot de passe" in French), flow at `/flows/-/configure/<id>/`.
- A wrong password on the sign-in page does not offer reset by itself; only the link does.

## Driving it with verify

- `steps/forgot-password.mjs` (`VERIFY_EMAIL`, default ada): asks for the reset, waits for the email `Nouveau mot de passe`, sets `second-password-5678`, signs out, signs in with it.
- Tour: the recovery page and the check-inbox screen on the three brands, an unknown address on mossyleaf, the reset emails of Injust and duprat.cloud asserted by subject, the change-password flow as grace.
- Stored result: the email in Mailpit; signing in with the new password.

## Gotchas

- The link is single use and bound to the browser session that asked: ask and open it in the same run.
- `Failed to authenticate.` after a reset means the old password is still being typed.
- Not driven: the second factor, link expiry after 30 minutes, "Resend Email", a password under 12 characters.
