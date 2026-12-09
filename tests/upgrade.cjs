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
  const open = async (reload = false) => {
    context = await chromium.launchPersistentContext(profile, {
      headless: true, executablePath: process.env.CHROME_EXECUTABLE,
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
    });
    await context.route(/^https?:/, route => route.abort());
    let worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).hostname;
    if (reload) {
      const manager=await context.newPage(); await manager.goto('chrome://extensions/');
      const developerMode=manager.getByRole('button',{name:'Developer mode',exact:true});
      if (!(await developerMode.evaluate(e => e.hasAttribute('checked') || e.getAttribute('aria-pressed') === 'true'))) await developerMode.click();
      await manager.locator('extensions-item').getByRole('button',{name:'Reload',exact:true}).click();
      await manager.locator('extensions-item').getByRole('button',{name:'On, extension enabled',exact:true}).waitFor();
      await manager.close();
    }
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/index.html`);
    if (reload) assert.equal(context.pages().some(tab => tab.url().includes('?welcome=1')), false, 'Updates must not reopen the welcome guide');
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
    await before.send('PILOT_TELEMETRY', 'firstRun', {telemetryConsent: true, noticeVersion: process.env.PREVIOUS_NOTICE_VERSION || '2026-12-08.1'});

    const preferences = await before.send('PILOT_ENGINE', 'snapshot');
    const privacy = await before.send('PILOT_TELEMETRY', 'status');
    assert.ok(privacy.analyticsReference);
    await context.close();
    context = null;
    fs.rmSync(dist, {recursive: true});
    fs.cpSync(process.env.EXTENSION_DIST || path.resolve(__dirname, '../dist'), dist, {recursive: true});
    const after = await open(true);
    assert.equal(after.id, before.id);
    const restored = await after.send('PILOT_ENGINE', 'snapshot');
    assert.deepEqual(restored.settings, preferences.settings);
    assert.deepEqual(restored.services, preferences.services);
    const renewed = await after.send('PILOT_TELEMETRY', 'status');
    const sameContract = process.env.PREVIOUS_NOTICE_VERSION === '2026-12-08.3';
    assert.equal(renewed.consent, sameContract); assert.equal(renewed.firstRunComplete, sameContract);
    assert.equal(renewed.analyticsReference, privacy.analyticsReference);
    await after.send('PILOT_TELEMETRY', 'firstRun', {telemetryConsent:false});
    await after.page.getByRole('button', {name: 'Settings', exact: true}).click();
    const version = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'))).version;
    await after.page.getByText(`Installed version ${version}`, {exact: true}).waitFor();
    assert.equal(await after.page.getByRole('checkbox', {name: 'Campaign notices enabled'}).isChecked(), false);
    await after.send('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion:'2026-12-08.3'});
    const currentConsent = await after.send('PILOT_TELEMETRY','status');
    await context.close(); context=null;
    const manifestPath=path.join(dist,'manifest.json'); const next=JSON.parse(fs.readFileSync(manifestPath)); next.version=next.version.split('.').map((x,i)=>i===2?Number(x)+1:x).join('.'); fs.writeFileSync(manifestPath,JSON.stringify(next));
    const ordinary=await open(true); const ordinaryConsent=await ordinary.send('PILOT_TELEMETRY','status');
    assert.equal(ordinary.id,after.id); assert.equal(ordinaryConsent.consent,true);
    assert.equal(ordinaryConsent.analyticsReference,currentConsent.analyticsReference);
    console.log('PASS upgrade preserves ID and preferences; consent migration matches the prior notice; subsequent ordinary update preserves valid consent');
  } finally {
    if (context) await context.close();
    fs.rmSync(temp, {recursive: true, force: true});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
