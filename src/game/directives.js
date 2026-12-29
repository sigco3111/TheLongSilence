/* ============================================================================
   Directives.

   The complaint that a sandbox is "boring" is almost always a complaint that
   nothing tells you what the next interesting thing is. So there is always
   exactly one active directive; it names a concrete next action, it is visible
   on the dashboard, and completing it pays out something you can see: a Canto,
   a recovered log, or a measurable upgrade to the ship.

   The chain also doubles as the tutorial — the first four steps happen to teach
   sitting, targeting, scanning and folding without ever saying "tutorial".
   ========================================================================== */

export const UPGRADES = {
  scanner: { label: '스캐너 이득', apply: (g) => { g.ship.scanRate *= 1.35; } },
  drive: { label: '폴드 재충전', apply: (g) => { g.ship.foldRegen *= 1.6; } },
  thrust: { label: '추력', apply: (g) => { g.ship.maxSpeed *= 1.22; } },
  hull: { label: '선체 장갑', apply: (g) => { g.ship.hullMax = 1.0; g.ship.hull = 1.0; } },
  range: { label: '센서 범위', apply: (g) => { g.scanRangeMul *= 1.4; } },
};

function bodiesScannedHere(g) {
  return g.bodies.filter((b) => b.scanned && b.kind !== 'anomaly').length;
}

export const CHAIN = [
  {
    id: 'helm',
    short: '조타석에 앉기',
    full: '조타석에 앉기',
    hint: '조종석은 복도를 지나 앞쪽에 있습니다.',
    check: (g) => g.mode === 'pilot',
    onDone: (g) => {
      g.hud.narrate('드라이브는 예열됐고 스캐너는 그대 것입니다. 무언가 찾아오십시오, 시커.',
        '연구소 중계');
    },
  },
  {
    id: 'firstScan',
    short: '아무 세계나 스캔',
    full: '세계 조사',
    hint: '천체를 조준선에 두고 F를 누르고 계십시오.',
    check: (g) => bodiesScannedHere(g) >= 1,
    onDone: (g) => {
      g.hud.narrate('기록했습니다. 목록에 올리는 천체마다 콰이어가 간 곳이 좁혀집니다.',
        '연구소 중계');
      g.grantUpgrade('scanner');
    },
  },
  {
    id: 'survey3',
    short: '이 항성계의 천체 3개 조사',
    full: '천체 셋 조사',
    hint: 'T로 목표를 잡고 G로 접근하고 F로 스캔하십시오.',
    total: 3,
    progress: (g) => bodiesScannedHere(g),
    check: (g) => bodiesScannedHere(g) >= 3,
    onDone: (g) => {
      g.revealResonator();
      g.hud.narrate('삼각측량이 맞았습니다. 이 항성계에 공명기가 있습니다. 방위를 표시했습니다.',
        '연구소 중계');
      g.grantUpgrade('range');
    },
  },
  {
    id: 'resonator',
    short: '공명기로 접근',
    full: '공명 조사',
    hint: '전술판에 표시했습니다. 스캔하십시오.',
    check: (g) => g.cantos.length >= 1,
    onDone: (g) => { g.grantUpgrade('drive'); },
  },
  {
    id: 'chamber',
    short: '칸토를 공명실에 안치',
    full: '공명실로 귀환',
    hint: '조타석에서 일어나 뒤쪽으로 가십시오.',
    check: (g) => g.chamberVisits >= 1,
    onDone: (g) => {
      g.hud.narrate('일곱 중 하나입니다. 공명실이 나머지 형체를 기억합니다.',
        '펠 시커');
      g.grantUpgrade('thrust');
    },
  },
  {
    id: 'fold',
    short: '다른 항성계로 폴드',
    full: '새 항성계 도색',
    hint: '거주 구역의 항법 탁자를 사용하십시오.',
    check: (g) => g.galaxy.filter((s) => s.visited).length >= 2,
    onDone: (g) => {
      g.hud.narrate('침묵의 모든 항성계가 기록의 일부를 지니고 있습니다. 계속하십시오.',
        '연구소 중계');
    },
  },
];

/** After the scripted chain, directives are generated from the world state. */
function proceduralDirective(g) {
  const res = g.anomalies.find((a) => a.anomalyType === 'resonator' && !a.scanned);
  if (res && g.resonatorRevealed) {
    return { id: 'res:' + res.id, short: `Attune ${res.name}`, full: '공명기 조율', hint: '스캔하십시오.' };
  }
  const unscanned = g.bodies.filter((b) => !b.scanned && b.kind !== 'anomaly').length;
  if (unscanned > 0 && bodiesScannedHere(g) < 3) {
    return {
      id: 'survey:' + g.currentSystemId,
      short: `Survey this system`,
      full: '조사 계속',
      hint: '천체 셋이면 이곳의 공명기가 드러납니다.',
      total: 3, done: bodiesScannedHere(g),
    };
  }
  const sig = g.anomalies.find((a) => !a.scanned);
  if (sig) {
    return { id: 'sig:' + sig.id, short: `Investigate ${sig.name}`, full: '미확인 신호', hint: '스캔하십시오.' };
  }
  const next = g.galaxy.find((s) => !s.visited);
  if (next) {
    return {
      id: 'jump:' + next.id,
      short: `Fold to ${next.designation}`,
      full: '새 항성계 도색',
      hint: '항법 탁자를 사용하십시오.',
    };
  }
  return { id: 'done', short: '공명기 일곱 기 모두 조율', full: '아페르투라', hint: '' };
}

export class Directives {
  constructor(game) {
    this.game = game;
    this.index = 0;
    this.current = null;
    this._announced = null;
  }

  update() {
    const g = this.game;
    let step = CHAIN[this.index];

    if (step && step.check(g)) {
      this.index++;
      step.onDone?.(g);
      g.hud.log(`DIRECTIVE COMPLETE · ${step.full}`, 'ok');
      g.audio.ping('objective');
      step = CHAIN[this.index];
    }

    const src = step || proceduralDirective(g);
    const done = step
      ? (step.progress ? step.progress(g) : 0)
      : (src.done || 0);

    this.current = {
      id: src.id,
      short: src.short,
      full: src.full,
      hint: src.hint,
      total: src.total || 1,
      done: Math.min(done, src.total || 1),
    };
    g.directive = this.current;

    if (this._announced !== this.current.id) {
      this._announced = this.current.id;
      g.hud.log(`DIRECTIVE · ${this.current.short}`, 'hi');
    }
  }
}
