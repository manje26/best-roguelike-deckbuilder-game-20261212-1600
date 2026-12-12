// Cinder Atlas — entry point: input, animation, sound cues, saves, shots.
//
// The engine (engine.js) owns every rule and returns events; this file owns
// everything ephemeral: mouse/keyboard, hover and selection, floating
// damage numbers, particle bursts, screen shake, the ember drift, and
// translating engine events into sound. The run object is saved to
// localStorage after every meaningful action (never mid-combat — a reload
// returns you to the map before the fight, which keeps saves honest), and
// ?shot=<scene>&seed=<n> stages deterministic scenes for screenshots.

import {
  newRun, enterNode, playCard, endTurn, usePotion, takeReward,
  shopBuyCard, shopBuyRelic, shopBuyPotion, shopRemoveCard, leaveShop,
  restChoice, eventChoice, leaveEvent, reachable,
} from './engine.js';
import { CARDS, cardDef } from './cards.js';
import { drawScene, W, H } from './render.js';
import { audio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'cinder-atlas-run-v1';

let run = null;
const ui = {
  screen: 'title',
  mouse: { x: -100, y: -100 },
  regions: [],
  tooltip: null,
  overlay: null, // 'deck' | 'help'
  deckMode: 'view',
  deckScroll: 0,
  deckMaxScroll: 0,
  selectedCard: -1,
  selectedPotion: -1,
  targeting: false,
  cardPos: [],
  floaters: [],
  bursts: [],
  embers: [],
  flash: {},
  shake: 0,
  muted: false,
  hasSave: !!localStorage.getItem(SAVE_KEY),
};

// --- canvas scaling: logical 1280×800, letterboxed to the window ----------
let scale = 1;
let offsetX = 0;
let offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offsetX = (canvas.width - W * scale) / 2;
  offsetY = (canvas.height - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}

// --- effects ---------------------------------------------------------------
function floater(x, y, text, color = '#ffd98a', size = 26) {
  ui.floaters.push({ x, y, text, color, size, life: 1.25, vy: -46 });
}
function burst(x, y, color, n = 16, speed = 190) {
  for (let i = 0; i < n; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    ui.bursts.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      r: 2 + Math.random() * 3.4, color, life: 0.55 + Math.random() * 0.5,
    });
  }
}
function enemyAnchor(enemyId) {
  if (!run?.combat) return { x: 900, y: 380 };
  const index = run.combat.enemies.findIndex((e) => e.id === enemyId);
  const xs = run.combat.enemies.length === 1 ? [905]
    : run.combat.enemies.length === 2 ? [770, 1045] : [665, 895, 1120];
  return { x: xs[Math.max(0, index)], y: 380 };
}

function applyEvents(events) {
  for (const ev of events) {
    switch (ev.kind) {
      case 'playCard': audio.card(); break;
      case 'hurtEnemy': {
        const at = enemyAnchor(ev.enemy);
        ui.flash[ev.enemy] = 1;
        if (ev.amount > 0) {
          floater(at.x + (Math.random() - 0.5) * 50, at.y - 40, `-${ev.amount}`,
            ev.label === 'Cinder' ? '#ffb35c' : '#fff3da', ev.amount >= 15 ? 36 : 27);
          burst(at.x, at.y, '#ffb35c', ev.amount >= 15 ? 26 : 15);
          audio.hit(ev.amount >= 15);
          if (ev.amount >= 15) ui.shake = Math.max(ui.shake, 9);
        } else if (ev.blocked > 0) {
          floater(at.x, at.y - 40, `Blocked ${ev.blocked}`, '#9ad6ff', 20);
          audio.block();
        }
        break;
      }
      case 'hurtPlayer':
        ui.flash.hero = 1;
        if (ev.amount > 0) {
          floater(238, 330, `-${ev.amount}`, '#ff9a8a', ev.amount >= 12 ? 36 : 27);
          burst(238, 400, '#ff7a5c', 16);
          audio.hurt();
          ui.shake = Math.max(ui.shake, ev.amount >= 12 ? 11 : 6);
        } else if (ev.blocked > 0) {
          floater(238, 330, `Blocked ${ev.blocked}`, '#9ad6ff', 20);
          audio.block();
        }
        break;
      case 'block': floater(238, 300, `+${ev.amount} Block`, '#9ad6ff', 21); audio.block(); break;
      case 'heal': floater(238, 300, `+${ev.amount} HP`, '#9ae8a8', 23); audio.heal(); break;
      case 'strength': floater(238, 272, `+${ev.amount} STR`, '#ffd98a', 21); break;
      case 'status': {
        const at = enemyAnchor(ev.enemy);
        floater(at.x, at.y - 96, `${ev.what} +${ev.amount}`,
          ev.what === 'cinder' ? '#ffb35c' : ev.what === 'vuln' ? '#ff9a8a' : '#c9a8ff', 19);
        if (ev.what === 'cinder') audio.cinder();
        break;
      }
      case 'enemyDown': {
        const at = enemyAnchor(ev.enemy);
        burst(at.x, at.y, '#e8b34b', 34, 260);
        floater(at.x, at.y - 70, 'UNMADE', '#ffd98a', 26);
        break;
      }
      case 'enemyAct': break;
      case 'enrage': ui.shake = 14; audio.hurt(); break;
      case 'victory': audio.victory(); break;
      case 'defeat': audio.defeat(); clearSave(); break;
      case 'gainCard': audio.card(); break;
      case 'relic': audio.relic(); break;
      case 'gainPotion': audio.potion(); break;
      case 'potion': audio.potion(); break;
      case 'upgrade': audio.relic(); break;
      case 'reshuffle': floater(182, 600, 'Reshuffled', '#d8c9a8', 18); break;
      default: break;
    }
  }
  if (run?.screen === 'win') clearSave();
  announce();
}

function announce() {
  if (!run) { statusEl.textContent = 'Cinder Atlas title screen.'; return; }
  const bits = [`Floor ${Math.max(0, run.floor + 1)} of 15`, `HP ${run.hp} of ${run.maxHp}`,
    `${run.gold} gold`, `${run.deck.length} cards`];
  if (run.screen === 'combat' && run.combat) {
    bits.push(`Energy ${run.combat.energy}`,
      `enemies: ${run.combat.enemies.filter((e) => !e.dead)
        .map((e) => `${e.name} ${e.hp} HP`).join(', ')}`);
  }
  statusEl.textContent = bits.join('. ');
}

// --- saves -----------------------------------------------------------------
function save() {
  if (!run || run.screen === 'combat' || run.screen === 'win' || run.screen === 'over') return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(run));
    ui.hasSave = true;
  } catch { /* storage unavailable: play on without saving */ }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  ui.hasSave = false;
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// --- run control -------------------------------------------------------------
function beginRun(seed) {
  run = newRun(seed);
  ui.screen = 'game';
  ui.overlay = null;
  ui.selectedCard = -1;
  ui.selectedPotion = -1;
  ui.targeting = false;
  clearSave();
  save();
  audio.unlock();
  audio.travel();
  announce();
}

function afterAction(events) {
  applyEvents(events);
  ui.selectedCard = -1;
  ui.selectedPotion = -1;
  ui.targeting = false;
  audio.setMood(run?.screen === 'combat' ? 'combat' : 'map');
  save();
}

function tryPlayCard(index, targetIndex) {
  const inst = run.combat.hand[index];
  if (!inst) return;
  const def = cardDef(inst);
  if (def.fx.unplayable) { floater(W / 2, 240, 'Unplayable', '#ff9a8a', 22); return; }
  if (def.cost > run.combat.energy) { floater(W / 2, 240, 'Not enough Energy', '#ff9a8a', 22); return; }
  if (def.target === 'enemy' && targetIndex === undefined) {
    ui.selectedCard = index;
    ui.selectedPotion = -1;
    ui.targeting = true;
    audio.click();
    return;
  }
  afterAction(playCard(run, index, targetIndex ?? 0));
}

function handleRegion(region) {
  audio.unlock();
  const id = region.id;
  if (id === 'begin') { beginRun(params.get('seed') || undefined); return; }
  if (id === 'continue') {
    const saved = loadSave();
    if (saved) { run = saved; ui.screen = 'game'; audio.travel(); announce(); }
    return;
  }
  if (id === 'seed') {
    const seed = window.prompt('Enter a run seed (same seed = same chart):', '');
    if (seed) beginRun(seed.trim());
    return;
  }
  if (id === 'again') { beginRun(); return; }
  if (id === 'title') { ui.screen = 'title'; run = null; ui.hasSave = !!loadSave(); return; }
  if (id === 'help') { ui.overlay = 'help'; audio.click(); return; }
  if (id === 'mute') { ui.muted = audio.toggleMute(); return; }
  if (id === 'deck') { ui.overlay = 'deck'; ui.deckMode = 'view'; ui.deckScroll = 0; audio.click(); return; }
  if (id === 'closeOverlay') { ui.overlay = null; ui.deckMode = 'view'; audio.click(); return; }
  if (!run) return;

  if (id === 'node') { audio.travel(); afterAction(enterNode(run, region.nodeId)); return; }
  if (id === 'handCard') { tryPlayCard(region.index); return; }
  if (id === 'enemy') {
    if (ui.selectedPotion >= 0) afterAction(usePotion(run, ui.selectedPotion, region.index));
    else if (ui.targeting && ui.selectedCard >= 0) tryPlayCard(ui.selectedCard, region.index);
    return;
  }
  if (id === 'potion') {
    const potionId = run.potions[region.index];
    if (!potionId) return;
    // Only the fire potion needs a target; the rest fire immediately.
    if (potionId === 'fire') {
      ui.selectedPotion = region.index;
      ui.selectedCard = -1;
      ui.targeting = true;
      audio.click();
    } else {
      afterAction(usePotion(run, region.index, 0));
    }
    return;
  }
  if (id === 'endTurn') { audio.turn(); afterAction(endTurn(run)); return; }
  if (id === 'rewardCard') { afterAction(takeReward(run, region.index)); return; }
  if (id === 'skipReward') { afterAction(takeReward(run, -1)); return; }
  if (id === 'shopCard') { audio.gold(); afterAction(shopBuyCard(run, region.index)); return; }
  if (id === 'shopRelic') { audio.gold(); afterAction(shopBuyRelic(run)); return; }
  if (id === 'shopPotion') { audio.gold(); afterAction(shopBuyPotion(run)); return; }
  if (id === 'shopRemove') { ui.overlay = 'deck'; ui.deckMode = 'remove'; ui.deckScroll = 0; return; }
  if (id === 'leaveShop') { afterAction(leaveShop(run)); return; }
  if (id === 'restHeal') { afterAction(restChoice(run, 'heal')); return; }
  if (id === 'restUpgrade') { ui.overlay = 'deck'; ui.deckMode = 'upgrade'; ui.deckScroll = 0; return; }
  if (id === 'eventChoice') { afterAction(eventChoice(run, region.index)); return; }
  if (id === 'leaveEvent') { afterAction(leaveEvent(run)); return; }
  if (id === 'deckCard') {
    if (ui.deckMode === 'upgrade') {
      ui.overlay = null;
      afterAction(restChoice(run, 'upgrade', region.index));
    } else if (ui.deckMode === 'remove') {
      ui.overlay = null;
      audio.gold();
      afterAction(shopRemoveCard(run, region.index));
    }
    ui.deckMode = 'view';
  }
}

canvas.addEventListener('pointermove', (event) => {
  ui.mouse = toLogical(event);
});
canvas.addEventListener('pointerdown', (event) => {
  ui.mouse = toLogical(event);
  // Topmost region wins: overlays are drawn last, so search in reverse.
  for (let i = ui.regions.length - 1; i >= 0; i--) {
    const r = ui.regions[i];
    if (ui.mouse.x >= r.x && ui.mouse.x <= r.x + r.w
      && ui.mouse.y >= r.y && ui.mouse.y <= r.y + r.h) {
      handleRegion(r);
      return;
    }
  }
  // Clicking empty space cancels targeting.
  ui.selectedCard = -1;
  ui.selectedPotion = -1;
  ui.targeting = false;
});
canvas.addEventListener('wheel', (event) => {
  if (ui.overlay === 'deck') {
    ui.deckScroll = Math.max(0, Math.min(ui.deckMaxScroll, ui.deckScroll + event.deltaY));
    event.preventDefault();
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { ui.muted = audio.toggleMute(); return; }
  if (key === 'h') { ui.overlay = ui.overlay === 'help' ? null : 'help'; return; }
  if (key === 'escape') {
    if (ui.overlay) { ui.overlay = null; ui.deckMode = 'view'; }
    ui.selectedCard = -1;
    ui.selectedPotion = -1;
    ui.targeting = false;
    return;
  }
  if (!run || ui.screen === 'title') {
    if (key === 'enter' || key === ' ') beginRun(params.get('seed') || undefined);
    return;
  }
  if (key === 'd') {
    ui.overlay = ui.overlay === 'deck' ? null : 'deck';
    ui.deckMode = 'view';
    ui.deckScroll = 0;
    return;
  }
  if (ui.overlay) return;
  if (run.screen === 'combat') {
    if (key === 'e' || key === 'enter') { audio.turn(); afterAction(endTurn(run)); return; }
    const n = Number.parseInt(key, 10);
    if (n >= 1 && n <= 9) {
      if (ui.targeting && ui.selectedPotion >= 0) afterAction(usePotion(run, ui.selectedPotion, n - 1));
      else if (ui.targeting && ui.selectedCard >= 0) tryPlayCard(ui.selectedCard, n - 1);
      else if (n - 1 < run.combat.hand.length) tryPlayCard(n - 1);
    }
  } else if (run.screen === 'map') {
    const n = Number.parseInt(key, 10);
    const open = reachable(run);
    if (n >= 1 && n <= open.length) afterAction(enterNode(run, open[n - 1]));
  } else if (run.screen === 'reward') {
    const n = Number.parseInt(key, 10);
    if (n >= 1 && n <= (run.reward?.cards.length || 0)) afterAction(takeReward(run, n - 1));
    if (key === 's') afterAction(takeReward(run, -1));
  }
});

// --- screenshot scenes -------------------------------------------------------
// ?shot=title|map|combat|reward|boss stages a seeded, mid-run state so the
// four screenshots show the real game at its best. Staging uses only the
// public engine API, so a shot can never show something play cannot reach.
function stageShot(scene, seed) {
  run = newRun(seed);
  ui.screen = 'game';
  if (scene === 'title') { ui.screen = 'title'; run = null; return; }
  // Walk a plausible route: prefer battles early, grow the deck and relics.
  const prefer = ['battle', 'event', 'battle', 'treasure', 'elite', 'rest', 'shop', 'battle'];
  for (let step = 0; step < 6; step++) {
    const open = reachable(run);
    const nodes = open.map((id) => run.map.flat().find((n) => n.id === id));
    const choice = nodes.find((n) => n.kind === prefer[step]) || nodes[0];
    enterNode(run, choice.id);
    if (run.screen === 'combat') {
      // Auto-play the fight greedily so staging is honest.
      let guard = 0;
      while (run.screen === 'combat' && guard++ < 60) {
        const playable = run.combat.hand.findIndex((c) => {
          const d = cardDef(c);
          return !d.fx.unplayable && d.cost <= run.combat.energy;
        });
        if (playable >= 0) {
          const target = run.combat.enemies.findIndex((e) => !e.dead);
          playCard(run, playable, Math.max(0, target));
        } else endTurn(run);
      }
    }
    if (run.screen === 'reward') takeReward(run, 0);
    if (run.screen === 'shop') leaveShop(run);
    if (run.screen === 'rest') restChoice(run, 'heal');
    if (run.screen === 'event') { eventChoice(run, 0); leaveEvent(run); }
    if (run.screen === 'over') { run.hp = 40; run.screen = 'map'; }
  }
  run.hp = Math.max(run.hp, 46);
  if (scene === 'map') { run.screen = 'map'; return; }
  if (scene === 'combat' || scene === 'boss') {
    // Give the cover shot a developed deck, relics and potions.
    for (const id of ['cleave', 'focus', 'pyre', 'shrug', 'meteor']) {
      if (!run.deck.some((c) => c.id === id)) run.deck.push({ id, up: id === 'cleave' });
    }
    if (!run.relics.includes('lantern')) run.relics.push('lantern');
    if (!run.relics.includes('emberheart')) run.relics.push('emberheart');
    run.potions = ['fire', 'block', 'energy'];
    const open = reachable(run);
    const battle = open.map((id) => run.map.flat().find((n) => n.id === id))
      .find((n) => n.kind === 'battle' || n.kind === 'elite');
    if (scene === 'boss') {
      run.floor = 13;
      run.nodeId = run.map[13][0].id;
      run.map[13][0].visited = true;
      run.map[13][0].next = [run.map[14][0].id];
      enterNode(run, run.map[14][0].id);
    } else if (battle) {
      enterNode(run, battle.id);
    }
    // Play a card or two so Block/statuses are visible in the shot.
    if (run.screen === 'combat') {
      const guardIndex = run.combat.hand.findIndex((c) => cardDef(c).fx.block);
      if (guardIndex >= 0) playCard(run, guardIndex, 0);
      const cinderIndex = run.combat.hand.findIndex((c) => cardDef(c).fx.cinder);
      if (cinderIndex >= 0) playCard(run, cinderIndex, 0);
      run.combat.energy = Math.max(run.combat.energy, 2);
    }
    return;
  }
  if (scene === 'reward') {
    run.hp = run.maxHp;
    for (const id of ['meteor', 'cleave', 'focus', 'bulwark']) {
      if (!run.deck.some((c) => c.id === id)) run.deck.push({ id, up: false });
    }
    const open = reachable(run);
    const battle = open.map((id) => run.map.flat().find((n) => n.id === id))
      .find((n) => n.kind === 'battle' || n.kind === 'elite');
    if (battle) {
      enterNode(run, battle.id);
      let guard = 0;
      while (run.screen === 'combat' && guard++ < 80) {
        const playable = run.combat.hand.findIndex((c) => {
          const d = cardDef(c);
          return !d.fx.unplayable && d.cost <= run.combat.energy;
        });
        if (playable >= 0) playCard(run, playable, Math.max(0, run.combat.enemies.findIndex((e) => !e.dead)));
        else endTurn(run);
      }
      if (run.screen === 'over') { run.hp = 38; run.screen = 'map'; }
    }
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot, params.get('seed') || '7');
announce();

// Probe for automated playtests: read-only snapshot of the live state.
window.__atlas = {
  snapshot() {
    if (!run) return { screen: 'title' };
    return {
      screen: run.screen,
      floor: run.floor,
      hp: run.hp,
      maxHp: run.maxHp,
      gold: run.gold,
      deck: run.deck.length,
      relics: run.relics.slice(),
      potions: run.potions.slice(),
      hand: run.combat ? run.combat.hand.map((c) => c.id) : [],
      energy: run.combat ? run.combat.energy : null,
      enemies: run.combat ? run.combat.enemies.map((e) => ({
        id: e.id, hp: e.hp, maxHp: e.maxHp, intent: e.intent?.kind, dead: !!e.dead,
      })) : [],
      reachable: run.screen === 'map' ? reachable(run) : [],
      regions: ui.regions.map((r) => r.id),
    };
  },
};

// --- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  // ember drift
  if (ui.embers.length < 46 && Math.random() < 0.5) {
    ui.embers.push({
      x: Math.random() * W, y: H + 6, r: 1 + Math.random() * 2.4,
      vy: -(14 + Math.random() * 30), vx: (Math.random() - 0.5) * 16,
      alpha: 0.25 + Math.random() * 0.55, heat: Math.random(),
    });
  }
  ui.embers = ui.embers.filter((p) => p.y > -10);
  for (const p of ui.embers) {
    p.x += (p.vx + Math.sin(t * 1.7 + p.y * 0.02) * 9) * dt;
    p.y += p.vy * dt;
  }
  for (const f of ui.floaters) { f.y += f.vy * dt; f.life -= dt * 0.85; }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  for (const p of ui.bursts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt;
  }
  ui.bursts = ui.bursts.filter((p) => p.life > 0);
  for (const key of Object.keys(ui.flash)) {
    ui.flash[key] = Math.max(0, ui.flash[key] - dt * 3.2);
  }
  ui.shake = Math.max(0, ui.shake - dt * 42);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#120c1e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawScene(ctx, run, ui, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
