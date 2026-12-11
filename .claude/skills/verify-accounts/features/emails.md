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
- `text-copy`: every email also has a plain-text part with the same link.

## How to get to it (user POV)

- Invitation: sent by `invite` (operator) to the invited address.
- Reset: sent after "Forgot username or password?" and the address, only when the account exists (an unknown address gets no email and no error).
- Which brand's email goes out follows the address the person used (their brand), not their groups.
- Read in Mailpit at `http://localhost:21051`, or `verify mail`.

## Driving it with verify

- `mails(to)` returns messages with `Subject`, `Text`, `HTML`; `mailLink(to, subjectPart)` returns the flow link; `mailView(id)` is the page that renders it; `shot` it.
- Tour: the three invitation emails rendered and screenshotted (subject asserted to carry the brand), the Injust and duprat.cloud reset subjects asserted.
- Observable: the plain link host is the brand's address (`injust.localhost:21050`), the button leads to the recovery flow with `flow_token`.

## Gotchas

- Mailpit keeps messages until `down`; always take the newest for an address.
- Not driven: the mossyleaf reset email rendering (asserted only by `forgot-password.mjs` through its subject), the injust and personal text parts, mail clients' own rendering.
