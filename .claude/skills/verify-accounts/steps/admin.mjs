export default async ({ page, shot, url, signIn, userByEmail }) => {
    const target = 'adm@example.com';
    const visible = (text) => page.getByText(text).first().waitFor({ timeout: 15000 });

    await signIn('mossyleaf', 'akadmin', 'admin-password');
    await page.waitForURL(/\/if\/user\//);
    await page.getByRole('link', { name: /Admin interface|Interface d'administration/ }).waitFor();
    await shot('dashboard-admin');

    const sections = { 'identity/users': target, 'identity/groups': 'mossytrunk', 'core/applications': 'MossyTrunk', 'core/brands': 'injust.localhost', 'flow/flows': 'mossyleaf-authentication' };
    for (const [section, text] of Object.entries(sections)) {
        await page.goto(url('mossyleaf', `/if/admin/#/${section}`));
        await visible(text);
        await shot(`admin-${section.replace('/', '-')}`);
    }

    const openForm = async () => {
        await page.goto(url('mossyleaf', '/if/admin/#/identity/users'));
        await page.getByRole('row', { name: new RegExp(target) }).getByRole('button', { name: /Edit|Modifier/ }).first().click();
        await visible(/Time zone/);
        await visible(/Workspace joined on the first sign-in/);
    };
    await openForm();
    const zone = page.getByRole('textbox', { name: /Time zone/ });
    const before = await zone.inputValue();
    const next = before === 'Europe/Lisbon' ? 'Europe/Paris' : 'Europe/Lisbon';
    console.log(`proof: time zone before ${before}`);
    await zone.fill(next);
    await zone.scrollIntoViewIfNeeded();
    await shot('admin-user-form-edited');
    await page.getByRole('button', { name: /Save Changes|Enregistrer/ }).click();
    await page.waitForLoadState('networkidle');
    await openForm();
    const reopened = page.getByRole('textbox', { name: /Time zone/ });
    const stored = await reopened.inputValue();
    await reopened.scrollIntoViewIfNeeded();
    await shot('admin-user-form-reopened');
    if (stored !== next) throw new Error(`time zone not stored: ${stored}`);
    const api = (await userByEmail(target)).attributes.timezone;
    if (api !== next) throw new Error(`admin API timezone: ${api}`);
    console.log(`proof: time zone after reopening ${stored}, admin API attributes.timezone ${api}`);
};
