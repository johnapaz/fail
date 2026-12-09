import assert from 'node:assert/strict';
import {get} from 'node:http';
import {once} from 'node:events';
import {test} from 'node:test';
import {serve} from '../app/server.mjs';
test('local server serves only app files and refuses untrusted host and mutation',async ()=>{
  const server=serve(0);
  await once(server,'listening');
  try{
    const base='http://127.0.0.1:'+server.address().port;
    const page=await fetch(base+'/');
    assert.equal(page.status,200);
    assert.match(page.headers.get('content-security-policy'),/connect-src 'self'/);
    assert.equal(page.headers.get('referrer-policy'),'no-referrer');
    assert.match(await page.text(),/Opportunity Atlas/);
    const contract=await fetch(base+'/opportunity-atlas.v1.schema.json');
    assert.equal(contract.status,200);
    assert.equal((await contract.json()).properties.schemaVersion.const,1);
    assert.equal((await fetch(base+'/docs/exchange.md')).status,404);
    assert.equal((await fetch(base+'/.git/config')).status,404);
    assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
    assert.equal(await new Promise((resolve,reject)=>get(base+'/',{headers:{Host:'evil.example'}},res=>{resolve(res.statusCode);res.resume();}).on('error',reject)),403);
  }finally{server.close();}
});
