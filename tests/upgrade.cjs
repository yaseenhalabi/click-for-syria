const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

(async () => {
  assert.ok(process.env.PREVIOUS_EXTENSION_DIST, 'Set PREVIOUS_EXTENSION_DIST to the previous runtime.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cfs-upgrade-'));
  const dist = path.join(temp, 'dist');
  const profile = path.join(temp, 'profile');
  let context;
  const open = async () => {
    context = await chromium.launchPersistentContext(profile, {
      headless: true, executablePath: process.env.CHROME_EXECUTABLE,
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
    });
    await context.route(/^https?:/, route => route.abort());
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const page = await context.newPage();
    const id = new URL(worker.url()).hostname;
    await page.goto(`chrome-extension://${id}/index.html`);
    const send = async (type, operation, values = {}) => {
      const response = await page.evaluate(message => chrome.runtime.sendMessage(message), {type, operation, ...values});
      assert.equal(response.ok, true, JSON.stringify(response));
      return response.result;
    };
    return {id, page, send};
  };
  try {
    fs.cpSync(process.env.PREVIOUS_EXTENSION_DIST, dist, {recursive: true});
    const before = await open();
    await before.send('PILOT_ENGINE', 'settings', {update: {
      name: 'Saved test signature', enabled: false, measurementEnabled: true,
      notices: {dailyLimit: 0, gapMinutes: 0, repeatHours: 0},
    }});
    await before.send('PILOT_ENGINE', 'service', {campaignId: 'paypal', update: {hidden: true, minimized: true}});
    await before.send('PILOT_ENGINE', 'snooze', {campaignId: 'figma-syria-access-2026-12'});
    await before.send('PILOT_TELEMETRY', 'firstRun', {telemetryConsent: true, noticeVersion: '2026-12-08.1'});
    await before.send('PILOT_TELEMETRY', 'consent', {enabled: false});
    const preferences = await before.send('PILOT_ENGINE', 'snapshot');
    const privacy = await before.send('PILOT_TELEMETRY', 'status');
    assert.ok(privacy.analyticsReference);
    await context.close();
    context = null;
    fs.rmSync(dist, {recursive: true});
    fs.cpSync(process.env.EXTENSION_DIST || path.resolve(__dirname, '../dist'), dist, {recursive: true});
    const after = await open();
    assert.equal(after.id, before.id);
    const restored = await after.send('PILOT_ENGINE', 'snapshot');
    assert.deepEqual(restored.settings, preferences.settings);
    assert.deepEqual(restored.services, preferences.services);
    assert.deepEqual(await after.send('PILOT_TELEMETRY', 'status'), privacy);
    await after.page.getByRole('button', {name: 'Settings', exact: true}).click();
    const version = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'))).version;
    await after.page.getByText(`Installed version ${version}`, {exact: true}).waitFor();
    assert.equal(await after.page.getByRole('checkbox', {name: 'Campaign notices enabled'}).isChecked(), false);
    console.log('PASS in-place upgrade preserves extension ID, signature, disable state, frequency, company hiding, onboarding, opt-out and deletion reference');
  } finally {
    if (context) await context.close();
    fs.rmSync(temp, {recursive: true, force: true});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
