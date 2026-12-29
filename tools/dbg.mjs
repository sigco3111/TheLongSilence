import { chromium } from 'playwright';
const URL = process.argv[2];
const b = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--hide-scrollbars'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('[pageerror]', e.message));
p.on('console', m => console.log('[console.'+m.type()+']', m.text().slice(0,200)));
p.on('requestfailed', r => console.log('[reqfail]', r.url().slice(0,120), r.failure()?.errorText));
await p.goto(URL, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(25000);
const dom = await p.evaluate(() => ({
  boot: document.getElementById('boot')?.style.display,
  start: document.getElementById('bootStart') ? {hidden: document.getElementById('bootStart').hidden, text: document.getElementById('bootStart').textContent.slice(0,40)} : null,
  body: document.body.innerText.slice(0,200),
  game: !!window.__game,
}));
console.log(JSON.stringify(dom, null, 1));
await p.screenshot({ path: '/downloads/tls-shots/dbg.png' });
await b.close();
