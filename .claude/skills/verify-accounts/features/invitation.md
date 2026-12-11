# Invitation and first password

Accounts are not self-service. The operator invites a person; the person chooses a password from an emailed link and is signed in.

## Sub-features

- `invite-command`: `verify invite EMAIL=.. NAME=.. [GROUPS="mossydew mossytrunk"] [CONTEXT=mossyleaf|injust|personal] [WORKSPACE=".."]` creates or updates the user, adds the groups, sends the email. Defaults: groups mossydew and mossytrunk for mossyleaf, injust for injust, muhmeal for personal; time zone Europe/Paris, language fr, link valid 7 days.
- `unknown-group`: a group that does not exist stops the command with an error and sends nothing; so does an unknown context.
- `re-invite`: inviting an existing address prints "already exists", keeps its groups, adds the new ones and sends a fresh link.
- `attributes`: the user gets Time zone (`timezone`), language and, with WORKSPACE, the MossyTrunk workspace ("Workspace joined on the first sign-in").
- `link-page`: the link opens "Choose a new password" showing the address with "Not you?" and a Continue button (confirmation step, so mail scanners cannot burn the link).
- `first-password`: fields "New password" and "Repeat the password" (placeholders "At least 12 characters", "Same password again"), Continue.
- `signed-in`: the user lands signed in on the Application Dashboard.
- `link-single-use`: a used or expired link restarts the flow at "Email".

## How to get to it (user POV)

- Operator: `make invite` (here `verify invite`); the server README describes the admin-interface alternative.
- Person: the button "Choisir mon mot de passe" in the email, or the plain link under it (path `/if/flow/mossyleaf-recovery/?flow_token=..`, on the brand's address).
- The email and the page take the brand of the invitation context.

## Driving it with verify

- `steps/accept-invitation.mjs` (set `VERIFY_EMAIL` to the invited address): finds the email with `mailLink(email, 'Votre compte')`, opens it, Continue, types the password `first-password-1234`, lands on `/if/user/`, signs out, signs in again with the password.
- Stored result: `verify mail` shows the invitation (subject "Votre compte <brand> · Your <brand> account"); the admin Users list shows the user and its Last login.
- Tour: three invitations (grace, inge, pam), one per brand, each accepted through the browser; emails rendered in Mailpit.

## Gotchas

- Each `invite` creates a new link; use the newest email. A link is consumed when its flow completes or restarts.
- `invite` prints Authentik JSON log lines; the helper filters them. The exit code is the real answer.
- Not driven: `REMOTE=1` invitation on the server, an expired link.
