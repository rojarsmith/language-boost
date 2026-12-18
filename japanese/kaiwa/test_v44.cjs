// Desktop control and paired touch client. Run only with KAIWA_TEST_LOOPBACK=1.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const local='http://127.0.0.1:8767';
const post=async(path,data={})=>{
  const r=await fetch(local+path,{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.ok(r.ok,path+' '+r.status);
  return r.json();
};
(async()=>{
  let info=await (await fetch(local+'/lan')).json();
  assert.deepEqual(info.ips,['127.0.0.1']);
  if(!info.url) info=await post('/lan/start',{ip:'127.0.0.1'});
  const crypto=require('node:crypto');
  const cert=new crypto.X509Certificate(require('node:fs').readFileSync(require('node:path').join(process.env.KAIWA_TEST_DIR||require('node:path').resolve(__dirname,'../../.tmp'),'kaiwa-tls/127.0.0.1.pem')));
  const pin=crypto.createHash('sha256').update(cert.publicKey.export({format:'der',type:'spki'})).digest('base64');
  const browser=await chromium.launch({channel:'chrome',args:['--ignore-certificate-errors-spki-list='+pin,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const errors=[];
  try{
    const admin=await browser.newPage();
    admin.on('pageerror',e=>errors.push(e.message));
    await admin.goto(local);
    await admin.waitForSelector('#start:enabled');
    await admin.click('#engineNav');
    await admin.waitForSelector('#engineTiles button');
    assert.equal(await admin.locator('#engineTiles button').count(),3);
    await admin.waitForSelector('#history44 summary');
    assert.equal(await admin.locator('#history44 details:first-child h3').count(),3);
    await admin.click('#makeCode');
    await admin.waitForFunction(()=>ui.code44.textContent.length>0);
    const code=(await admin.textContent('#code44')).slice(0,8);
    const client=await browser.newContext({viewport:{width:375,height:800},isMobile:true,hasTouch:true});
    const page=await client.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(45000);
    await page.goto(info.url);
    await page.fill('input',code);
    await page.click('form button');
    await page.waitForSelector('#start:enabled');
    assert(await page.isHidden('#engineNav'));
    assert(await page.evaluate(()=>isSecureContext));
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active);
    console.log('Paired, service worker active');
    const manifest=await page.evaluate(()=>fetch('/manifest.webmanifest').then(r=>r.json()));
    assert.equal(manifest.display,'standalone');
    await page.click('#start');
    await page.waitForSelector('#auto:enabled');
    const id=await page.evaluate(()=>sid);
    await page.click('#auto');
    await page.waitForFunction(()=>mic?.ws?.readyState===1);
    await page.evaluate(()=>{window.prevSocket=mic.ws;mic.ws.close();});
    await page.waitForFunction(()=>mic?.ws!==window.prevSocket&&mic?.ws?.readyState===1);
    await page.click('#auto');
    await page.waitForFunction(()=>!mic);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.reload();
    await page.click('#resume44');
    await page.waitForFunction(a=>sid===a&&!busy,id);
    for(const label of ['life','stats','growth','material','daily','talk']){
      await page.click('[data-page="'+label+'"]');
      await page.waitForFunction(()=>!busy);
      assert.equal(await page.evaluate(()=>error),'');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label);
    }
    await post('/forget/'+id);
    await post('/lan/revoke');
    const status=await page.evaluate(()=>fetch('/records').then(r=>r.status));
    assert.equal(status,401);
    assert.deepEqual(errors,[]);
    console.log('Mobile pairing, PWA, 375px layout, WSS reconnection, resume, revocation OK');
  }catch(e){console.error(errors);throw e;}
  finally{await browser.close();}
})();
