export default async ({ page, context, shot, url, signIn, acceptInvitation, signOut, userByEmail }) => {
    const email = 'dash@example.com';
    const password = 'dash-pass-1234';
    const changed = 'dash-changed-5678';
    const search = page.getByPlaceholder(/Search for an application|Rechercher une application/);

    await acceptInvitation('mossyleaf', email, password);
    await page.getByText('MossyDew').first().waitFor();
    const before = await userByEmail(email);
    await page.getByText('MossyTrunk').first().waitFor();
    if ((await page.getByText('Injust').count()) > 0) throw new Error('the user sees an app outside their groups');
    const launch = await page.getByRole('link', { name: /MossyTrunk/ }).first().getAttribute('href');
    if (!launch.startsWith('https://mossytrunk.mossyleaf.studio')) throw new Error(`MossyTrunk tile leads to ${launch}`);
    await shot('dashboard');
    console.log(`proof: tiles MossyDew and MossyTrunk, MossyTrunk leads to ${launch}`);

    await search.fill('Trunk');
    await page.getByText('MossyDew').first().waitFor({ state: 'hidden' });
    await shot('dashboard-search');
    await search.fill('');

    await page.goto(url('mossyleaf', '/if/user/#/settings'));
    const tabs = { details: /Détails de l'utilisateur|User details/, sessions: /^Sessions$/, consent: /^(Approbation|Consent)$/, credentials: /^(Identifiants|Credentials)$/, services: /^(Services connectés|Connected services)$/ };
    for (const [name, label] of Object.entries(tabs)) {
        await page.getByText(label).first().click();
        await page.waitForLoadState('networkidle');
        await shot(`settings-${name}`);
    }

    await page.getByText(tabs.details).first().click();
    await page.getByRole('link', { name: /Changer le mot de passe|Change password/ }).click();
    await page.locator('input[name="password"]').fill(changed);
    await page.locator('input[name="password_repeat"]').fill(changed);
    await shot('change-password');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);

    await signOut();
    await signIn('mossyleaf', email, password);
    await page.getByText('Failed to authenticate.').first().waitFor();
    await shot('old-password-refused');
    await signIn('mossyleaf', email, changed);
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    await shot('signed-in-with-changed-password');
    const after = await userByEmail(email);
    if (after.password_change_date <= before.password_change_date) throw new Error('the changed password was not stored');
    console.log(`proof: password_change_date ${before.password_change_date} -> ${after.password_change_date}`);
    console.log(`proof: ${email} refused with the old password, accepted with the changed one`);

    const others = [
        ['injust', 'dash-injust@example.com', 'Injust', /^Injust$/],
        ['personal', 'dash-none@example.com', '', /No Application available|Aucune application/i],
    ];
    for (const [brand, other, expected, ready] of others) {
        await page.goto('about:blank');
        await context.clearCookies();
        await acceptInvitation(brand, other, password);
        await page.getByText(ready).first().waitFor();
        const tiles = [...new Set(await page.getByText(/^(MossyDew|MossyTrunk|Injust)$/).allInnerTexts())].join();
        if (tiles !== expected) throw new Error(`${other} sees tiles: ${tiles}`);
        await shot(`dashboard-${brand}`);
        console.log(`proof: ${other} tiles: ${tiles || 'none'}`);
    }
};
