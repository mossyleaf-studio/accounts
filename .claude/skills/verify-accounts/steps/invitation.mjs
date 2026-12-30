export default async ({ page, context, shot, url, mails, mailLink, signIn, signOut, acceptInvitation, userByEmail }) => {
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

    for (const [brand, other, title] of [['injust', 'inge@example.com', 'Injust'], ['personal', 'pam@example.com', 'duprat.cloud']]) {
        const { message: invitation } = await mailLink(other, 'Votre compte');
        if (!invitation.Subject.includes(title)) throw new Error(`invitation to ${other} is not branded ${title}: ${invitation.Subject}`);
        await page.goto('about:blank');
        await context.clearCookies();
        await acceptInvitation(brand, other, password);
        await shot(`signed-in-after-invitation-${brand}`);
        if ((await userByEmail(other)).last_login === null) throw new Error(`${other} has no last_login`);
        console.log(`proof: invitation accepted on the ${title} brand by ${other}`);
    }

    const unknown = 'nobody@example.com';
    if ((await userByEmail(unknown)) || (await mails(unknown)).length) throw new Error('the refused invite created a user or sent an email');
    console.log('proof: the refused invite created no user and sent nothing');
};
