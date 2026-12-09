// Fully intercepted actual build test; no requests leave this VM.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {worker,stateKey,noticeVersion,campaignId,page}=require('./packaged-privacy.cjs');
const expected=process.env.EXPECT_ENV;
(async()=>{
 const u=await worker();
 const status=await u.status();
 if(expected==='disabled') {
   assert.equal(status.configured,false);
   assert.equal((await u.send('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion})).ok,false);
   await u.event('message_copied'); await u.advance(86400000);
   const response=await u.ok('PILOT_TELEMETRY','feedback',{input:{submissionId:crypto.randomUUID(),feedbackConsent:true,answers:{'983b1b23-90dd-5072-9f22-fb82854b0cc3':'4'}}});
   assert.equal(response.reason,'unavailable'); assert.equal(u.actions().length,0);
 } else {
   assert.equal(status.configured,true); await u.ok('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion});
   for(const event of ['draft_launch_requested','message_copied','report_opened','report_link_copied']) await u.event(event);
   await u.advance(86400000);
   const summary=u.actions()[0]; assert.equal(summary.event,'action_summary'); assert.equal(summary.properties.environment,expected); assert.equal(summary.properties.app,'click-for-syria');
   const input={submissionId:crypto.randomUUID(),feedbackConsent:true,answers:{'983b1b23-90dd-5072-9f22-fb82854b0cc3':'4'}};
   await u.ok('PILOT_TELEMETRY','feedback',{input});
   assert.equal(u.actions().at(-1).properties.environment,expected);
   assert.equal(u.actions().at(-1).properties.app,'click-for-syria');
   const before=u.actions().length; await u.ok('PILOT_TELEMETRY','feedback',{input}); assert.equal(u.actions().length,before);
   const qa=await u.ok('PILOT_TELEMETRY','taskStart',{mode:'independent',qa:true});
   await u.ok('PILOT_ENGINE','event',{event:'message_copied',campaignId,taskId:qa.task.id});
   const qaInput={...input,submissionId:crypto.randomUUID()}; await u.ok('PILOT_TELEMETRY','feedback',{input:qaInput});
   assert.equal(u.actions().at(-1).properties.environment,'qa');
   const firstCount=u.actions().length;
   await u.ok('PILOT_TELEMETRY','consent',{enabled:false}); await u.event('message_copied'); await u.advance(86400000);
   assert.equal(u.stored[stateKey].installId,undefined); assert.equal(u.actions().length,firstCount);
   if(process.env.FIXTURE_OUT) fs.writeFileSync(process.env.FIXTURE_OUT,JSON.stringify(u.actions(),null,2));
   assert.equal((await u.send('PILOT_TELEMETRY','consent',{enabled:true,noticeVersion},page)).ok,false);
 }
 console.log('PASS actual build environment:',expected,'daily actions, app marker, feedback, QA task exclusion, duplicate submission and opt-out');
})().catch(e=>{console.error(e);process.exitCode=1});
