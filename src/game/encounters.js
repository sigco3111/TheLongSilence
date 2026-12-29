import * as THREE from 'three';

/* ============================================================================
   Encounters.

   The traffic exists whether or not you talk to it, which is the point: this
   module adds no entities and moves nothing. It watches distances, and when the
   Pale Seeker gets close enough to something crewed, that something says
   whatever a ship of its trade would say to a survey vessel it did not expect.

   Two rules keep it from becoming noise:

   **Hail once, ever.** A ship that greets you every time you pass turns the one
   inhabited thing in the system into a vending machine. Each contact has
   exactly one line, and once it is spent the ship goes quiet for good.

   **Say something only they could say.** A hauler talks about mass and margins,
   a patrol about your registration, a salvager about what it is cutting up. The
   Choir motes do not talk at all — the silence *is* the content, and nothing
   would spend it faster than giving them dialogue.
   ========================================================================== */

const _v = new THREE.Vector3();

/** How close, in ship lengths, a contact has to be before it notices you. */
const HAIL_RANGE = 900;

const LINES = {
  freighter: [
    ['탐사선, 당신은 내 제동 원뿔 안에 들어왔습니다. 나는 멈출 수 없습니다. 당신은 멈출 수 있습니다.', '대형 화물선'],
    ['연구소 표식이군요. 지도 만드는 이가 오기엔 먼 곳입니다.', '대형 화물선'],
    ['아무도 필요로 하지 않는 것 900톤입니다. 지난 항해와 같습니다.', '대형 화물선'],
    ['우리는 항로에 불을 밝혀 두지. 안전하게 지켜 주는 사람은 없어. 명심하시오.', '대형 화물선'],
  ],
  courier: [
    ['정시 운행 중인 파발선입니다. 따라오지 마십시오. 실을 만한 것은 없습니다.', '파발선'],
    ['당신이 펠 시커군요. 게이트에서 이야기 많이 들었습니다.', '파발선'],
    ['여기서 찾는 것이 무엇이든, 우리가 오기 전에 이미 떠났습니다.', '파발선'],
  ],
  tug: [
    ['작업 중입니다. 추진 흐름을 내 케이블에 붙이지 마십시오.', '정비선'],
    ['지난달에 선체 하나를 찾았는데 컵에 커피가 그대로 있었습니다. 사만 년인데요.', '정비선'],
    ['공명기 근처에 갈 거라면 아무것도 만지지 마십시오. 지난번에 만진 사람에게 물어보십시오.', '정비선'],
  ],
  patrol: [
    ['펠 시커, 연구소 감시선입니다. 등록 확인. 계속하십시오.', '연구소 초계선'],
    ['이 항성계에서 움직이는 모든 것을 기록합니다. 오늘은 당신과 화물선 넷입니다.', '연구소 초계선'],
    ['지도에 올리고, 스캔하십시오. 다만 우리에게 먼저 알리지 않고 조율하지는 마십시오.', '연구소 초계선'],
  ],
  drone: [
    ['<자동 조사 드론 · 반송음만>', '교신'],
    ['<텔레메트리 버스트 · 4.2 Mb · 비암호 · 광물 조사>', '교신'],
  ],
  station: [
    ['펠 시커, 외곽 정박석을 쓰십시오. 정비선 통행을 조심하십시오.', '교통 관제'],
    ['어서 오십시오, 시커. 승선 인원 만 천 명, 모두가 소식을 기다립니다.', '교통 관제'],
  ],
};

export class Encounters {
  constructor(game) {
    this.game = game;
    this.spoken = new Set();
    this._cool = 0;
  }

  onSystemChange() { this.spoken.clear(); this._cool = 3; }

  update(dt) {
    const g = this.game;
    if (!g.fleet || g.landed) return;
    // one hail at a time, with a long beat after each
    this._cool = Math.max(0, this._cool - dt);
    if (this._cool > 0) return;

    const shipPos = g.ship.absPos;

    for (const c of g.fleet.craft) {
      if (c.hailed || c.faction === 'choir') continue;
      const range = c.length * HAIL_RANGE;
      if (_v.copy(c.absPos).sub(shipPos).lengthSq() > range * range) continue;
      c.hailed = true;
      this._speak(LINES[c.kind], c.name);
      return;
    }

    for (const st of g.stations || []) {
      if (st.hailed) continue;
      const range = st.built.radius * 5.0;
      if (_v.copy(st.absPos).sub(shipPos).lengthSq() > range * range) continue;
      st.hailed = true;
      this._speak(LINES.station, st.name);
      return;
    }

    // The Choir answer differently, and only once per system.
    const mote = g.fleet.craft.find((c) => c.faction === 'choir' && !c.hailed);
    if (mote && _v.copy(mote.absPos).sub(shipPos).lengthSq() < (mote.length * 600) ** 2) {
      mote.hailed = true;
      g.hud.narrate('응답이 없다. 아주 조금, 당신을 시야에 두도록 침로를 바꾼다.',
        '미확인 접촉체');
      g.audio.ping('resonate');
      this._cool = 14;
    }
  }

  _speak(pool, who) {
    if (!pool || !pool.length) return;
    const g = this.game;
    // deterministic per system, so a given contact always says the same thing
    const i = Math.abs(hash(who + g.currentSystemId)) % pool.length;
    const [line, tag] = pool[i];
    g.hud.narrate(line, tag);
    g.hud.log(`HAIL · ${who}`, 'ok');
    g.audio.ping('ui');
    this._cool = 12;
  }
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h | 0;
}
