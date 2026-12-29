// Capture gameplay stills from the built bundle under software WebGL.
// Detached run: logs progress to /tmp/cap.log, writes PNGs to /downloads/tls-shots.
import { chromium } from 'playwright';
import fs from 'node:fs';

const URL = process.env.GAME_URL || 'http://localhost:4173/?q=low&ao=0';
const OUT = '/downloads/tls-shots';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));

const t0 = Date.now();
await page.goto(URL, { waitUntil: 'domcontentloaded' });
log('loaded');
await page.waitForFunction(() => { const b = document.getElementById('bootStart'); return b && !b.hidden; }, null, { timeout: 900000 });
log('boot overlay ready', ((Date.now() - t0) / 1000).toFixed(0) + 's');
await page.evaluate(() => document.getElementById('bootStart').click());
await page.waitForFunction(() => window.__game && window.__game.started, null, { timeout: 900000 });
log('started', ((Date.now() - t0) / 1000).toFixed(0) + 's');
await page.waitForTimeout(6000);
log('quality', await page.evaluate(() => window.__game.quality));

async function shot(name, code, settle = 6000) {
  try {
    log('start', name);
    await page.evaluate(`(()=>{ const g = window.__game; ${code} })()`);
    await page.waitForTimeout(settle);
    const st = await page.evaluate(() => ({
      fps: Math.round(window.__game.engine.fps),
      mode: window.__game.mode,
      pmode: window.__game.player.mode,
    }));
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 240000 });
    log('shot', name, JSON.stringify(st));
  } catch (e) {
    log('shot FAILED', name, String(e.message || e).split('\n')[0]);
  }
}

// 1) at the helm, a gas giant filling the canopy
await shot('01-helm', `
  try { g.codex.hide(); } catch (e) {}
  try { g.holoMap.close(); } catch (e) {}
  g.mode = 'pilot';
  g.pose({ kind: 'gas', dist: 2.1, phase: 68, elev: 9, frame: 1.5, throttle: 0.28 });
  const st = g.interior.stations.find(x => x.id === 'seat');
  g.player.mode = 'walk'; g.player.sit(st); g.player._t = 1; g.player.mode = 'seated';
  g.player.yaw = st.seatYaw; g.player.pitch = -0.06;
  g.player.freeLook = true; g.input.keys.add('look');
`, 8000);

// 2) outside the hull, orbiting a living world
// await shot('02-orbit', `
  g.player.freeLook = false; g.input.keys.delete('look');
  g.mode = 'exterior';
  g.pose({ kind: 'terran', dist: 2.4, phase: 62, elev: 8, frame: 2.2 });
`, 8000);

// 3) down on that world
// await shot('03-surface', `
  g.mode = 'exterior';
  g.pose({ kind: 'terran', dist: 2.25, phase: 62, elev: 8 });
  g.land(g.target, { now: true });
  if (g.director) g.director.stop();
`, 12000);

// await shot('03b-foot', `
  g.setSunElevation(0.30);
  if (g.landed && !g.landed.onFoot) { try { g.disembark(); } catch (e) {} }
  g.player.pos.set(190, 0, 215);
  g.player.yaw = Math.atan2(190, 215) - 0.60;
  g.player.pitch = -0.09;
  g.player.groundY = g.player.groundHeight(190, 215);
`, 8000);

// 4) the star chart
await shot('04-starmap', `
  try { g.codex.hide(); } catch (e) {}
  g.mode = 'walk'; g.player.mode = 'walk';
  g.player.pos.set(0, 0, 1.5); g.player.yaw = 0; g.player.pitch = -0.25;
  g.holoMap.show();
`, 8000);

// 5) inside the cabin
// await shot('05-cabin', `
  try { g.holoMap.close(); g.holoMap._k = 0; g._mapK = 0; } catch (e) {}
  g.mode = 'walk'; g.player.mode = 'walk';
  g.player.pos.set(0, 0, 4.3); g.player.yaw = Math.PI / 2; g.player.pitch = 0.0;
`, 5000);

if (errs.length) log('errors', [...new Set(errs)].slice(0, 8).join(' | '));
log('DONE');
await browser.close();
