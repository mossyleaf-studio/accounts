export default async ({ page, shot, url, acceptInvitation, appRedirects, userByEmail }) => {
    const email = 'apps@example.com';
    const redirect = 'http://localhost:8090/login/check';
    const authorize = (client, to) =>
        url('mossyleaf', `/application/o/authorize/?response_type=code&client_id=${client}&redirect_uri=${encodeURIComponent(to)}&scope=openid%20email%20profile`);
    const sentToApp = async (target) => {
        const before = appRedirects.length;
        await page.goto(target).catch(() => {});
        await page.waitForEvent('requestfailed', { predicate: () => appRedirects.length > before, timeout: 30000 }).catch(() => {});
        return appRedirects.length > before ? appRedirects.at(-1) : null;
    };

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
    const claims = await page.evaluate(async ({ code, redirect }) => {
        const tokens = await (await fetch('/application/o/token/', {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: 'mossydew', client_secret: 'mossydew-local-secret' }),
        })).json();
        return (await fetch('/application/o/userinfo/', { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json();
    }, { code, redirect });
    const stored = await userByEmail(email);
    console.log(`proof: userinfo ${JSON.stringify({ email: claims.email, email_verified: claims.email_verified, groups: claims.groups, zoneinfo: claims.zoneinfo })}, sub ${claims.sub}, stored pk ${stored.pk} uid ${stored.uid}`);
    if (claims.email !== email || claims.email_verified !== true || claims.groups.join() !== 'mossydew' || claims.zoneinfo !== 'Europe/Paris') throw new Error('userinfo claims are off');
    console.log(`proof: MossyTrunk denied, MossyDew code redirect to ${redirect}`);
};
