import puppeteer from 'puppeteer-core';import fs from 'fs';
// node shot.mjs url out.jpg "js expr" w h
const [,,url,out,js,w='960',h='540']=process.argv;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--window-size=${w},${h}`],protocolTimeout:900000});
const p=await b.newPage();await p.setViewport({width:+w,height:+h});p.on('console',m=>console.log('['+m.type()+']',m.text().slice(0,1500)));p.on('pageerror',e=>console.log('[pageerror]',String(e.stack||e).slice(0,900)));
await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction('window.ready',{timeout:240000});
const list=js.split('|||');for(let i=0;i<list.length;i++){const t=Date.now();const r=await p.evaluate(`(async()=>{${list[i]}})()`);console.log('ret',r,(Date.now()-t)/1000+'s');const d=await p.evaluate(()=>{const c=document.querySelector('canvas');return c.__snap||null;});const o=out.replace('.jpg',list.length>1?`_${i}.jpg`:'.jpg');if(d)fs.writeFileSync(o,Buffer.from(d.split(',')[1],'base64'));else await p.screenshot({path:o,type:'jpeg',quality:88});}
await b.close();
