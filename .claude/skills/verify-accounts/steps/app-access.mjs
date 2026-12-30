const APPS = {
    mossytrunk: ['mossyleaf', 'http://localhost:8080'],
    mossydew: ['mossyleaf', 'http://localhost:8090'],
    'mossyleaf-studio': ['mossyleaf', 'http://localhost:8094'],
    injust: ['injust', 'http://localhost:8098'],
};

export default async ({ page, context, shot, url, signIn, acceptInvitation, appRedirects, userByEmail }) => {
    const email = 'apps@example.com';
    const redirect = 'http://localhost:8090/login/check';
    const authorize = (client, to, brand = APPS[client][0]) =>
        url(brand, `/application/o/authorize/?response_type=code&client_id=${client}&redirect_uri=${encodeURIComponent(to)}&scope=openid%20email%20profile`);
    const sentToApp = async (target) => {
        const before = appRedirects.length;
        await page.goto(target).catch(() => {});
        if (appRedirects.length === before) await page.waitForEvent('requestfailed', { predicate: () => appRedirects.length > before, timeout: 30000 }).catch(() => {});
        if (appRedirects.length === before) return null;
        await page.waitForURL(/^chrome-error:/, { timeout: 5000 }).catch(() => {});
        return appRedirects.at(-1);
    };

    const exchange = (client, code, to) => page.evaluate(async ({ client, code, to }) => {
        const tokens = await (await fetch('/application/o/token/', {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: to, client_id: client, client_secret: `${client}-local-secret` }),
        })).json();
        const claims = await (await fetch('/application/o/userinfo/', { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json();
        return { idToken: tokens.id_token, claims };
    }, { client, code, to });

    await acceptInvitation('mossyleaf', email, 'apps-pass-1234');
    await page.getByText('MossyDew').first().waitFor();
    const tiles = await page.getByText(/^(MossyDew|MossyTrunk|Injust)$/).allInnerTexts();
    if (tiles.join() !== 'MossyDew') throw new Error(`tiles: ${tiles}`);
    await shot('library');

    await page.goto(authorize('mossytrunk', 'http://localhost:8080/login/check'));
    await page.getByText(/Permission denied/i).waitFor();
    await page.getByRole('link', { name: /Go home/i }).waitFor();
    await shot('denied-mossytrunk');
    const denied = appRedirects.length;

    const target = await sentToApp(authorize('mossydew', redirect));
    if (!target?.startsWith(`${redirect}?`)) throw new Error(`mossydew redirect: ${target}`);
    const code = new URL(target).searchParams.get('code');
    if (!code || appRedirects.length !== denied + 1) throw new Error('no code reached MossyDew, or MossyTrunk got one');
    await page.goto('about:blank');
    await page.goto(url('mossyleaf', '/if/user/'));
    await page.getByText('MossyDew').first().waitFor();
    await shot('allowed-mossydew');
    const { claims } = await exchange('mossydew', code, redirect);
    const stored = await userByEmail(email);
    console.log(`proof: userinfo ${JSON.stringify({ email: claims.email, email_verified: claims.email_verified, groups: claims.groups, zoneinfo: claims.zoneinfo })}, sub ${claims.sub}, stored pk ${stored.pk} uid ${stored.uid}`);
    if (claims.email !== email || claims.email_verified !== true || claims.groups.join() !== 'mossydew' || claims.zoneinfo !== 'Europe/Paris') throw new Error('userinfo claims are off');
    console.log(`proof: MossyTrunk denied, MossyDew code redirect to ${redirect}`);

    const onAccounts = async (brand) => {
        await page.goto('about:blank');
        await page.goto(url(brand, '/static/dist/custom/logo.svg'));
    };
    const signedIn = async (brand) => {
        await onAccounts(brand);
        return page.evaluate(async () => (await fetch('/api/v3/core/users/me/')).ok);
    };
    const tokensFor = async (client) => {
        const [brand, app] = APPS[client];
        const to = `${app}/login/check`;
        const sent = await sentToApp(authorize(client, to));
        if (!sent?.startsWith(`${to}?code=`)) throw new Error(`${client} redirect: ${sent}`);
        await onAccounts(brand);
        return exchange(client, new URL(sent).searchParams.get('code'), to);
    };
    const password = 'sign-out-pass-1234';
    const signInFor = async (client, who) => {
        await onAccounts(APPS[client][0]);
        await signIn(APPS[client][0], who, password);
        await page.waitForURL(/\/if\/user\//);
        return tokensFor(client);
    };
    const endSession = (client, params) => url(APPS[client][0], `/application/o/${client}/end-session/?${new URLSearchParams(params)}`);
    const registered = (client) => `${APPS[client][1]}/`;
    const leavePasswordChange = async (brand) => {
        await page.goto('about:blank');
        await page.goto(url(brand, '/if/flow/default-password-change/'));
        await page.locator('input[name="password"]').waitFor();
    };
    const signsOut = async (what, client, idToken, state) => {
        const params = { id_token_hint: idToken, post_logout_redirect_uri: registered(client), ...(state && { state }) };
        const expected = state ? `${registered(client)}?state=${encodeURIComponent(state)}` : registered(client);
        const sent = await sentToApp(endSession(client, params));
        if (sent !== expected) {
            await shot('end-session');
            throw new Error(`${what}: ${client} end-session sent the browser to ${sent}, expected ${expected}`);
        }
        if (await signedIn(APPS[client][0])) throw new Error(`${what}: ${client} still signed in`);
        console.log(`proof: ${what}: ${client} signed out, back to ${sent}`);
    };

    const who = 'signout@example.com';
    await page.goto('about:blank');
    await context.clearCookies();
    await acceptInvitation('mossyleaf', who, password);
    const trunk = await tokensFor('mossytrunk');
    const workspace = trunk.claims.mossytrunk_workspace;
    if (workspace !== 'Atelier Mousse' || !trunk.claims.groups.includes('mossytrunk')) throw new Error(`mossytrunk claims: ${JSON.stringify(trunk.claims)}`);
    console.log(`proof: mossytrunk_workspace ${workspace}`);

    await leavePasswordChange('mossyleaf');
    await signsOut('password change left unfinished, with state', 'mossytrunk', trunk.idToken, 'a b&c=d');

    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-authentication/'));
    await page.locator('input[name="uidField"]').waitFor();
    await signsOut('signed out, sign-in left unfinished', 'mossytrunk', trunk.idToken);

    for (const client of ['mossytrunk', 'mossydew', 'mossyleaf-studio']) {
        const { idToken } = await signInFor(client, who);
        await signsOut('sign-out', client, idToken);
    }

    const dew = await signInFor('mossydew', who);
    await page.evaluate(async (target) => { await fetch(target, { redirect: 'manual' }); }, endSession('mossydew', { id_token_hint: dew.idToken, post_logout_redirect_uri: registered('mossydew') }));
    if (!(await signedIn('mossyleaf'))) throw new Error('the interrupted sign-out already ended the session');
    await signsOut('previous sign-out interrupted', 'mossydew', dew.idToken);

    const bare = await signInFor('mossytrunk', who);
    await leavePasswordChange('mossyleaf');
    await page.goto(endSession('mossytrunk', { id_token_hint: bare.idToken }));
    await page.waitForURL(/mossyleaf-authentication/);
    await page.locator('input[name="uidField"]').waitFor();
    await shot('signed-out-without-address');
    if (await signedIn('mossyleaf')) throw new Error('sign-out without an address kept the session');
    console.log('proof: without post_logout_redirect_uri: signed out, sign-in page');

    const kept = await signInFor('mossytrunk', who);
    const refused = {
        'unregistered-address': { id_token_hint: kept.idToken, post_logout_redirect_uri: 'http://localhost:8080/elsewhere' },
        'missing-id-token': { post_logout_redirect_uri: registered('mossytrunk') },
    };
    for (const [name, params] of Object.entries(refused)) {
        await leavePasswordChange('mossyleaf');
        const before = appRedirects.length;
        const response = await page.goto(endSession('mossytrunk', params));
        await page.getByText('The request is otherwise malformed').first().waitFor();
        await shot(`invalid-request-${name}`);
        if (response.status() !== 400 || appRedirects.length !== before) throw new Error(`${name}: status ${response.status()} or redirected`);
        if (!(await signedIn('mossyleaf'))) throw new Error(`${name}: the session ended`);
        console.log(`proof: ${name}: invalid request page, no redirect, still signed in`);
    }

    const injustUser = 'signout-injust@example.com';
    await page.goto('about:blank');
    await context.clearCookies();
    await acceptInvitation('injust', injustUser, password);
    const denials = appRedirects.length;
    await page.goto(authorize('mossytrunk', 'http://localhost:8080/login/check', 'injust'));
    await page.getByText(/Permission denied/i).waitFor();
    await shot('denied-injust-user-on-mossytrunk');
    if (appRedirects.length !== denials) throw new Error('MossyTrunk got a redirect for an Injust user');
    console.log('proof: Injust user denied on MossyTrunk');
    const { idToken } = await tokensFor('injust');
    await signsOut('sign-out', 'injust', idToken);
};
