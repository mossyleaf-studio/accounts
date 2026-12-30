# Invitation and first password

Accounts are not self-service. The operator invites a person; the person chooses a password from an emailed link and is signed in.

## Sub-features

- `invite-command`: `verify invite EMAIL=.. NAME=.. [GROUPS="mossydew mossytrunk"] [CONTEXT=mossyleaf|injust|personal] [WORKSPACE=".."]` creates or updates the user, adds the groups, sends the email. Defaults: groups mossydew and mossytrunk for mossyleaf, injust for injust, none for personal; time zone Europe/Paris, language fr, link valid 7 days.
- `unknown-group`: a group that does not exist stops the command with an error and sends nothing; so does an unknown context.
- `re-invite`: inviting an existing address prints "already exists", keeps its groups, adds the new ones and sends a fresh link; the previous invitation and any admin-interface link stop working.
- `attributes`: the user gets Time zone (`timezone`), language and, with WORKSPACE, the MossyTrunk workspace ("Workspace joined on the first sign-in").
- `link-page`: the link opens "Choose a new password" showing the address with "Not you?" and a Continue button (confirmation step, so mail scanners cannot burn the link).
- `first-password`: fields "New password" and "Repeat the password" (placeholders "At least 12 characters", "Same password again"), Continue.
- `signed-in`: the user lands signed in on the Application Dashboard.
- `link-single-use`: a used or expired link restarts the flow at "Email".
- `deactivated`: `invite` for a deactivated account exits non-zero ("is deactivated: an admin must activate it first"), sends and changes nothing; a link sent before ends on the access-denied screen after the password and the account stays deactivated (`make check` covers both).

## How to get to it (user POV)

- Operator: `make invite` (here `verify invite`); the server README describes the admin-interface alternative, whose link does not verify the email.
- Person: the button "Choisir mon mot de passe" in the email, or the plain link under it (path `/if/flow/mossyleaf-recovery/?flow_token=..`, on the brand's address).
- The email and the page take the brand of the invitation context.

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it invited `ada@example.com` (group mossydew), `inge@example.com` (Injust) and `pam@example.com` (duprat.cloud). The journey runs once per stack; for another address run `verify invite EMAIL=.. NAME=.. GROUPS=mossydew` and set `VERIFY_EMAIL=<address>` before `verify run`.

- **Read the user before.** `await userByEmail(email)`. `last_login` is `null`, `groups_obj` is `mossydew`, `attributes.timezone` is `Europe/Paris`.
- **Open the invitation.** `const { link, message } = await mailLink(email, 'Votre compte'); await page.goto(link)`. The subject is "Votre compte mossyleaf · Your mossyleaf account" and the page "Choose a new password" shows the address with "Not you?" and the button Continue.
- **Confirm and choose.** `await page.getByRole('button', { name: 'Continue' }).click()`, fill `input[name="password"]` and `input[name="password_repeat"]` with `first-password-1234`, Continue. `await page.waitForURL(/\/if\/user\//)`: the Application Dashboard with the MossyDew tile.
- **Sign out and in with it.** `await signOut()` then `await signIn('mossyleaf', email, 'first-password-1234')`; `/if/user/` again.
- **Unknown group.** `verify invite EMAIL=nobody@example.com GROUPS=no-such-group` exits non-zero and sends nothing (`verify run` of this journey runs it first and prints `proof: invite refuses an unknown group`).
- **Other brands.** `inge@example.com` and `pam@example.com` accept their branded invitations. Shots `signed-in-after-invitation-injust`, `signed-in-after-invitation-personal`.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/invitation.mjs` saves shots `invitation-confirm`, `first-password`, `signed-in-after-invitation`, `signed-out`, `second-sign-in`. The state read: `userByEmail('ada@example.com')` after the run has `last_login` not null, `password_change_date` later than before and `is_active` true, printed as `proof: before ada@example.com|last_login null|groups mossydew|timezone Europe/Paris` and `proof: after ada@example.com|last_login <timestamp>|password_change_date moved|is_active true`. `verify mail` lists `ada@example.com | Votre compte mossyleaf · Your mossyleaf account`.

## Gotchas

- Each `invite` creates a new link; `mailLink` takes the newest email. A link is consumed when its flow completes or restarts, so a second run of the journey on the same user fails at the password fields: re-invite first (the new link works again) or start a fresh stack.
- `invite` prints Authentik JSON log lines; the helper filters them. The exit code is the real answer.
- Not driven: `REMOTE=1` invitation on the server, an expired link (valid 7 days), re-inviting an existing address ("already exists"); the invitation of the other two brands is also read by `emails.md`.
