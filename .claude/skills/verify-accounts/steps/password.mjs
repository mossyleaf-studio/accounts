export default async ({ page, shot, url, mailLink, signIn, signOut, acceptInvitation, userByEmail }) => {
    const email = process.env.VERIFY_EMAIL ?? 'pass@example.com';
    const first = 'pass-first-1234';
    const next = 'pass-second-5678';

    await acceptInvitation('mossyleaf', email, first);
    await signOut();
    const before = await userByEmail(email);
    console.log(`proof: before password_change_date ${before.password_change_date}`);

    await page.getByRole('link', { name: 'Forgot username or password?' }).click();
    await page.locator('input[name="uidField"]').fill(email);
    await shot('recovery-email-asked');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByText('Check your Inbox for a verification email.').waitFor();
    await page.getByRole('button', { name: /Resend Email/ }).waitFor();
    await shot('recovery-email-sent');
    const { link, message } = await mailLink(email, 'Nouveau mot de passe');
    console.log(`proof: reset email ${message.Subject}`);

    await page.goto(link);
    await page.getByRole('button', { name: 'Continue' }).waitFor();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('input[name="password"]').fill('short');
    await page.locator('input[name="password_repeat"]').fill('short');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByText('Use at least 12 characters.').waitFor();
    await shot('new-password-too-short');
    await page.locator('input[name="password"]').fill(next);
    await page.locator('input[name="password_repeat"]').fill(next);
    await shot('new-password');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);
    await shot('signed-in-after-reset');

    await signOut();
    await signIn('mossyleaf', email, first);
    await page.getByText('Failed to authenticate.').first().waitFor();
    await shot('old-password-refused');
    await signIn('mossyleaf', email, next);
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    await shot('signed-in-with-new-password');

    const after = await userByEmail(email);
    if (after.password_change_date <= before.password_change_date) throw new Error('the new password was not stored');
    console.log(`proof: after password_change_date ${after.password_change_date}, old password refused, new one accepted`);
};
