# Emails

Two emails exist, each in three brand versions, each in French and English in the same message. Locally every email goes to Mailpit.

## Sub-features

- `invitation-mossyleaf`: subject "Votre compte mossyleaf · Your mossyleaf account", "Bienvenue, <name>", button "Choisir mon mot de passe", plain link under it, "Ce lien est valable 6 jours, 23 heures."
- `invitation-injust`: subject "Votre compte Injust · Your Injust account", Injust frame (black, red).
- `invitation-personal`: subject "Votre compte duprat.cloud · Your duprat.cloud account", light frame.
- `reset-mossyleaf`: subject "Nouveau mot de passe mossyleaf · Reset your mossyleaf password", link valid 30 minutes.
- `reset-injust`: subject "Nouveau mot de passe Injust · Reset your Injust password".
- `reset-personal`: subject "Nouveau mot de passe duprat.cloud · Reset your duprat.cloud password".
- `sender`: mossyleaf mails come from "mossyleaf <accounts@mossyleaf.test>" locally; Injust and duprat.cloud use their own sender address.
- `language`: the text follows the user's language (French for invited users, English for others); the subject carries both.
- `text-copy`: every email also has a plain-text part with the same link as the button, and the name as typed.

## How to get to it (user POV)

- Invitation: sent by `invite` (operator) to the invited address.
- Reset: sent after "Forgot username or password?" and the address, only when the account exists (an unknown address gets no email and no error).
- Which brand's email goes out follows the address the person used (their brand), not their groups.
- Read in Mailpit at `http://localhost:21051`, or `verify mail`.

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it sent invitations to `mail-a@example.com` (mossyleaf), `mail-b@example.com` (`CONTEXT=injust`) and `mail-c@example.com` (`CONTEXT=personal`). The journey requests the resets itself.

- **Read the three invitations.** `const { link, message } = await mailLink(email, 'Votre compte')` for each address. The subject carries the brand ("Votre compte Injust · Your Injust account"), `message.From.Address` is the brand's sender (`accounts@mossyleaf.test`, `accounts@injustmusic.com`, `accounts@duprat.cloud`), the link is on the brand's host (`localhost`, `injust.localhost`, `personal.localhost`) and the plain-text part has `flow_token=`.
- **Render each one.** `await page.goto(mailView(message.ID))`, `shot`. The frame, the button "Choisir mon mot de passe" and the French and English text show in the brand's look.
- **Ask the three resets.** `await page.goto(url(brand, '/if/flow/mossyleaf-recovery/'))`, fill `input[name="uidField"]` with the address, Continue, then `mailLink(email, 'Nouveau mot de passe')`: "Nouveau mot de passe <brand> · Reset your <brand> password", rendered through `mailView`.
- **Reset from the sign-in page.** Click "Forgot username or password?", ask for `mail-a`, read the button link and the plain-text link of the message: the run prints both and fails when they differ (as it does for every other email).
- **Follow the text links.** The plain-text reset link of `mail-a` sets a new password; the plain-text invitation link of `mail-b` accepts its invitation. Both end on `/if/user/`, so the journey needs a fresh seed.
- **Unknown address.** On a fresh browser state, ask a reset for `nobody-here@example.com`: the same "Check your Inbox" screen. Then ask for `mail-a` again, wait until its next reset email is in Mailpit and read `mails('nobody-here@example.com')`: no message.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/emails.mjs` saves shots `invitation-email-mossyleaf`, `invitation-email-injust`, `invitation-email-personal`, `reset-email-mossyleaf`, `reset-email-injust`, `reset-email-personal`, `reset-by-text-link`, `invitation-by-text-link`, `reset-unknown-address`. The state read is Mailpit: the printed `proof: invitation ...` and `proof: reset ...` lines show subject, sender and link per brand, and `proof: emails sent to an unknown address: 0`. `verify mail` lists the same subjects.

## Gotchas

- Mailpit keeps messages until `down`; `mailLink` takes the newest for an address.
- Not driven: the second-factor reset and mail clients' own rendering.
