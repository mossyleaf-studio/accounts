import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.env.VERIFY_TOOLS}/`)('playwright');
const port = process.env.VERIFY_PORT;
const mailpit = process.env.VERIFY_MAILPIT;
const runDir = path.join(process.env.VERIFY_EVIDENCE, new Date().toISOString().replace(/[:.]/g, '-'));
fs.mkdirSync(runDir, { recursive: true });

const origins = { mossyleaf: `http://localhost:${port}`, injust: `http://injust.localhost:${port}`, personal: `http://personal.localhost:${port}` };
const browser = await chromium.launch({
    args: [`--host-resolver-rules=MAP localhost:8080 ~NOTFOUND, MAP localhost:8090 ~NOTFOUND, MAP localhost:8094 ~NOTFOUND, MAP localhost:8098 ~NOTFOUND, MAP localhost host.docker.internal, MAP *.localhost host.docker.internal, EXCLUDE host.docker.internal`],
});
const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const log = [];
page.on('pageerror', (e) => log.push(`page error: ${e.message}`));
page.on('response', (r) => r.status() >= 500 && log.push(`${r.status()} ${r.request().method()} ${r.url()}`));

const appRedirects = [];
page.on('requestfailed', (r) => /^http:\/\/localhost:(8080|8090|8094|8098)\//.test(r.url()) && appRedirects.push(r.url()));

let count = 0;
const shot = async (name) => {
    const file = path.join(runDir, `${String(++count).padStart(2, '0')}-${name}.png`);
    await page.screenshot({ path: file });
    console.log(`shot ${path.relative('/app', file)} at ${page.url()}`);
};

const mailView = (id) => `http://localhost:${process.env.VERIFY_MAILPIT_PORT}/view/${id}.html`;
const url = (brand, pathname = '/') => `${origins[brand]}${pathname}`;

const mails = async (to) => {
    const found = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    return Promise.all(found.messages.map(async (m) => (await fetch(`${mailpit}/api/v1/message/${m.ID}`)).json()));
};

const mailLink = async (to, subject = '') => {
    for (let attempt = 0; attempt < 30; attempt++) {
        const message = (await mails(to)).find((m) => m.Subject.includes(subject));
        const link = message?.HTML.match(/href="([^"]*\/if\/flow\/[^"]*)"/)?.[1].replaceAll('&amp;', '&');
        const textLink = message?.Text.match(/https?:\/\/\S*\/if\/flow\/\S+/)?.[0];
        if (link) return { link, textLink, message };
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error(`no email to ${to} with a flow link`);
};

const signIn = async (brand, user, password) => {
    if (!page.url().startsWith(url(brand, '/if/flow/mossyleaf-authentication/'))) {
        await page.goto(url(brand, '/if/flow/mossyleaf-authentication/'));
    }
    await page.locator('input[name="uidField"]').fill(user);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="password"]').press('Enter');
};

const acceptInvitation = async (brand, email, password, part = 'link') => {
    const mail = await mailLink(email, 'Votre compte');
    await page.goto(mail[part]);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="password_repeat"]').fill(password);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/if\/user\//);
};

const signOut = async (brand = 'mossyleaf') => {
    await page.goto('about:blank');
    await page.goto(url(brand, '/flows/-/default/invalidation/'));
    await page.waitForURL(/mossyleaf-authentication/);
};

let adminPage = null;
const adminApi = async (apiPath) => {
    if (!adminPage) {
        adminPage = await (await browser.newContext({ locale: 'en-GB' })).newPage();
        await adminPage.goto(url('mossyleaf', '/if/flow/mossyleaf-authentication/'));
        await adminPage.locator('input[name="uidField"]').fill('akadmin');
        await adminPage.locator('input[name="password"]').fill('admin-password');
        await adminPage.locator('input[name="password"]').press('Enter');
        await adminPage.waitForURL(/\/if\/user\//);
    }
    return adminPage.evaluate(async (target) => (await fetch(`/api/v3${target}`)).json(), apiPath);
};

const userByEmail = async (email) => (await adminApi(`/core/users/?email=${encodeURIComponent(email)}`)).results[0];

let failure = null;
try {
    const steps = (await import(process.env.VERIFY_STEPS)).default;
    await steps({ page, context, shot, url, mails, mailLink, mailView, signIn, acceptInvitation, signOut, adminApi, userByEmail, appRedirects });
} catch (error) {
    failure = error;
    await shot('failure').catch(() => {});
}
fs.writeFileSync(path.join(runDir, 'log.txt'), `${log.join('\n')}\n${failure ? `FAILED: ${failure.stack}` : 'OK'}\n`);
console.log(log.length ? `browser log:\n${log.join('\n')}` : 'browser log: clean');
await browser.close();
if (failure) {
    console.error(failure.message);
    process.exit(1);
}
