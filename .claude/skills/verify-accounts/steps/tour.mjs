const PASSWORD = 'tour-password-1234';
const BRANDS = [
    ['mossyleaf', 'grace@example.com', 'mossyleaf'],
    ['injust', 'inge@example.com', 'Injust'],
    ['personal', 'pam@example.com', 'duprat.cloud'],
];

export default async ({ page, context, shot, url, mails, mailLink, mailView, signIn, appRedirects }) => {
    const visible = (text, options) => page.getByText(text, options).first().waitFor({ timeout: 15000 });
    const sentToApp = async (target) => {
        const before = appRedirects.length;
        await page.goto(target, { timeout: 60000 }).catch(() => {});
        for (let i = 0; i < 160 && appRedirects.length === before; i++) await page.waitForTimeout(500);
        await page.waitForLoadState().catch(() => {});
        await page.waitForTimeout(1000);
        return appRedirects.length > before ? appRedirects.at(-1) : null;
    };
    const signOut = async (brand = 'mossyleaf') => {
        await page.goto('about:blank');
        await page.goto(url(brand, '/flows/-/default/invalidation/'));
        await page.waitForURL(/mossyleaf-authentication/);
    };

    for (const [brand, , title] of BRANDS) {
        await page.goto(url(brand, '/if/flow/mossyleaf-authentication/'));
        await page.locator('input[name="uidField"]').waitFor();
        await visible('Sign in', { exact: true });
        await visible('Email or Username');
        await page.getByRole('button', { name: 'Log in' }).waitFor();
        await page.getByRole('link', { name: 'Forgot username or password?' }).waitFor();
        await page.locator('ak-locale-select select').waitFor({ state: 'attached' });
        await shot(`sign-in-${brand}`);
        await page.setViewportSize({ width: 390, height: 844 });
        await shot(`sign-in-${brand}-phone`);
        await page.setViewportSize({ width: 1280, height: 800 });
        console.log(`brand ${brand}: tab title ${await page.title()} (expect ${title})`);
        if (!(await page.title()).includes(title)) throw new Error(`${brand} does not serve the ${title} brand`);
    }

    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-authentication/'));
    await signIn('mossyleaf', 'nobody@example.com', 'wrong-password-123');
    await visible("Failed to authenticate.");
    await shot('sign-in-wrong-password');

    await page.locator('ak-locale-select select').selectOption({ label: 'français (French)' });
    if ((await page.locator('ak-locale-select select').evaluate((el) => el.value)) === 'en') throw new Error('language menu did not switch to French');
    await shot('sign-in-in-french');

    for (const [brand, email] of BRANDS) {
        await page.goto(url(brand, '/if/flow/mossyleaf-recovery/'));
        await page.locator('input[name="uidField"]').fill(brand === 'mossyleaf' ? 'unknown@example.com' : email);
        await shot(`recovery-${brand}`);
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.locator('input[name="uidField"]').waitFor({ state: 'detached' });
        await shot(`recovery-email-step-${brand}`);
    }
    for (const [, email, title] of BRANDS.slice(1)) {
        const { message } = await mailLink(email, 'Nouveau mot de passe');
        if (!message.Subject.includes(title)) throw new Error(`reset email for ${email} is not branded ${title}`);
    }

    await page.goto('about:blank');
    await context.clearCookies();
    for (const [brand, email, title] of BRANDS) {
        const { link, message } = await mailLink(email, 'Votre compte');
        if (!message.Subject.includes(title)) throw new Error(`invitation for ${email} is not branded ${title}`);
        await page.goto(mailView(message.ID));
        await shot(`invitation-email-${brand}`);
        await page.goto(link);
        await shot(`invitation-confirm-${brand}`);
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.locator('input[name="password"]').fill(PASSWORD);
        await page.locator('input[name="password_repeat"]').fill(PASSWORD);
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.waitForURL(/\/if\/user\//);
        await page.waitForTimeout(2000);
        await shot(`dashboard-${brand}`);
        await signOut(brand);
    }

    const NEW_PASSWORD = 'tour-changed-5678';
    await signIn('mossyleaf', 'grace@example.com', PASSWORD);
    await page.waitForURL(/\/if\/user\//);
    await visible('MossyDew');
    await visible('MossyTrunk');
    if ((await page.getByText('muhmeal').count()) + (await page.getByText('Injust').count()) > 0) throw new Error('grace sees an app outside her groups');
    const launch = await page.getByRole('link', { name: /MossyTrunk/ }).first().getAttribute('href');
    console.log(`MossyTrunk tile leads to ${launch}`);
    if (!launch.startsWith('https://mossytrunk.mossyleaf.studio')) throw new Error('MossyTrunk tile does not lead to the production app');
    await page.getByPlaceholder(/Search for an application|Rechercher une application/).fill('Trunk');
    await shot('dashboard-search');
    await page.getByPlaceholder(/Search for an application|Rechercher une application/).fill('');
    await page.getByRole('button', { name: /Application|application/ }).first().click().catch(() => {});
    await shot('dashboard-tile-menu');

    await page.goto(url('mossyleaf', '/if/user/#/settings'));
    const tabs = { details: /Détails de l'utilisateur|User details/, sessions: /^Sessions$/, consent: /^(Approbation|Consent)$/, credentials: /^(Identifiants|Credentials)$/, services: /^(Services connectés|Connected services)$/ };
    for (const [name, label] of Object.entries(tabs)) {
        await page.getByText(label).first().click();
        await page.waitForTimeout(1200);
        await shot(`settings-${name}`);
    }
    await page.getByText(tabs.details).first().click();
    await page.getByRole('link', { name: /Changer le mot de passe|Change password/ }).click();
    await page.locator('input[name="password"]').fill(NEW_PASSWORD);
    await page.locator('input[name="password_repeat"]').fill(NEW_PASSWORD);
    await shot('change-password');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);

    const redirect = 'http://localhost:8080/login/check';
    const authorize = (brand, client, to) => url(brand, `/application/o/authorize/?response_type=code&client_id=${client}&redirect_uri=${encodeURIComponent(to)}&scope=openid%20email%20profile`);
    const code = new URL(await sentToApp(authorize('mossyleaf', 'mossytrunk', redirect))).searchParams.get('code');
    await page.goto('about:blank');
    await page.goto(url('mossyleaf', '/if/user/'));
    const { tokens, claims } = await page.evaluate(async ({ code, redirect }) => {
        const tokens = await (await fetch('/application/o/token/', {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: 'mossytrunk', client_secret: 'mossytrunk-local-secret' }),
        })).json();
        const claims = await (await fetch('/application/o/userinfo/', { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json();
        return { tokens, claims };
    }, { code, redirect });
    console.log(`userinfo: ${JSON.stringify({ email: claims.email, groups: claims.groups, zoneinfo: claims.zoneinfo, workspace: claims.mossytrunk_workspace })}`);
    if (!claims.groups.includes('mossytrunk') || claims.zoneinfo !== 'Europe/Paris' || claims.mossytrunk_workspace !== 'Atelier Mousse') throw new Error('userinfo claims are off');
    const afterLogout = await sentToApp(url('mossyleaf', `/application/o/mossytrunk/end-session/?id_token_hint=${tokens.id_token}&post_logout_redirect_uri=${encodeURIComponent('http://localhost:8080/')}`));
    console.log(`end-session sent the browser to ${afterLogout}, page ${page.url()}`);
    await shot('end-session');
    if (afterLogout !== 'http://localhost:8080/') throw new Error('end-session did not return to the app');

    await signIn('mossyleaf', 'grace@example.com', NEW_PASSWORD);
    await page.waitForURL(/\/if\/user\//);
    await signOut();
    await shot('signed-out');

    await signIn('injust', 'inge@example.com', PASSWORD);
    await page.waitForURL(/\/if\/user\//);
    await visible('Injust');
    await shot('dashboard-injust-user');
    await page.goto(authorize('injust', 'mossytrunk', redirect));
    await visible('Permission denied');
    await shot('denied-injust-user-on-mossytrunk');
    if (!(await sentToApp(authorize('injust', 'injust', 'http://localhost:8098/login/check')))?.startsWith('http://localhost:8098/login/check?code=')) throw new Error('injust user was not sent back to Injust');
    await signOut('injust');

    await signIn('personal', 'pam@example.com', PASSWORD);
    await page.waitForURL(/\/if\/user\//);
    await visible('muhmeal');
    await shot('dashboard-personal-user');
    if (!(await sentToApp(authorize('personal', 'muhmeal', 'http://localhost:8095/login/check')))?.startsWith('http://localhost:8095/login/check?code=')) throw new Error('personal user was not sent back to muhmeal');
    await signOut('personal');

    await signIn('mossyleaf', 'akadmin', 'admin-password');
    await page.waitForURL(/\/if\/user\//);
    await page.getByRole('link', { name: /Admin interface|Interface d'administration/ }).waitFor();
    await shot('dashboard-admin');
    const admin = { 'identity/users': 'grace@example.com', 'identity/groups': 'mossytrunk', 'core/applications': 'muhmeal', 'core/brands': 'injust.localhost', 'flow/flows': 'mossyleaf-authentication' };
    for (const [section, text] of Object.entries(admin)) {
        await page.goto(url('mossyleaf', `/if/admin/#/${section}`));
        await visible(text);
        await shot(`admin-${section.replace('/', '-')}`);
    }
    await page.goto(url('mossyleaf', '/if/admin/#/identity/users'));
    await page.getByRole('row', { name: /grace@example.com/ }).getByRole('button', { name: /Edit|Modifier/ }).first().click();
    await visible(/Time zone/);
    await visible(/Workspace joined on the first sign-in/);
    await shot('admin-user-form');
};
