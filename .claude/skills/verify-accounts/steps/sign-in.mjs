const BRANDS = [
    ['mossyleaf', 'mossyleaf'],
    ['injust', 'Injust'],
    ['personal', 'duprat.cloud'],
];

export default async ({ page, context, shot, url, signIn, acceptInvitation, signOut, userByEmail }) => {
    const email = 'signin@example.com';
    const password = 'sign-in-pass-1234';

    for (const [brand, title] of BRANDS) {
        await page.goto(url(brand, '/if/flow/mossyleaf-authentication/'));
        await page.locator('input[name="uidField"]').waitFor();
        await page.getByText('Sign in', { exact: true }).first().waitFor();
        await page.getByText('Email or Username').first().waitFor();
        await page.getByRole('button', { name: 'Log in' }).waitFor();
        await page.getByRole('link', { name: 'Forgot username or password?' }).waitFor();
        await page.locator('ak-locale-select select').waitFor({ state: 'attached' });
        await shot(`sign-in-${brand}`);
        await page.setViewportSize({ width: 390, height: 844 });
        await shot(`sign-in-${brand}-phone`);
        await page.setViewportSize({ width: 1280, height: 800 });
        if (!(await page.title()).includes(title)) throw new Error(`${brand} does not serve the ${title} brand: ${await page.title()}`);
        console.log(`proof: brand ${brand} tab title ${await page.title()}`);
    }

    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-authentication/'));
    await signIn('mossyleaf', 'nobody@example.com', 'wrong-password-123');
    await page.getByText('Failed to authenticate.').first().waitFor();
    await shot('sign-in-wrong-password');

    await page.locator('ak-locale-select select').selectOption({ label: 'français (French)' });
    if ((await page.locator('ak-locale-select select').evaluate((el) => el.value)) === 'en') throw new Error('language menu did not switch to French');
    await shot('sign-in-in-french');

    await page.goto('about:blank');
    await context.clearCookies();
    await acceptInvitation('mossyleaf', email, password);
    await page.getByText('MossyDew').first().waitFor();
    await shot('signed-in');
    await page.goto(url('mossyleaf', '/if/user/'));
    await page.getByText('MossyDew').first().waitFor();
    console.log('proof: session survives a new page load');

    await signOut();
    await shot('signed-out');
    await signIn('mossyleaf', email, password);
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    await shot('signed-in-again');
    const stored = await userByEmail(email);
    if (stored.last_login === null) throw new Error('last_login was not stored');
    console.log(`proof: ${email} last_login ${stored.last_login}`);
    console.log(`proof: ${email} signed in with the password chosen from the invitation`);
};
