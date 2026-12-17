---
name: verify-accounts
description: Drive the real mossyleaf accounts single sign-on (Authentik configured by blueprints) in a headless browser against an isolated local Docker stack, with Mailpit for emails. Use when a task changes a blueprint, brand CSS, email template or invite script and needs proof on screen: sign-in on the three brands, invitation and first password, forgotten password, which apps a user's groups open.
---

# Verify accounts

The repo is Authentik plus blueprints (flows, brands, apps, groups), email templates and branding CSS. There is no Vue code. You verify by running the stack, inviting users the way the operator does, and driving the sign-in pages, the user dashboard and the admin interface with Playwright. Emails are read in Mailpit.

Everything goes through one script, `.claude/skills/verify-accounts/verify` (run it from anywhere in the repo). It pins the Docker project `verify-accounts`, the ports 21050 (Authentik) and 21051 (Mailpit), the image tag `mossyleaf-accounts:verify` (Louis's stack uses `:dev`), and refuses to run if the compose config would publish another port or if a `.env` is present. Never call `docker compose` or `make` on this stack yourself. Authentik's `/data` is the worktree's own `data/` folder (gitignored).

## Launch

```
.claude/skills/verify-accounts/verify up
```

Builds the image, starts server, worker, PostgreSQL and Mailpit, installs Playwright 1.63.0 into `.claude/verify-tools/` (gitignored), waits for the blueprints, then runs the repo's own smoke test (`make check`: blueprints applied, five OpenID configurations, sign-in page, assets, the three brands, recovery by email). Ready is `ready: http://localhost:21050`. Admin: `akadmin` / `admin-password`. A cold start takes 2 to 8 minutes: the worker keeps applying Authentik's own blueprints after the repo's two are done, and emails queue behind that work, so `up` also waits until the task queue is empty before it says ready.

The three brands answer by host: `localhost:21050` (mossyleaf), `injust.localhost:21050` (Injust), `personal.localhost:21050` (duprat.cloud). The browser maps every `*.localhost` to the host, so use these exact addresses. Blueprint edits reapply by themselves; after a CSS edit run `verify apply` (the repo's `make apply`).

## Doctor

```
.claude/skills/verify-accounts/verify doctor
```

Read-only: four containers up, Authentik ready, the default host serves the mossyleaf brand and `injust.localhost` the Injust one, Mailpit answers, Playwright tooling installed. Run it first and whenever a page answers oddly. `verify check` runs the repo's smoke test again.

## Drive

```
.claude/skills/verify-accounts/verify invite EMAIL=ada@example.com NAME="Ada Lovelace" GROUPS="mossydew" [CONTEXT=injust|personal] [WORKSPACE="Atelier Mousse"]
.claude/skills/verify-accounts/verify mail
.claude/skills/verify-accounts/verify seed
.claude/skills/verify-accounts/verify run <steps.mjs>
```

`invite` is the repo's `make invite` (the way an operator creates a user and sends the invitation); `mail` lists the Mailpit inbox, newest first; `seed` invites the users the feature journeys use (once per fresh stack). `run` starts a Playwright container with headless Chromium (English) and imports your file, whose default export receives `{ page, context, shot, url, mails, mailLink, mailView, signIn, acceptInvitation, signOut, adminApi, userByEmail, appRedirects }`:

```js
export default async ({ page, shot, url, mailLink, signIn }) => {
    const { link } = await mailLink('ada@example.com', 'Votre compte');
    await page.goto(link);
    await page.getByRole('button', { name: 'Continue' }).click();
    await shot('invitation-opened');
};
```

- `url(brand, path)`: brand is `mossyleaf`, `injust` or `personal`.
- `signIn(brand, email, password)`: fills the sign-in page and presses Enter (the button label follows the user's language).
- `mailLink(to, subjectPart)`: waits for the newest email to that address and returns `{ link, textLink, message }`: the HTML button's link, the plain-text link and the message.
- `acceptInvitation(brand, email, password)`: opens the invitation, Continue, the password twice, Continue, waits for `/if/user/`. `signOut(brand)`: the invalidation flow, waits for the sign-in URL.
- `adminApi(path)`: GET on `/api/v3<path>` as `akadmin` (a second browser context). `userByEmail(email)`: that user's row (`last_login`, `password_change_date`, `groups_obj`, `attributes`, `uid`). `mailView(id)`: the Mailpit page that renders it. `mails(to)`: all messages.
- `shot(name)`: viewport screenshot, path printed.
- `appRedirects`: the browser never reaches an app. Ports 8080, 8090, 8095 and 8098 (the apps' local redirect URIs) resolve to nothing, and the URL the redirect tried to open (with its `code=`) is appended here. Never click an app tile: they lead to production hosts.
- Users created by `invite` have no password. Open their invitation link, press Continue, type a password of at least 12 characters twice (fields `password`, `password_repeat`), Continue.
- Sign out with `page.goto(url(brand, '/flows/-/default/invalidation/'))` then wait for the sign-in URL. Navigate to `about:blank` first after a blocked app redirect. Never clear cookies while a page is still loading: Authentik answers 500 (CSRF).
- Authentik's pages use shadow DOM: `innerText` of `body` is empty; use roles, text and the `shot` screenshots.

Features, their entry contract and their journeys (`steps/<feature>.mjs`): [features/README.md](features/README.md). `verify seed` then one `verify run` per journey proves a feature; `verify tour` creates the tour users and runs the whole tour in about 3 minutes.

## Evidence

Screenshots and `log.txt` (HTTP 5xx, page errors, OK or the failure) go to `.claude/verify-evidence/<timestamp>/` (gitignored, kept by `down`). A proof is the screen before and after plus the stored side effect: the email in Mailpit (`verify mail`, `mailView`), the user in the admin Users list, the claims from the userinfo endpoint. Look at the screenshots yourself.

## Cleanup

```
.claude/skills/verify-accounts/verify down
```

`docker compose down -v` for the `verify-accounts` project only. It keeps `data/`, `.claude/verify-tools/`, the image `mossyleaf-accounts:verify` and the evidence.

## Gotchas

- Fresh databases have only `akadmin`. Users, passwords and emails are created by your run.
- A user's language (set to French by `invite`) shows on the sign-in page after the first sign-in on that browser: button "Se connecter". Use `signIn`, not the button label.
- The tile launch URLs, the invitation texts and the OpenID redirect URIs reference production hosts or `localhost:8080/8090/8095/8098`. The stack never contacts them.
- The browser logs show Authentik's HTTP 5xx only; 4xx and console noise are expected.
