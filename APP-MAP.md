# mossyleaf accounts app map

Where each thing you can see on the sign-in pages and in their emails lives in this repository. Read it when someone names a part of the UI ("the paper sheet on the sign-in page", "the reset email", "the Injust logo"), then open only the file in that row.

**Any change to the UI updates this file in the same commit** (rule in [CLAUDE.md](CLAUDE.md)).

How to read it:

- The pages are [Authentik](https://goauthentik.io)'s own. This repository changes their colours, logo, steps, fields and emails, not their markup. What no row names is Authentik's: the **Log in** button, the dashboard, the admin, most wording and its French.
- Paths are from the repository root. `name` in backticks is something to search for in the file of that row: an `id:` or `name:` of a blueprint, or a CSS selector.
- Three looks share the same pages. The site's address picks one, see [The three looks](#the-three-looks).

## Contents

1. [Words for things](#words-for-things)
2. [The three looks](#the-three-looks)
3. [Sign-in page](#sign-in-page)
4. [Forgotten password](#forgotten-password)
5. [Change your password](#change-your-password)
6. [Dashboard and user form](#dashboard-and-user-form)
7. [Emails](#emails)
8. [From a change to the screen](#from-a-change-to-the-screen)

## Words for things

| You may say | It is | Start at |
| --- | --- | --- |
| login page, sign-in page | The authentication flow | `blueprints/mossyleaf-accounts.yaml` `authentication-flow` |
| the sheet, the card, the paper, the tape | The box around the form | `branding/branding.css` `.pf-c-login__main` |
| background, moss | The page background | `branding/background.svg` |
| theme, look, skin, brand, context | One of mossyleaf, Injust, personal | `blueprints/mossyleaf-accounts.yaml` `authentik_brands.brand` |
| step, stage | One screen of a flow | `blueprints/mossyleaf-accounts.yaml` |
| invitation, welcome email | The email sent by `make invite` | `templates/email/mossyleaf-invitation.html` |
| reset email, forgotten password email | The recovery email | `templates/email/mossyleaf-password-reset.html` |
| who can open which app, access | Groups and their bindings | `blueprints/mossyleaf-apps.yaml` |

## The three looks

Each is one `authentik_brands.brand` entry at the end of `blueprints/mossyleaf-accounts.yaml`: address, tab title, logo, icon, background, CSS, light or dark.

| Look | Address, and locally | Logo, tab icon, background | Colours and fonts |
| --- | --- | --- | --- |
| **mossyleaf** (default) | `accounts.mossyleaf.studio`, `localhost:9000` | `branding/logo.svg`, `branding/favicon.svg`, `branding/background.svg` | `branding/branding.css`, `branding/fonts/` |
| **Injust** (dark) | `accounts.injustmusic.com`, `injust.localhost:9000` | `branding/injust/logo.svg`, `branding/injust/favicon.svg`, `branding/injust/background.svg` | `branding/injust/branding.css`, `branding/injust/fonts/` |
| **duprat.cloud** (personal) | `accounts.duprat.cloud`, `personal.localhost:9000` | `branding/personal/logo.svg`, `branding/personal/favicon.svg`, `branding/personal/background.svg` | `branding/personal/branding.css` |

The same change in all three looks means three CSS files.

### What a CSS selector styles

Same selectors in the three `branding.css` files, except where a row says otherwise.

| On screen | Selector |
| --- | --- |
| Colours, font, corner radius of the look | `:root` at the top of the file |
| Page background | `html body` |
| Layout of the page, width of the box, its shadow | `.pf-c-login:not(#_)` |
| The box (sheet) around the form | `.pf-c-login__main:not(#_)` |
| The two strips of tape on the sheet's corners (mossyleaf only) | `.pf-c-login__main:not(#_)::before`, `.pf-c-login__main:not(#_)::after` |
| Logo | `.pf-c-login__main-header.pf-c-brand` |
| Title (**Sign in**) | `.pf-c-login__main-header .pf-c-title` |
| Field labels | `.pf-c-form__label` |
| Fields, their placeholder, hover and focus | `.pf-c-form-control:not(#_)` |
| Main button | `.pf-c-button.pf-m-primary` |
| Links | `.pf-c-button.pf-m-link` |
| Band at the bottom of the box | `.pf-c-login__main-footer-band` |
| Language menu | `ak-locale-select:not(#_)` |
| Footer links under the box | `.pf-c-login__footer:not(#_)`, `ak-brand-links:not(#_) a` |
| Phone layout (mossyleaf only) | `@media (max-width: 35rem)` |

## Sign-in page

`/if/flow/mossyleaf-authentication/`. All in `blueprints/mossyleaf-accounts.yaml`.

| On screen | Search for |
| --- | --- |
| Title **Sign in** | `authentication-flow` |
| Email or username field, password field on the same screen, passkey, link to the forgotten password | `mossyleaf-identification` |
| Number of wrong passwords allowed | `failed_attempts_before_cancel` |
| Second factor: code, passkey, recovery code. Skipped when none is set up | `mossyleaf-mfa` |
| No second factor after a passkey sign-in | `mossyleaf-mfa-skip-after-passkey` |
| How long you stay signed in (30 days) | `session_duration` |
| Order of the steps | the `flowstagebinding` entries whose `target` is `authentication-flow` |

## Forgotten password

`/if/flow/mossyleaf-recovery/`. All in `blueprints/mossyleaf-accounts.yaml`. The link of an invitation lands on the same page.

| On screen | Search for |
| --- | --- |
| Title **Choose a new password** | `recovery-flow` |
| Email field; same answer when the address is unknown | `mossyleaf-recovery-identification`, `mossyleaf-recovery-unknown-user` |
| Which of the three emails goes out | `brand-is-mossyleaf`, `brand-is-injust`, `brand-is-personal` |
| **New password**, **Repeat the password** and their placeholders | `field-password`, `field-password-repeat` |
| **Use at least 12 characters.** and the password rules | `password-policy` |

## Change your password

`/if/flow/mossyleaf-password-change/`, from the user settings. Title and steps: `password-change-flow` in `blueprints/mossyleaf-accounts.yaml`. Same fields and rules as above.

## Dashboard and user form

| On screen | File and anchor |
| --- | --- |
| An app's tile: name, description, where it leads | `blueprints/mossyleaf-apps.yaml`, the `authentik_core.application` entry |
| Who sees the tile and may sign in | `blueprints/mossyleaf-apps.yaml`, the `policybinding` under the app; group = `authentik_core.group` |
| **Time zone (IANA, e.g. Europe/Paris)** on a user (admin) | `blueprints/mossyleaf-apps.yaml` `timezone` |
| **Workspace joined on the first sign-in** on a user (admin) | `blueprints/mossyleaf-apps.yaml` `mossytrunk_workspace` |

## Emails

Each one is HTML plus a text copy, with the French and the English in the same file: change all four wordings.

| Email | mossyleaf | Injust | duprat.cloud |
| --- | --- | --- | --- |
| Invitation (`make invite`) | `templates/email/mossyleaf-invitation.html`, `templates/email/mossyleaf-invitation.txt` | `templates/email/injust-invitation.html`, `templates/email/injust-invitation.txt` | `templates/email/personal-invitation.html`, `templates/email/personal-invitation.txt` |
| Password reset | `templates/email/mossyleaf-password-reset.html`, `templates/email/mossyleaf-password-reset.txt` | `templates/email/injust-password-reset.html`, `templates/email/injust-password-reset.txt` | `templates/email/personal-password-reset.html`, `templates/email/personal-password-reset.txt` |
| Frame: logo line, card, footer, colours | `templates/email/mossyleaf-base.html` | `templates/email/injust-base.html` | `templates/email/personal-base.html` |

| Part of an email | File and anchor |
| --- | --- |
| The button and the plain link under it | `templates/email/button.html` |
| Subject, sender, how long the link lasts | `blueprints/mossyleaf-accounts.yaml`, the `emailstage` entries (`mossyleaf-recovery-email`, `injust-invitation-email`…) |
| Who gets an invitation, in which language, how long it lasts | `scripts/invite.py`; defaults at the top of `Makefile` |

## From a change to the screen

1. Locally, `compose.override.yaml` mounts `blueprints/`, `templates/` and `branding/`. A blueprint reapplies when its YAML changes; after a CSS edit run `make apply`.
2. See it on http://localhost:9000 and the two other local addresses, emails on http://localhost:8027. `make shots` takes pictures of the sign-in page.
3. `make check` runs `scripts/check.sh`, the same smoke test as CI.
4. Adding an app or a group: `blueprints/mossyleaf-apps.yaml`, then the app list at the top of `scripts/check.sh` and the contract table of `README.md`.
