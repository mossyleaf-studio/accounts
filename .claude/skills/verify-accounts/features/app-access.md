# Which apps a user's groups open

Five apps sign in through this server with OpenID Connect (authorization code, PKCE optional, no consent screen). A user may sign in to an app only when they are in its group.

## Sub-features

- `groups`: mossydew -> MossyDew, mossytrunk -> MossyTrunk, mossyleaf-studio -> mossyleaf.studio admin, injust -> Injust (Injust brand), authentik Admins -> GlitchTip. The duprat.cloud brand has no app.
- `allowed`: an authorized request for an app the user is in goes straight back to the app's login-check URL with `code=` and `state=`; no consent page.
- `denied`: a user outside the group gets "Permission denied", "Request has been denied.", "Go home", and the app never receives a code.
- `redirect-uris`: only the registered ones work (production host and the local one): MossyDew `http://localhost:8090/login/check`, MossyTrunk `http://localhost:8080/login/check`, Injust from `INJUST_URL` (8098); logout returns to `/` on the same hosts.
- `token`: the code is exchanged at `/application/o/token/` with the client id and secret (`<app>-local-secret`).
- `userinfo`: claims `sub`, `email`, `email_verified` (true only once the current address received a followed `make invite` or "Forgot password" link), `name`, `preferred_username`, `groups`, `zoneinfo` (from the user's time zone) and, for MossyTrunk, `mossytrunk_workspace`.
- `end-session`: `/application/o/<app>/end-session/?id_token_hint=..&post_logout_redirect_uri=..` signs the user out and sends the browser back to the app.
- `discovery`: `/application/o/<app>/.well-known/openid-configuration` for each app, with the issuer for the brand's address.
- `brand-per-app`: Injust signs in on its own brand's address (`injust.localhost`); the others on the default one.

## How to get to it (user POV)

- From an app's "Sign in" button; the browser goes to `/application/o/authorize/?response_type=code&client_id=<app>&redirect_uri=..&scope=openid email profile`, signs in if needed, and returns to the app.
- From the dashboard tile (production address; not clickable in this harness).
- Logout from the app's "Sign out", which calls the end-session URL.

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack: it invited `apps@example.com` (group mossydew only). The journey accepts the invitation (password `apps-pass-1234`), so it runs once per stack.

- **Only the group's tile.** `await acceptInvitation('mossyleaf', 'apps@example.com', 'apps-pass-1234')`. The dashboard shows MossyDew and no other app tile.
- **Denied.** `await page.goto(url('mossyleaf', '/application/o/authorize/?response_type=code&client_id=mossytrunk&redirect_uri=' + encodeURIComponent('http://localhost:8080/login/check') + '&scope=openid%20email%20profile'))`. "Permission denied" and the link "Go home" show, and `appRedirects` gets no entry.
- **Allowed.** The same URL with `client_id=mossydew` and `redirect_uri=http://localhost:8090/login/check`. The browser tries `http://localhost:8090/login/check?code=..&state=..`, blocked by the harness: that failed request is the entry in `appRedirects`.
- **Token and userinfo.** From a page on `/if/user/`, `fetch('/application/o/token/', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri, client_id: 'mossydew', client_secret: 'mossydew-local-secret' }) })`, then `fetch('/application/o/userinfo/', { headers: { Authorization: 'Bearer ..' } })`.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/app-access.mjs` saves shots `library`, `denied-mossytrunk`, `allowed-mossydew` and prints `proof: userinfo {"email":"apps@example.com","email_verified":true,"groups":["mossydew"],"zoneinfo":"Europe/Paris"}, sub <sub>, stored pk <pk> uid <uid>` (the claims from the userinfo endpoint; `sub` equals the `uid` the admin API gives for that user, read with `userByEmail`) and `proof: MossyTrunk denied, MossyDew code redirect to http://localhost:8090/login/check`. `verify tour` adds the MossyTrunk claim `mossytrunk_workspace` "Atelier Mousse", the end-session return to `http://localhost:8080/`, the Injust redirect, and the empty dashboard of a user in no group.

## Gotchas

- Fetch tokens from the browser page, not from Node: a different host changes the token issuer and end-session then shows a blank page.
- The browser never reaches the apps; the failed navigation to the blocked port is the proof the redirect happened, and its URL is in `appRedirects`.
- Navigate to `about:blank` before the next page after a blocked app redirect.
- `email_verified` is true when the user attribute `email_verified_address` equals the email (letter case ignored), set by following a `make invite` or "Forgot password" link; a link emailed or copied from the admin interface, or a password set there, leaves it as it was. The user key is `sub`, not the email.
- Only the tour covers `mossytrunk_workspace`, end-session and the Injust brand. Not driven at all: `mossyleaf-studio` (admin tile and client), refresh tokens (`offline_access`), a wrong client secret, a redirect URI that is not registered.
