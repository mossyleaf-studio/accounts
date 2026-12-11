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

- `signIn(brand, email, password)` in a steps file; `page.locator('input[name="uidField"]')` and `input[name="password"]` are the fields, Enter submits.
- Tour: the three brands desktop and phone (title and labels asserted, tab title per brand), wrong password banner, language menu (`ak-locale-select select`, label "français (French)"), sign-out and sign-in again.
- Not driven: lockout after five wrong passwords, second factor and passkey (need a device), session length.

## Gotchas

- The title "Sign in" stays English whatever the language; labels and button follow it.
- Clearing cookies while the page loads makes Authentik answer HTTP 500 (CSRF cookie not set). Sign out through the flow instead.
- Starting a recovery for an unknown address and then opening an invitation link in the same browser ends on "La requête a été refusée / Unknown error": use a fresh browser state between them.
