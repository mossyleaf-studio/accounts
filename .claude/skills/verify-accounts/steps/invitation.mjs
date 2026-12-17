export default async ({ page, shot, url, mailLink, signIn, signOut, userByEmail }) => {
    const email = process.env.VERIFY_EMAIL ?? 'ada@example.com';
    const password = 'first-password-1234';
    const before = await userByEmail(email);
    if (before.last_login !== null) throw new Error(`${email} signed in before accepting the invitation`);
    console.log(`proof: before ${email}|last_login ${before.last_login}|groups ${before.groups_obj.map((g) => g.name)}|timezone ${before.attributes.timezone}`);

    const { link, message } = await mailLink(email, 'Votre compte');
    console.log(`proof: invitation ${message.Subject}`);
    await page.goto(link);
    await page.getByRole('button', { name: 'Continue' }).waitFor();
    await shot('invitation-confirm');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="password_repeat"]').fill(password);
    await shot('first-password');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    await shot('signed-in-after-invitation');

    await signOut();
    await shot('signed-out');
    await signIn('mossyleaf', email, password);
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    await shot('second-sign-in');

    const after = await userByEmail(email);
    if (after.last_login === null) throw new Error(`${email} has no last_login after signing in`);
    if (after.password_change_date <= before.password_change_date) throw new Error('the password was not stored');
    console.log(`proof: after ${email}|last_login ${after.last_login}|password_change_date moved|is_active ${after.is_active}`);
};
