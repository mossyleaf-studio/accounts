export default async ({ page, shot, url, signIn, appRedirects }) => {
    const password = 'first-password-1234';
    const authorize = (client, redirect) =>
        url('mossyleaf', `/application/o/authorize/?response_type=code&client_id=${client}&redirect_uri=${encodeURIComponent(redirect)}&scope=openid%20email%20profile`);

    await signIn('mossyleaf', 'ada@example.com', password);
    await page.waitForURL(/\/if\/user\//);
    await page.getByText('MossyDew').first().waitFor();
    console.log(`ada tiles: ${await page.getByText(/MossyDew|MossyTrunk|muhmeal|Injust/).allInnerTexts()}`);
    await shot('ada-library');

    await page.goto(authorize('mossytrunk', 'http://localhost:8080/login/check'));
    await page.getByText(/Permission denied/i).waitFor();
    await shot('ada-denied-mossytrunk');

    await page.goto(authorize('mossydew', 'http://localhost:8090/login/check')).catch(() => {});
    console.log(`ada mossydew redirect: ${appRedirects.at(-1)?.replace(/code=[^&]+/, 'code=...')}`);
};
