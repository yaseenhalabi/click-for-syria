const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
 const profile=fs.mkdtempSync('/tmp/cfs-survey-');
 const dist=process.env.EXTENSION_DIST || path.resolve(__dirname,'../dist');
 const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.CHROME_EXECUTABLE,viewport:{width:1000,height:1000},args:[`--disable-extensions-except=${dist}`,`--load-extension=${dist}`]});
 try {
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await worker.evaluate(() => {
   globalThis.surveyRequests=[];
   globalThis.fetch=async (_url,init) => {
    const batch=JSON.parse(init.body).batch; globalThis.surveyRequests.push(...batch);
    return Response.json({results:Object.fromEntries(batch.map(event=>[event.uuid,{result:'ok'}]))});
   };
  });
  const base=`chrome-extension://${new URL(worker.url()).hostname}/index.html?welcome=1`;
  const page=await context.newPage(); await page.goto(base);
  await page.getByRole('button',{name:'Skip introduction'}).click();
  assert.equal(await page.getByRole('combobox').count(),3);
  assert.equal(await page.getByRole('checkbox').isChecked(),false);
  assert.equal(await page.getByRole('button',{name:'Send answers'}).isEnabled(),false);
  await page.getByRole('combobox').first().selectOption('Somewhat interested');
  await page.getByRole('button',{name:'Skip survey'}).click();
  assert.equal(await worker.evaluate(()=>globalThis.surveyRequests.length),0);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  assert.equal(await page.getByRole('combobox').first().inputValue(),'');
  await page.getByRole('combobox').first().selectOption('Very interested');
  assert.equal(await page.getByRole('button',{name:'Send answers'}).isEnabled(),false);
  await page.getByRole('checkbox').check();
  const evidence=path.resolve(__dirname,'../test-results/onboarding'); fs.mkdirSync(evidence,{recursive:true});
  await page.screenshot({path:path.join(evidence,'05-survey.png'),fullPage:true});
  await page.setViewportSize({width:320,height:850});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true);
  await page.screenshot({path:path.join(evidence,'06-survey-narrow.png'),fullPage:true});
  await page.getByRole('button',{name:'Send answers'}).click();
  await page.getByRole('status').filter({hasText:'PostHog accepted your answers'}).waitFor();
  const events=await worker.evaluate(()=>globalThis.surveyRequests);
  assert.equal(events.length,1); assert.equal(events[0].event,'onboarding_survey_submitted');
  assert.equal(events[0].properties.interest,'Very interested'); assert.equal(events[0].properties.prior_action,undefined);
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  assert.equal(await page.getByRole('checkbox').isChecked(),false);
  await page.goto(base); await page.getByRole('button',{name:'Skip introduction'}).click();
  await page.getByRole('status').filter({hasText:'PostHog accepted your answers'}).waitFor();
  assert.equal(await page.getByRole('combobox').count(),0);
  assert.equal(await worker.evaluate(()=>globalThis.surveyRequests.length),1);
  console.log('PASS survey UI: optional choices, skip sends nothing, consent gating, mocked accepted submission, separate usage opt-in, replay receipt, narrow layout.');
 } finally {await context.close();fs.rmSync(profile,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
