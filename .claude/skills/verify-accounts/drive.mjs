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
    args: [`--host-resolver-rules=MAP localhost:8080 ~NOTFOUND, MAP localhost:8090 ~NOTFOUND, MAP localhost:8095 ~NOTFOUND, MAP localhost:8098 ~NOTFOUND, MAP localhost host.docker.internal, MAP *.localhost host.docker.internal, EXCLUDE host.docker.internal`],
});
const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const log = [];
page.on('pageerror', (e) => log.push(`page error: ${e.message}`));
page.on('response', (r) => r.status() >= 500 && log.push(`${r.status()} ${r.request().method()} ${r.url()}`));

const appRedirects = [];
page.on('requestfailed', (r) => /^http:\/\/localhost:(8080|8090|8095|8098)\//.test(r.url()) && appRedirects.push(r.url()));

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
        const link = message?.Text.match(/https?:\/\/\S*\/if\/flow\/\S+/)?.[0];
        if (link) return { link, message };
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

let failure = null;
try {
    const steps = (await import(process.env.VERIFY_STEPS)).default;
    await steps({ page, context, shot, url, mails, mailLink, mailView, signIn, appRedirects });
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
