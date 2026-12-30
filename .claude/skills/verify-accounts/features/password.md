# Forgotten and changed passwords

One flow, `mossyleaf-recovery` (title "Choose a new password"), serves forgotten passwords and invitations. Signed-in users change their password from their settings.

## Sub-features

- `forgot-link`: "Forgot username or password?" under the sign-in button.
- `ask-email`: "Choose a new password", "Enter the email address or username associated with your account.", field "Email", Continue.
- `same-answer`: an unknown address gets the same next screen as a known one, so the page does not reveal which accounts exist.
- `check-inbox`: "Check your Inbox for a verification email." with "Resend Email".
- `reset-email`: the brand's "Nouveau mot de passe <brand> · Reset your <brand> password" email, link valid 30 minutes.
- `second-factor`: a user with a two-factor device gives its code before the new password; a user without one never sees this step. Who lost the device too asks an admin, who deletes it (`make check` runs it with a recovery code).
- `choose-password`: Continue on the confirmation, then "New password" and "Repeat the password".
- `rules`: at least 12 characters ("Use at least 12 characters."), both fields equal; no other rule.
- `signed-in`: after the new password the user is signed in on the dashboard.
- `deactivated`: a deactivated account gets the same screens and email, but the new password ends on the access-denied screen of the brand, with no session; it stays deactivated until an admin activates it (`make check`).
- `change-password`: user settings, User details, "Change password" button, flow "Change your password" with the same two fields and rule, back to the settings.

## How to get to it (user POV)

- Sign-in page, "Forgot username or password?", or `/if/flow/mossyleaf-recovery/` on any brand's address.
- An invitation link lands on the same flow with the address already known.
- Settings: gear icon in the dashboard header, tab User details (Détails de l'utilisateur), button at the bottom ("Changer le mot de passe" in French), flow at `/flows/-/configure/<id>/`.
- A wrong password on the sign-in page does not offer reset by itself; only the link does.

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it invited `pass@example.com` (group mossydew). The journey accepts that invitation itself (password `pass-first-1234`), so it runs once per stack; `VERIFY_EMAIL=<address>` (after `verify invite`) runs it for another user.

- **Set the first password.** `await acceptInvitation('mossyleaf', email, 'pass-first-1234')` then `await signOut()`. Read `userByEmail(email).password_change_date` as the value before.
- **Ask for the reset.** `await page.getByRole('link', { name: 'Forgot username or password?' }).click()`, fill `input[name="uidField"]` with the address, Continue. The page says "Check your Inbox for a verification email." and offers "Resend Email".
- **Open the email link.** `const { link, message } = await mailLink(email, 'Nouveau mot de passe'); await page.goto(link)`. The subject is "Nouveau mot de passe mossyleaf · Reset your mossyleaf password"; Continue on the confirmation.
- **Too short.** Type `short` in both fields, Continue. "Use at least 12 characters." shows and the fields stay.
- **New password.** Type `pass-second-5678` twice, Continue. `/if/user/`, signed in.
- **Old and new.** `await signOut()`; `await signIn('mossyleaf', email, 'pass-first-1234')` shows "Failed to authenticate."; `await signIn('mossyleaf', email, 'pass-second-5678')` reaches `/if/user/` with the MossyDew tile.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/password.mjs` saves shots `recovery-email-asked`, `recovery-email-sent`, `new-password-too-short`, `new-password`, `signed-in-after-reset`, `old-password-refused`, `signed-in-with-new-password`. The state read: `userByEmail('pass@example.com').password_change_date` is later than the value before, printed as `proof: before password_change_date <t1>` and `proof: after password_change_date <t2>, old password refused, new one accepted`; `verify mail` lists the reset email to `pass@example.com`.

## Gotchas

- The link is single use and bound to the browser session that asked: ask and open it in the same run. Asking twice in one browser session leaves the second ask on "Check your Inbox" (the flow resumes where it was): open a fresh browser state between asks.
- A reset requested from the sign-in page carries `?next=%2F`; the plain-text link is the same as the button's, and `steps/emails.mjs` fails when they differ.
- `Failed to authenticate.` after a reset means the old password is still being typed.
- `make check` covers the second factor on recovery with a recovery code (refused without one, accepted with one). Not driven: TOTP and passkeys on recovery, link expiry after 30 minutes, "Resend Email" pressed, change-password from the settings (driven by `dashboard-and-settings.md`).
