import { chromium } from 'playwright';
import fs from 'node:fs';
const URL = process.env.GAME_URL || 'http://localhost:4173/?q=low&ao=0';
const OUT = '/downloads/tls-shots';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => log('[pageerror]', e.message));

await page.goto(URL, { waitUntil: 'domcontentloaded' });
log('loaded');
await page.waitForFunction(() => { const b = document.getElementById('bootStart'); return b && !b.hidden; }, null, { timeout: 900000 });
await page.evaluate(() => document.getElementById('bootStart').click());
await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 900000 });
log('started');
await page.waitForTimeout(4000);

async function shot(name, code, settle = 7000) {
  try {
    log('start', name);
    await page.evaluate(`(()=>{ const g = window.__game; ${code} })()`);
    await page.waitForTimeout(settle);
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 240000 });
    log('shot', name);
  } catch (e) { log('FAILED', name, String(e.message || e).split('\n')[0]); }
}

await shot('04-starmap', `
  try { g.codex.hide(); } catch (e) {}
  g.mode = 'walk'; g.player.mode = 'walk';
  g.player.pos.set(0, 0, 1.5); g.player.yaw = 0; g.player.pitch = -0.25;
  g.holoMap.show();
`, 9000);

await shot('05-helm', `
  try { g.holoMap.close(); g.holoMap._k = 0; g._mapK = 0; } catch (e) {}
  g.mode = 'pilot';
  g.pose({ kind: 'terran', dist: 2.0, phase: 62, elev: 10, frame: 1.6, throttle: 0.3 });
  const st = g.interior.stations.find(x => x.id === 'seat');
  g.player.mode = 'walk'; g.player.sit(st); g.player._t = 1; g.player.mode = 'seated';
  g.player.yaw = st.seatYaw; g.player.pitch = -0.06;
  g.player.freeLook = true; g.input.keys.add('look');
`, 8000);

log('DONE');
await browser.close();
