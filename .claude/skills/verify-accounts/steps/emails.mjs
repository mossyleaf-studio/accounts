const MAILS = [
    ['mossyleaf', 'mail-a@example.com', 'mossyleaf', 'localhost'],
    ['injust', 'mail-b@example.com', 'Injust', 'injust.localhost'],
    ['personal', 'mail-c@example.com', 'duprat.cloud', 'personal.localhost'],
];

const sameLink = (what, { link, textLink }) => {
    if (textLink !== link) throw new Error(`${what}: the plain-text link ${textLink} differs from the button link ${link}`);
};

export default async ({ page, context, shot, url, mails, mailLink, mailView, acceptInvitation, signOut }) => {
    for (const [brand, email, title, host] of MAILS) {
        const found = await mailLink(email, 'Votre compte');
        sameLink(`invitation of ${brand}`, found);
        const { link, message } = found;
        if (!message.Subject.includes(title)) throw new Error(`invitation to ${email} is not branded ${title}: ${message.Subject}`);
        if (!link.includes(`//${host}:`)) throw new Error(`invitation link of ${brand} is not on ${host}: ${link}`);
        if (!message.Text.includes('flow_token=')) throw new Error('plain-text part has no flow link');
        await page.goto(mailView(message.ID));
        await shot(`invitation-email-${brand}`);
        console.log(`proof: invitation ${email}|${message.Subject}|from ${message.From.Address}|${link.split('?')[0]}`);
    }

    for (const [brand, email, title] of MAILS) {
        await page.goto(url(brand, '/if/flow/mossyleaf-recovery/'));
        await page.locator('input[name="uidField"]').fill(email);
        await page.getByRole('button', { name: 'Continue' }).click();
        await page.locator('input[name="uidField"]').waitFor({ state: 'detached' });
        const found = await mailLink(email, 'Nouveau mot de passe');
        sameLink(`reset of ${brand}`, found);
        const { message } = found;
        if (!message.Subject.includes(title)) throw new Error(`reset email to ${email} is not branded ${title}: ${message.Subject}`);
        await page.goto(mailView(message.ID));
        await shot(`reset-email-${brand}`);
        console.log(`proof: reset ${email}|${message.Subject}|from ${message.From.Address}`);
    }

    await page.goto('about:blank');
    await context.clearCookies();
    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-authentication/?next=%2F'));
    await page.getByRole('link', { name: 'Forgot username or password?' }).click();
    await page.locator('input[name="uidField"]').fill(MAILS[0][1]);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByText('Check your Inbox for a verification email.').waitFor();
    const { link: buttonLink, textLink } = await mailLink(MAILS[0][1], 'Nouveau mot de passe');
    console.log(`proof: reset from the sign-in page: button ${buttonLink}`);
    console.log(`proof: reset from the sign-in page: plain text ${textLink}`);
    sameLink('reset from the sign-in page', { link: buttonLink, textLink });
    await context.clearCookies();
    await page.goto(textLink);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('input[name="password"]').fill('text-link-password-1');
    await page.locator('input[name="password_repeat"]').fill('text-link-password-1');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);
    await shot('reset-by-text-link');
    console.log('proof: the text link of the reset email set a new password');
    await signOut();
    await context.clearCookies();
    await acceptInvitation(...MAILS[1].slice(0, 2), 'text-link-password-2', 'textLink');
    await shot('invitation-by-text-link');
    console.log('proof: the text link of the invitation email accepted the invitation');
    await page.goto('about:blank');
    await context.clearCookies();
    const unknown = 'nobody-here@example.com';
    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-recovery/'));
    await page.locator('input[name="uidField"]').fill(unknown);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('input[name="uidField"]').waitFor({ state: 'detached' });
    await shot('reset-unknown-address');
    const [, known] = MAILS[0];
    await page.goto('about:blank');
    await context.clearCookies();
    const resets = async () => (await mails(known)).filter((m) => m.Subject.includes('Nouveau mot de passe')).length;
    const already = await resets();
    await page.goto(url('mossyleaf', '/if/flow/mossyleaf-recovery/'));
    await page.locator('input[name="uidField"]').fill(known);
    await page.getByRole('button', { name: 'Continue' }).click();
    for (let attempt = 0; attempt < 60 && (await resets()) <= already; attempt++) await new Promise((resolve) => setTimeout(resolve, 1000));
    if ((await resets()) <= already) throw new Error('the barrier reset email never arrived');
    const sentToUnknown = (await mails(unknown)).length;
    if (sentToUnknown !== 0) throw new Error(`${sentToUnknown} emails went to an unknown address`);
    console.log(`proof: emails sent to an unknown address: ${sentToUnknown}, after a known address got a further reset`);
};
