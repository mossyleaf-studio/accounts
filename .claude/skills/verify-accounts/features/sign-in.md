# Sign in and out

The sign-in flow `mossyleaf-authentication` is the one page every user sees. Its look depends on the address.

## Sub-features

- `page`: title "Sign in", fields "Email or Username" and "Password" on one screen, button "Log in", link "Forgot username or password?", footer "Powered by authentik".
- `brand-mossyleaf`: herbarium sheet on moss, logo "mossyleaf", tab title "Sign in - mossyleaf".
- `brand-injust`: dark, red, Anton titles, logo "INJUST", tab title "Sign in - Injust".
- `brand-personal`: light card in slate blue, logo "duprat.cloud", tab title "Sign in - duprat.cloud".
- `phone`: the page at 390 px wide, each brand.
- `language`: menu top left ("English"), changes the interface language.
- `wrong-password`: red banner "Failed to authenticate." and the fields stay; an unknown user gets the same banner.
- `lockout`: five wrong passwords cancel the attempt.
- `second-factor`: asked after the password only when the user has a device (code, passkey, recovery code); skipped otherwise and after a passkey sign-in.
- `passkey`: browser autofill offers a passkey on the Email field (webauthn).
- `session`: stays signed in 30 days.
- `sign-out`: "Sign out current user" in the avatar menu, or the invalidation flow; ends on the sign-in page.
- `redirect-back`: opening an app's authorize URL while signed out shows this page and continues there after sign-in (`?next=`).

## How to get to it (user POV)

- `http://localhost:21050/if/flow/mossyleaf-authentication/` and the same path on `injust.localhost` and `personal.localhost`; any app's "Sign in" sends the browser here.
- After signing out, from the avatar menu or `/flows/-/default/invalidation/`.
- The brand is chosen by the address only; signing in on one brand does not sign in on another.
- The language menu changes to the user's saved language once they have signed in on that browser (`invite` saves French): the button then reads "Se connecter".

## Driving it with verify

Preconditions:

- Stack healthy (`verify doctor` ok), `verify seed` run on this fresh stack, so `signin@example.com` has an unused invitation. The journey runs once per stack.
- Run it in a fresh browser (each `verify run` is one).

- **Open the page on each brand.** `await page.goto(url(brand, '/if/flow/mossyleaf-authentication/'))` for `mossyleaf`, `injust` and `personal`. The fields `input[name="uidField"]`, the button "Log in", the link "Forgot username or password?" and `ak-locale-select select` are there; the tab title is "Sign in - mossyleaf", "Sign in - Injust" or "Sign in - duprat.cloud".
- **Phone layout.** `await page.setViewportSize({ width: 390, height: 844 })` then `shot`. The card fits the 390 px width on each brand.
- **Wrong password.** `await signIn('mossyleaf', 'nobody@example.com', 'wrong-password-123')`. `await page.getByText('Failed to authenticate.').first().waitFor()`: the red banner shows and the fields stay.
- **Language.** `await page.locator('ak-locale-select select').selectOption({ label: 'français (French)' })`. The labels and the button switch to French.
- **Sign in for real.** `await acceptInvitation('mossyleaf', 'signin@example.com', 'sign-in-pass-1234')` (the invitation link, Continue, the password twice, Continue). The browser lands on `/if/user/` with the MossyDew tile.
- **Session.** `await page.goto(url('mossyleaf', '/if/user/'))` and the MossyDew tile shows again without a new sign-in.
- **Sign out and in.** `await signOut()` ends on the sign-in URL; `await signIn('mossyleaf', 'signin@example.com', 'sign-in-pass-1234')` returns to `/if/user/`.
- **Proof.** `verify run .claude/skills/verify-accounts/steps/sign-in.mjs` saves shots `sign-in-mossyleaf`, `sign-in-mossyleaf-phone`, `sign-in-injust`, `sign-in-injust-phone`, `sign-in-personal`, `sign-in-personal-phone`, `sign-in-wrong-password`, `sign-in-in-french`, `signed-in`, `signed-out`, `signed-in-again`. The state read: `userByEmail('signin@example.com').last_login` (admin API `GET /api/v3/core/users/?email=signin@example.com`) is not null, printed as `proof: signin@example.com last_login <timestamp>`; the three `proof: brand` lines name the tab titles above; `browser log: clean`.

## Gotchas

- The title "Sign in" stays English whatever the language; labels and button follow it.
- Clearing cookies while the page loads makes Authentik answer HTTP 500 (CSRF cookie not set). Sign out through the flow instead (`signOut` goes to `about:blank` first).
- Starting a recovery for an unknown address and then opening an invitation link in the same browser ends on "La requête a été refusée / Unknown error": the journey clears the cookies on `about:blank` between the wrong password and the invitation.
- A user's saved language shows on the sign-in page after their first sign-in on that browser (`invite` saves French): use `signIn`, not the button label.
- Not driven: lockout after five wrong passwords, second factor and passkey (need an enrolled device), session length (30 days), redirect-back with `?next=` (the authorize URLs of `app-access.md` go through it only when signed out, not driven).
