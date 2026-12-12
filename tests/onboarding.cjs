const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const profile = fs.mkdtempSync('/tmp/cfs-onboarding-');
  const dist = process.env.EXTENSION_DIST || path.resolve(__dirname, '../dist');
  const context = await chromium.launchPersistentContext(profile, {
    headless: true, executablePath: process.env.CHROME_EXECUTABLE, viewport: { width: 1000, height: 900 },
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  try {
    await context.route(/^https?:/, route => route.fulfill({ contentType: 'text/html', body: '<h1>Supported website fixture</h1>' }));
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const base = `chrome-extension://${new URL(worker.url()).hostname}/index.html`;
    const probe = await context.newPage();
    await probe.goto(base);
    await probe.waitForFunction(async url => (await chrome.tabs.query({})).some(tab => tab.url === url), base + '?welcome=1');
    // Chrome can report the tab before Playwright observes its first navigation.
    const welcome = () => context.pages().find(p => p.url() === base + '?welcome=1');
    const deadline = Date.now() + 5000;
    while (!welcome() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    const page = welcome();
    assert.ok(page, 'A fresh install automatically opens the welcome tab');
    await probe.close();
    await page.waitForURL(base + '?welcome=1');
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const status = () => page.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'PILOT_TELEMETRY', operation: 'status' })).result);
    const stored = () => worker.evaluate(() => chrome.storage.local.get(null));
    const evidence = path.resolve(__dirname, '../test-results/onboarding');
    fs.mkdirSync(evidence, { recursive: true });
    await page.getByRole('heading', { name: /What if you couldn’t open the file/ }).waitFor();
    await page.screenshot({ path: path.join(evidence, '01-premise.png'), fullPage: true });
    await page.getByRole('button', { name: 'Show me how' }).click();
    await page.getByRole('button', { name: 'Minimize example' }).click();
    await page.getByRole('button', { name: 'Reopen example' }).click();
    await page.getByRole('button', { name: 'Email Figma' }).click();
    await page.getByLabel('Example message').fill('A private unsent example');
    assert.equal((await status()).consent, false);
    const before = (await stored())['pilot:v3:telemetry'];
    assert.equal(before.queue.length, 0);
    assert.ok(!before.daily || Object.keys(before.daily).length === 0);
    await page.getByRole('button', { name: 'Back to notice', exact: true }).click();
    await page.screenshot({ path: path.join(evidence, '02-how-to.png'), fullPage: true });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Skip survey', exact: true }).click();
    assert.equal(await page.locator('#first-run-usage-disclosure').isVisible(), true);
    assert.equal(await page.getByRole('checkbox').isChecked(), false);
    assert.equal(await page.getByRole('button', { name: 'Try it on Figma' }).isEnabled(), true);
    await page.screenshot({ path: path.join(evidence, '03-privacy.png'), fullPage: true });
    // A storage failure must not open a website or silently complete setup.
    await page.evaluate(() => {
      window.originalSend = chrome.runtime.sendMessage.bind(chrome.runtime);
      chrome.runtime.sendMessage = message => message.operation === 'firstRun' ? Promise.resolve({ ok: false, error: 'Test save failure' }) : window.originalSend(message);
    });
    const tabsBefore = context.pages().length;
    await page.getByRole('button', { name: 'Try it on Figma' }).click();
    await page.getByRole('alert').filter({ hasText: 'Your choice could not be saved' }).waitFor();
    assert.equal(context.pages().length, tabsBefore);
    assert.equal((await status()).firstRunComplete, false);
    await page.evaluate(() => { chrome.runtime.sendMessage = window.originalSend; });
    // The normal first action works without opting in and uses the real on-page controls.
    const opened = context.waitForEvent('page');
    await page.getByRole('button', { name: 'Try it on Figma' }).click();
    const figma = await opened;
    await figma.waitForURL('https://www.figma.com/');
    await figma.bringToFront();
    await figma.getByRole('button', { name: 'Open Click for Syria for Figma', exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Figma is open in a new tab.' }).waitFor();
    assert.equal((await status()).consent, false);
    assert.equal((await status()).firstRunComplete, true);
    await page.getByRole('button', { name: 'Open extension menu' }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const replayOpened = context.waitForEvent('page');
    await page.getByRole('button', { name: 'Show welcome guide' }).click();
    const replay = await replayOpened;
    await replay.getByRole('button', { name: 'Skip introduction' }).click();
    await replay.getByRole('button', { name: 'Skip survey', exact: true }).click();
    // Both narrow layout and dark OS preference keep the requested white product surface.
    await replay.setViewportSize({ width: 320, height: 850 });
    await replay.emulateMedia({ colorScheme: 'dark' });
    const layout = await replay.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, color: getComputedStyle(document.querySelector('.onboarding')).backgroundColor }));
    assert.ok(layout.scroll <= layout.width); assert.equal(layout.color, 'rgb(255, 255, 255)');
    await replay.screenshot({ path: path.join(evidence, '04-narrow.png'), fullPage: true });
    await replay.getByRole('checkbox').check();
    await replay.getByRole('button', { name: 'See supported websites' }).click();
    await replay.getByRole('searchbox', { name: 'Find a supported website' }).fill('Canva');
    assert.equal(await replay.locator('.company-list li').count(), 1);
    // Failed navigation preserves the saved opt-in and can be retried without a new ID.
    await replay.evaluate(() => {
      window.originalCreate = chrome.tabs.create.bind(chrome.tabs);
      chrome.tabs.create = async () => { throw new Error('Test navigation failure'); };
    });
    await replay.getByRole('button', { name: 'Canva Visit website' }).click();
    await replay.getByRole('alert').filter({ hasText: 'Your choice was saved' }).waitFor();
    const consented = (await stored())['pilot:v3:telemetry'];
    assert.equal(consented.consent, true); assert.ok(consented.installId);
    await replay.evaluate(() => { chrome.tabs.create = window.originalCreate; });
    const canvaOpened = context.waitForEvent('page');
    await replay.getByRole('button', { name: 'Canva Visit website' }).click();
    await (await canvaOpened).waitForURL('https://www.canva.com/');
    assert.equal((await stored())['pilot:v3:telemetry'].installId, consented.installId);
    assert.equal((await stored())['pilot:v3:telemetry'].consentAt, consented.consentAt);
    // A later guide replay retains the user's opt-in instead of resetting it.
    await replay.goto(base + '?welcome=1');
    await replay.getByRole('button', { name: 'Skip introduction' }).click();
    await replay.getByRole('button', { name: 'Skip survey', exact: true }).click();
    assert.equal(await replay.getByRole('checkbox').isChecked(), true);
    await replay.getByRole('checkbox').uncheck();
    await replay.getByRole('button', { name: 'I’ll try it later' }).click();
    await replay.getByRole('heading', { name: 'You’re ready to browse.' }).waitFor();
    assert.equal((await status()).consent, false);
    await page.goto(base);
    await page.getByRole('heading', { name: 'Write to a company' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS automatic welcome, demo without tracking, visible optional consent, save failure, website handoff without consent, supported-site search, opt-in and navigation retry, opt-out, replay, returning-user menu, 320px white layout');
  } finally { await context.close(); fs.rmSync(profile, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
