import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {cpus} from 'node:os';
import {performance} from 'node:perf_hooks';
import {serve} from '../app/server.mjs';

// Optional external validation tool only. It is not installed by FAIL.
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.FAIL_PLAYWRIGHT||'playwright');
const executablePath=process.env.FAIL_CHROMIUM||undefined;
const driverArgs=process.env.FAIL_CHROMIUM_SUPPORT
  ? (await import(process.env.FAIL_CHROMIUM_SUPPORT)).default.args : undefined;
const browser=await chromium.launch({headless:true,executablePath,args:driverArgs});
const server=serve(0);
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const timings=[];
const maxMs={initial:1500,filter:180,expand:180,rating:240,feedback:240,persist:1500};
async function measure(m,name,run){
  const start=performance.now();await run();m[name]=Math.round(performance.now()-start);
}
try{
  for(const count of [22,100,1000]){
    const errors=[],outside=[];
    const context=await browser.newContext({viewport:{width:393,height:852},reducedMotion:'reduce'});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url());});
    await page.goto(base+'/#settings');
    await page.getByRole('button',{name:count+' demo records',exact:true}).click();
    await page.locator('#screen-status').getByText(/Demo board is ready/).waitFor();
    await page.goto(base+'/#dashboard');
    await page.locator('.trail-grid').waitFor();
    assert.equal(await page.locator('.trail-grid .trail-slot').count(),100);
    assert.equal(await page.locator('.trail-grid .empty').count(),91);
    assert.equal(await page.locator('.trail-grid .status-accepted').count(),1);
    assert.equal(await page.locator('.trail-grid .status-rejected').count(),1);
    await page.locator('[data-action=board-mode][data-value=real]').click();
    assert.equal(await page.locator('.trail-grid .empty').count(),100);
    assert.match(await page.locator('.trail-count').innerText(),/0 \/ 100/);
    await page.locator('[data-action=board-mode][data-value=demo]').click();
    assert.match(await page.locator('.trail-count').innerText(),/5 \/ 100/);
    await page.locator('.trail-grid .status-accepted').focus();
    await page.locator('[role=tooltip]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[role=tooltip]').count(),0);
    await page.locator('.trail-grid .status-accepted').click();
    await page.locator('dialog[open] .workspace-content').waitFor();
    assert.equal(await page.locator('dialog[open]').count(),1);
    assert.match(page.url(),/#dashboard$/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(),0);
    await page.goto(base+'/#atlas');
    async function allRows(){
      await page.locator('[data-action=filters]').click();
      await page.locator('dialog [data-filter=bucket]').selectOption('all');
      await page.locator('dialog').getByRole('button',{name:'Done',exact:true}).click();
    }
    await allRows();
    const m={count};
    await measure(m,'initial',async()=>{
      await page.reload();await page.locator('article.card').first().waitFor();
    });
    await allRows();
    assert.equal(await page.locator('article.card').count(),12);
    assert.match(await page.locator('#pager').innerText(),new RegExp('of '+count+'\\b'));
    for(const size of ['small','medium','large']){
      await page.locator('[data-action="card-size"][data-value="'+size+'"]').click();
      await page.locator('[data-action="card-size"][data-value="'+size+'"][aria-pressed="true"]').waitFor();
      assert.match(await page.locator('#atlas-results').getAttribute('class'),new RegExp('size-'+size));
    }
    await page.setViewportSize({width:1440,height:852});
    await page.locator('[data-layout=columns]').selectOption('4');
    await page.locator('#atlas-results.columns-4').waitFor();
    assert.equal(await page.locator('#atlas-results').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),4);
    const heights=await page.locator('article.card').evaluateAll(els=>els.map(el=>Math.round(el.getBoundingClientRect().height)));
    assert.ok(Math.max(...heights)-Math.min(...heights)<=1);
    for(const view of ['list','carousel','cards']){
      await page.locator('[data-action=atlas-view][data-value="'+view+'"]').click();
      await page.locator('#atlas-results.mode-'+view).waitFor();
      assert.equal(await page.locator('article.card').count(),view==='list'?Math.min(20,count):view==='carousel'?1:12);
      for(const width of [320,393,768,1440]){
        await page.setViewportSize({width,height:852});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      }
    }
    const query=page.getByRole('searchbox',{name:'Search'});
    await measure(m,'filter',async()=>{
      await query.fill('Porchlight');assert.ok(await page.locator('article.card').count()<=12);
      assert.match(await page.locator('article.card').first().innerText(),/Porchlight/);
    });
    await query.fill('');
    const card=page.locator('article.card').first();
    assert.equal(await card.locator('form,textarea,details').count(),0);
    await measure(m,'expand',async()=>{await card.locator('.card-open').click();await page.locator('dialog[open] .workspace-content').waitFor();});
    const dialog=page.locator('dialog[open]');
    assert.equal(await dialog.locator('[data-review=interest]').count(),0);
    await dialog.locator('[data-action=workspace-tab][data-value=feedback]').click();
    await measure(m,'rating',async()=>{await dialog.locator('[data-review=interest]').selectOption('5');});
    const feedback=dialog.locator('[data-feedback]');
    const notes='Synthetic check '+count+' – ordinary feedback entry';
    await measure(m,'feedback',async()=>{await feedback.fill(notes);assert.equal(await feedback.inputValue(),notes);});
    await measure(m,'persist',async()=>{await dialog.getByText('Saved on this device.',{exact:true}).waitFor();});
    await page.keyboard.press('Escape');
    await page.reload();
    await card.locator('.card-open').click();
    await dialog.locator('[data-action=workspace-tab][data-value=feedback]').click();
    assert.equal(await dialog.locator('[data-feedback]').inputValue(),notes);
    assert.equal(await dialog.locator('[data-review=interest]').inputValue(),'5');
    const id=await card.getAttribute('data-id');
    await dialog.locator('[data-action=commit]').click();
    await dialog.locator('.status-label.status-committed').waitFor();
    await dialog.locator('[data-full-page]').click();
    await page.locator('main .opportunity-workspace').waitFor();
    assert.match(page.url(),/#opportunity\//);
    assert.equal(await page.locator('dialog').count(),0);
    await page.goto(base+'/#dashboard');
    await page.locator('.trail-grid').waitFor();
    assert.equal(await page.locator('.trail-grid .empty').count(),90);
    const tile=page.locator('.trail-grid button[data-target="'+id+'"]');
    assert.match(await tile.getAttribute('aria-label'),/Planned/);
    assert.match(await page.locator('.trail-count').innerText(),/5 \/ 100/);
    await tile.click();
    await dialog.locator('[data-action=workspace-tab][data-value=history]').click();
    await dialog.locator('[data-action=release-commitment]').click();
    await dialog.locator('[data-action=commit]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.trail-grid .empty').count(),91);
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    if(process.env.FAIL_PERF_ENFORCE==='1')for(const [k,max] of Object.entries(maxMs))assert.ok(m[k]<=max,k+' exceeded '+max+' ms for '+count);
    timings.push(m);
    await context.close();
  }
  console.log(JSON.stringify({chromium:browser.version(),platform:process.platform,frontendCPUs:cpus().length,viewportCSS:[320,393,768,1440],timingsMs:timings,budgetsMs:maxMs},null,2));
}finally{await browser.close();server.close();}
