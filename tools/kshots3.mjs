import { chromium } from 'playwright';
import fs from 'node:fs';
const URL = process.env.GAME_URL || 'http://localhost:4174/?q=low&ao=0';
const OUT = '/downloads/tls-shots';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => log('[pageerror]', e.message));
await page.goto(URL, { waitUntil: 'domcontentloaded' });
log('loaded');
await page.waitForFunction(() => { const b = document.getElementById('bootStart'); return b && !b.hidden; }, null, { timeout: 900000 });
await page.evaluate(() => document.getElementById('bootStart').click());
await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 900000 });
log('started');
await page.waitForTimeout(4000);
async function shot(name, code, settle = 8000) {
  try {
    log('start', name);
    await page.evaluate(`(()=>{ const g = window.__game; ${code} })()`);
    await page.waitForTimeout(settle);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 240000 });
    log('shot', name);
  } catch (e) { log('FAILED', name, String(e.message || e).split('\n')[0]); }
}
await shot('01-helm', `
  try { g.codex.hide(); g.holoMap.close(); } catch (e) {}
  g.mode = 'pilot';
  g.pose({ kind: 'gas', dist: 2.1, phase: 68, elev: 9, frame: 1.5, throttle: 0.28 });
  const st = g.interior.stations.find(x => x.id === 'seat');
  g.player.mode = 'walk'; g.player.sit(st); g.player._t = 1; g.player.mode = 'seated';
  g.player.yaw = st.seatYaw; g.player.pitch = -0.06;
  g.player.freeLook = true; g.input.keys.add('look');
`, 9000);
await shot('02-orbit', `
  g.player.freeLook = false; g.input.keys.delete('look');
  g.mode = 'exterior';
  g.pose({ kind: 'terran', dist: 2.4, phase: 62, elev: 8, frame: 2.2 });
`, 9000);
await shot('03-surface', `
  g.mode = 'exterior';
  g.pose({ kind: 'terran', dist: 2.25, phase: 62, elev: 8 });
  g.land(g.target, { now: true });
  if (g.director) g.director.stop();
`, 14000);
await shot('06-archive', `
  try { g.codex.hide(); g.holoMap.close(); } catch (e) {}
  g.mode = 'walk'; g.player.mode = 'walk';
  g.player.pos.set(-0.8, 0, 0.95); g.player.yaw = -Math.PI / 2; g.player.pitch = 0.02;
  g.player.vel.set(0, 0, 0);
`, 9000);
log('DONE');
await browser.close();
