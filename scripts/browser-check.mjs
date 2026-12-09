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
    await page.locator('#screen-status').getByText(count+' synthetic examples added.').waitFor();
    await page.goto(base+'/#dashboard');
    await page.locator('.trail-grid').waitFor();
    assert.equal(await page.locator('.trail-grid .trail-slot').count(),100);
    assert.equal(await page.locator('.trail-grid .empty').count(),100);
    await page.goto(base+'/#atlas');
    await page.locator('[data-filter=bucket]').selectOption('all');
    const m={count};
    await measure(m,'initial',async()=>{
      await page.reload();await page.locator('article.card').first().waitFor();
    });
    await page.locator('[data-filter=bucket]').selectOption('all');
    assert.equal(await page.locator('article.card').count(),5);
    assert.match(await page.locator('#pager').innerText(),new RegExp('of '+count+'\\b'));
    for(const width of [320,393,768,1440]){
      await page.setViewportSize({width,height:852});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    }
    for(const size of ['small','medium','large','list']){
      const selector=page.locator('[data-action="card-size"][data-value="'+size+'"]');
      await selector.click();
      await page.locator('[data-action="card-size"][data-value="'+size+'"][aria-pressed="true"]').waitFor();
      assert.match(await page.locator('#atlas-results').getAttribute('class'),size==='list'?/\blist\b/:new RegExp('size-'+size));
      for(const width of [320,393,768,1440]){
        await page.setViewportSize({width,height:852});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      }
    }
    await page.locator('[data-action="card-size"][data-value="medium"]').click();
    await page.locator('[data-action="card-size"][data-value="medium"][aria-pressed="true"]').waitFor();
    const query=page.getByRole('searchbox',{name:'Search'});
    await measure(m,'filter',async()=>{
      await query.fill('Porchlight');assert.ok(await page.locator('article.card').count()<=5);
      assert.match(await page.locator('article.card').first().innerText(),/Porchlight/);
    });
    await query.fill('');
    const card=page.locator('article.card').first(), summary=card.locator('summary').first();
    assert.equal(await card.getByRole('textbox',{name:'Your feedback'}).count(),0);
    assert.equal(await card.locator('.category-art').count(),1);
    const quick=card.locator('[data-action="rate-interest"][data-value="4"]');
    await quick.click();
    await quick.and(card.locator('[aria-pressed="true"]')).waitFor();
    assert.equal(await card.locator('[data-rating-caption]').innerText(),'Interested');
    assert.equal(await card.locator('details[data-opportunity]').getAttribute('open'),null);

    await measure(m,'expand',async()=>{
      await summary.press('Enter');
      await card.locator('[data-panel="feedback"]>summary').waitFor();
    });
    assert.equal(await card.locator('[data-panel][open]').count(),0);
    await card.locator('[data-panel="feedback"]>summary').click();
    await card.getByRole('textbox',{name:'Your feedback'}).waitFor();
    assert.equal(await card.locator('[data-review="interest"]').inputValue(),'4');
    await measure(m,'rating',async()=>{await card.locator('[data-review="interest"]').selectOption('5');});
    await card.locator('[data-action="rate-interest"][data-value="5"][aria-pressed="true"]').waitFor();
    const feedback=card.getByRole('textbox',{name:'Your feedback'});
    const notes='Synthetic check '+count+' – ordinary feedback entry';
    await measure(m,'feedback',async()=>{await feedback.fill(notes);assert.equal(await feedback.inputValue(),notes);});
    await measure(m,'persist',async()=>{await card.getByText('Saved on this device.',{exact:true}).waitFor();});
    await card.locator('[data-panel="qualification"]>summary').click();
    assert.equal(await card.locator('[data-panel][open]').count(),1);
    assert.equal(await card.locator('[data-panel="feedback"]').getAttribute('open'),null);
    await page.reload();
    await page.locator('article.card').first().locator('summary').first().press('Enter');
    await page.locator('article.card').first().locator('[data-panel="feedback"]>summary').click();
    assert.equal(await page.locator('article.card').first().getByRole('textbox',{name:'Your feedback'}).inputValue(),notes);
    assert.equal(await page.locator('article.card').first().locator('[data-review="interest"]').inputValue(),'5');
    const first=page.locator('article.card').first();
    const id=await first.getAttribute('data-id');
    await first.locator('[data-action="commit"]').click();
    await first.locator('.commit-label').waitFor();
    assert.match(await first.locator('.commit-label').innerText(),/Challenge #1/);
    await page.goto(base+'/#dashboard');
    await page.locator('.trail-grid').waitFor();
    assert.equal(await page.locator('.trail-grid .empty').count(),99);
    const tile=page.locator('.trail-grid button[data-target="'+id+'"]');
    assert.match(await tile.getAttribute('aria-label'),/Challenge 1:.*Committed/);
    assert.match(await page.locator('.trail-note').innerText(),/0 of 100 explicit rejections/);
    await tile.click();
    await page.locator('article[data-id="'+id+'"] [data-panel="history"]>summary').click();
    await page.locator('article[data-id="'+id+'"] [data-action="release-commitment"]').click();
    await page.locator('article[data-id="'+id+'"] [data-action="commit"]').waitFor();
    await page.goto(base+'/#dashboard');
    await page.locator('.trail-grid .empty').first().waitFor();
    assert.equal(await page.locator('.trail-grid .empty').count(),100);
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    if(process.env.FAIL_PERF_ENFORCE==='1')for(const [k,max] of Object.entries(maxMs))assert.ok(m[k]<=max,k+' exceeded '+max+' ms for '+count);
    timings.push(m);
    await context.close();
  }
  console.log(JSON.stringify({chromium:browser.version(),platform:process.platform,frontendCPUs:cpus().length,viewportCSS:[320,393,768,1440],timingsMs:timings,budgetsMs:maxMs},null,2));
}finally{await browser.close();server.close();}
