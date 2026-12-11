# Which apps a user's groups open

Five apps sign in through this server with OpenID Connect (authorization code, PKCE optional, no consent screen). A user may sign in to an app only when they are in its group.

## Sub-features

- `groups`: mossydew -> MossyDew, mossytrunk -> MossyTrunk, mossyleaf-studio -> mossyleaf.studio admin, muhmeal -> muhmeal (duprat.cloud brand), injust -> Injust (Injust brand).
- `allowed`: an authorized request for an app the user is in goes straight back to the app's login-check URL with `code=` and `state=`; no consent page.
- `denied`: a user outside the group gets "Permission denied", "Request has been denied.", "Go home", and the app never receives a code.
- `redirect-uris`: only the registered ones work (production host and the local one): MossyDew `http://localhost:8090/login/check`, MossyTrunk `http://localhost:8080/login/check`, muhmeal and Injust from `MUHMEAL_URL` (8095) and `INJUST_URL` (8098); logout returns to `/` on the same hosts.
- `token`: the code is exchanged at `/application/o/token/` with the client id and secret (`<app>-local-secret`).
- `userinfo`: claims `sub`, `email`, `name`, `preferred_username`, `groups`, `zoneinfo` (from the user's time zone) and, for MossyTrunk, `mossytrunk_workspace`.
- `end-session`: `/application/o/<app>/end-session/?id_token_hint=..&post_logout_redirect_uri=..` signs the user out and sends the browser back to the app.
- `discovery`: `/application/o/<app>/.well-known/openid-configuration` for each app, with the issuer for the brand's address.
- `brand-per-app`: Injust and muhmeal sign in on their own brand's address (`injust.localhost`, `personal.localhost`); the others on the default one.

## How to get to it (user POV)

- From an app's "Sign in" button; the browser goes to `/application/o/authorize/?response_type=code&client_id=<app>&redirect_uri=..&scope=openid email profile`, signs in if needed, and returns to the app.
- From the dashboard tile (production address; not clickable in this harness).
- Logout from the app's "Sign out", which calls the end-session URL.

## Driving it with verify

- `steps/app-access.mjs` (ada must have accepted her invitation): ada sees only MossyDew, is denied MossyTrunk, and is sent back to `localhost:8090/login/check?code=` for MossyDew (`appRedirects`).
- Tour: grace -> MossyTrunk code, exchanged for tokens and userinfo from inside the page (so the issuer matches the brand address), claims asserted (groups mossydew and mossytrunk, zoneinfo Europe/Paris, workspace Atelier Mousse), then end-session returns to `http://localhost:8080/`; inge denied on MossyTrunk and sent to `localhost:8098/login/check`; pam sent to `localhost:8095/login/check`.
- `verify check` (the repo's smoke test) fetches the discovery document of the five apps.

## Gotchas

- Fetch tokens from the browser page, not from Node: a different host changes the token issuer and end-session then shows a blank page.
- The browser never reaches the apps; the failed navigation to the blocked port is the proof the redirect happened, and its URL is in `appRedirects`.
- `email_verified` is always false; the user key is `sub`, not the email.
- Not driven: `mossyleaf-studio` (admin tile and client), refresh tokens (`offline_access`), a wrong client secret, a redirect URI that is not registered.
