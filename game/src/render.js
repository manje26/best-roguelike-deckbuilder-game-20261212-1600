// Rendering for Cinder Atlas: one canvas, logical size 1280×800.
//
// The renderer is a pure function of (run, ui, time): it rebuilds the list
// of clickable regions every frame into ui.regions, and main.js hit-tests
// clicks against that list. Hover, selection, floaters, particles and
// screen-shake all live in `ui`, never in the run, so the engine state
// stays serialisable and the logic tests need no canvas.
//
// Screens: title, map, combat, reward, shop, rest, event, win, over — plus
// deck and help overlays that can sit on top of any of them. The combat
// screen is the cover shot, so it carries the genre's whole vocabulary at
// a glance: hand of cards, energy orb, draw/discard piles, enemy intents,
// Block, status chips, potions and relics.

import { CARDS, RELICS, POTIONS, cardDef } from './cards.js';
import { reachable, nodeById, previewHit, score, FLOORS } from './engine.js';
import { drawSky, drawEmbers, drawHero, drawEnemy, drawIcon, panel, rr, text, wrapText, INK, GOLD, EMBER } from './art.js';

export const W = 1280;
export const H = 800;

const RARITY_COLOR = {
  starter: '#9a8f7a', common: '#c9c2b4', uncommon: '#6fc3df', rare: '#e8b34b', status: '#8a4a4a',
};
const TYPE_COLOR = { attack: '#c65b39', skill: '#3e6fb0', power: '#7a4fa3', status: '#5a3a3a' };
const NODE_STYLE = {
  battle: { icon: 'blade', hue: 16, label: 'Battle' },
  elite: { icon: 'closing', hue: 45, label: 'Elite' },
  boss: { icon: 'heart', hue: 8, label: 'The Atlas Wyrm' },
  shop: { icon: 'coin', hue: 48, label: 'Shop' },
  rest: { icon: 'moon', hue: 220, label: 'Rest' },
  event: { icon: 'eye', hue: 275, label: 'Unknown' },
  treasure: { icon: 'gem', hue: 160, label: 'Treasure' },
};

function region(ui, id, x, y, w, h, data = {}) {
  ui.regions.push({ id, x, y, w, h, ...data });
}
function hovered(ui, x, y, w, h) {
  return ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
}

function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const hot = hovered(ui, x, y, w, h) && !opts.disabled;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (opts.disabled) { grad.addColorStop(0, '#4a4258'); grad.addColorStop(1, '#332c40'); }
  else if (opts.primary) { grad.addColorStop(0, hot ? '#f0a04c' : '#d97a3f'); grad.addColorStop(1, hot ? '#c65b39' : '#a34a2e'); }
  else { grad.addColorStop(0, hot ? '#5d4480' : '#453260'); grad.addColorStop(1, hot ? '#453260' : '#2e2145'); }
  ctx.save();
  if (hot) { ctx.shadowColor = 'rgba(255,150,80,0.55)'; ctx.shadowBlur = 14; }
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 10);
  ctx.strokeStyle = opts.disabled ? 'rgba(200,190,170,0.25)' : 'rgba(232,179,75,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    opts.disabled ? '#9a8f7a' : '#fff3da', 'center', '700');
  if (!opts.disabled) region(ui, id, x, y, w, h, opts.data);
  return hot;
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
export function drawCard(ctx, inst, x, y, w, h, opts = {}) {
  const def = cardDef(inst);
  const { dim = false, glow = false, lift = 0 } = opts;
  ctx.save();
  ctx.translate(x, y - lift);
  if (opts.rotate) { ctx.translate(w / 2, h / 2); ctx.rotate(opts.rotate); ctx.translate(-w / 2, -h / 2); }
  ctx.shadowColor = glow ? 'rgba(255,170,80,0.85)' : 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = glow ? 22 : 12;
  ctx.shadowOffsetY = 5;
  rr(ctx, 0, 0, w, h, 12);
  const frame = ctx.createLinearGradient(0, 0, 0, h);
  frame.addColorStop(0, `hsl(${def.hue},42%,${dim ? 16 : 26}%)`);
  frame.addColorStop(1, `hsl(${def.hue},48%,${dim ? 10 : 15}%)`);
  ctx.fillStyle = frame;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  rr(ctx, 0, 0, w, h, 12);
  ctx.strokeStyle = RARITY_COLOR[def.rarity];
  ctx.lineWidth = def.rarity === 'rare' ? 3 : 2;
  ctx.stroke();
  rr(ctx, 5, 5, w - 10, h - 10, 9);
  ctx.strokeStyle = 'rgba(243,229,200,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // name banner (leave room for the cost orb; shrink long names to fit)
  let nameSize = w > 160 ? 17 : 13.5;
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(def.name).width > w - 52 && nameSize > 10) {
    nameSize -= 0.5;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  ctx.fillStyle = 'rgba(16,10,26,0.55)';
  rr(ctx, 34, 7, w - 41, nameSize + 12, 6);
  ctx.fill();
  text(ctx, def.name, 34 + (w - 41) / 2, 7 + (nameSize + 12) / 2 + 1, nameSize,
    inst.up ? '#ffd98a' : INK, 'center', '700');

  // art window
  const artY = nameSize + 26;
  const artH = h * 0.34;
  const artGrad = ctx.createLinearGradient(0, artY, 0, artY + artH);
  artGrad.addColorStop(0, `hsl(${def.hue},65%,42%)`);
  artGrad.addColorStop(1, `hsl(${(def.hue + 40) % 360},70%,20%)`);
  rr(ctx, 10, artY, w - 20, artH, 8);
  ctx.fillStyle = artGrad;
  ctx.fill();
  ctx.save();
  rr(ctx, 10, artY, w - 20, artH, 8);
  ctx.clip();
  // distant island + ember motes inside the art
  ctx.fillStyle = 'rgba(20,12,32,0.55)';
  ctx.beginPath();
  ctx.moveTo(10, artY + artH * 0.78);
  ctx.quadraticCurveTo(w / 2, artY + artH * 0.45, w - 10, artY + artH * 0.78);
  ctx.quadraticCurveTo(w / 2, artY + artH * 1.25, 10, artY + artH * 0.78);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,190,110,0.8)';
  for (let i = 0; i < 7; i++) {
    const px = 16 + ((i * 37 + def.hue) % Math.max(20, w - 32));
    const py = artY + 8 + ((i * 23) % Math.max(12, artH - 18));
    ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawIcon(ctx, def.icon, w / 2, artY + artH / 2, Math.min(w, artH) * 0.78, def.hue);
  rr(ctx, 10, artY, w - 20, artH, 8);
  ctx.strokeStyle = 'rgba(243,229,200,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // type ribbon
  const typeY = artY + artH + 5;
  ctx.fillStyle = TYPE_COLOR[def.type];
  rr(ctx, w / 2 - 42, typeY, 84, 19, 9);
  ctx.fill();
  text(ctx, def.type.toUpperCase(), w / 2, typeY + 10.5, 11.5, '#fff3da', 'center', '700', 'system-ui, sans-serif');

  // rules text
  wrapText(ctx, def.text, w / 2, typeY + 38, w - 24, w > 160 ? 19 : 16,
    w > 160 ? 15 : 12.5, dim ? '#b8ab90' : INK, 'center');

  // cost orb
  const orbR = w > 160 ? 19 : 15;
  const orb = ctx.createRadialGradient(-4, -4, 2, 0, 0, orbR + 4);
  const affordable = opts.affordable !== false;
  orb.addColorStop(0, affordable ? '#ffe9a8' : '#8a7a68');
  orb.addColorStop(1, affordable ? '#d97a3f' : '#5a4a3a');
  ctx.save();
  ctx.translate(orbR + 2, orbR + 2);
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(0, 0, orbR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3da';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(def.cost), 0, 1, orbR + 4, affordable ? '#3a1c10' : '#e8dcc2', 'center', '800', 'system-ui, sans-serif');
  ctx.restore();

  if (dim) {
    rr(ctx, 0, 0, w, h, 12);
    ctx.fillStyle = 'rgba(10,8,18,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
function drawHud(ctx, run, ui) {
  panel(ctx, 14, 12, W - 28, 54, 12);
  // HP
  drawIcon(ctx, 'heart', 44, 39, 30, 350);
  const hpFrac = Math.max(0, run.hp / run.maxHp);
  rr(ctx, 66, 28, 190, 22, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();
  if (hpFrac > 0) {
    const g = ctx.createLinearGradient(66, 0, 256, 0);
    g.addColorStop(0, hpFrac < 0.3 ? '#e04a3a' : '#d95b4a');
    g.addColorStop(1, hpFrac < 0.3 ? '#ff7a5c' : '#e88a5c');
    rr(ctx, 66, 28, Math.max(14, 190 * hpFrac), 22, 8);
    ctx.fillStyle = g;
    ctx.fill();
  }
  text(ctx, `${run.hp} / ${run.maxHp}`, 161, 40, 16, '#fff3da', 'center', '700', 'system-ui, sans-serif');
  // gold + floor + seed
  drawIcon(ctx, 'coin', 292, 39, 28, 48);
  text(ctx, String(run.gold), 314, 40, 18, '#ffd98a', 'left', '700', 'system-ui, sans-serif');
  text(ctx, run.floor >= 0 ? `Floor ${run.floor + 1} / ${FLOORS}` : 'The Atlas awaits',
    430, 40, 17, INK, 'left', '700');
  text(ctx, `Seed ${run.seed}`, 600, 40, 14, '#b8ab90', 'left', '400', 'system-ui, sans-serif');
  // relics
  run.relics.slice(0, 5).forEach((id, i) => {
    const x = 724 + i * 38;
    drawIcon(ctx, RELICS[id].icon, x, 39, 32, 45);
    if (hovered(ui, x - 17, 22, 34, 34)) ui.tooltip = `${RELICS[id].name} — ${RELICS[id].text}`;
  });
  // potions (clickable in combat)
  run.potions.forEach((id, i) => {
    const x = 958 + i * 44;
    const selected = ui.selectedPotion === i;
    if (selected) {
      ctx.strokeStyle = EMBER;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, 39, 21, 0, Math.PI * 2); ctx.stroke();
    }
    drawIcon(ctx, POTIONS[id].icon, x, 39, 34, 150);
    if (hovered(ui, x - 18, 21, 36, 36)) ui.tooltip = `${POTIONS[id].name} — ${POTIONS[id].text}${run.screen === 'combat' ? ' (click to use)' : ''}`;
    if (run.screen === 'combat') region(ui, 'potion', x - 18, 21, 36, 36, { index: i });
  });
  button(ctx, ui, 'deck', W - 196, 20, 84, 38, `Deck ${run.deck.length}`, { size: 15 });
  button(ctx, ui, 'help', W - 102, 20, 40, 38, '?', { size: 18 });
  button(ctx, ui, 'mute', W - 54, 20, 40, 38, ui.muted ? '✕' : '♪', { size: 17 });
}

function statusChips(ctx, x, y, entries) {
  let cx = x;
  for (const [label, value, color] of entries) {
    if (!value) continue;
    const labelText = `${label} ${value}`;
    ctx.font = '700 13px system-ui, sans-serif';
    const w = ctx.measureText(labelText).width + 18;
    rr(ctx, cx, y, w, 24, 12);
    ctx.fillStyle = 'rgba(16,10,26,0.82)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, labelText, cx + w / 2, y + 13, 13, color, 'center', '700', 'system-ui, sans-serif');
    cx += w + 6;
  }
  return cx;
}

// ---------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------
function drawTitle(ctx, ui, t) {
  drawSky(ctx, W, H, t, 'title');
  drawEmbers(ctx, ui.embers);
  // hero and wyrm face off behind the title
  drawHero(ctx, 240, 660, 1.25, t);
  drawEnemy(ctx, { shape: 'wyrm', hue: 18, dead: false }, 1020, 668, 1.15, t);
  // fanned sample cards
  const sample = ['meteor', 'focus', 'cleave', 'bulwark', 'kindle'];
  sample.forEach((id, i) => {
    const angle = (i - 2) * 0.13;
    drawCard(ctx, { id, up: i === 1 }, W / 2 - 66 + (i - 2) * 110, 448 + Math.abs(i - 2) * 14,
      132, 184, { rotate: angle });
  });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  text(ctx, 'CINDER ATLAS', W / 2, 128, 92, '#fff3da', 'center', '800');
  ctx.restore();
  text(ctx, 'A roguelike deckbuilder among the burning islands', W / 2, 186, 24, '#ffd98a', 'center', '400');
  text(ctx, 'Chart a route through 15 floors. Build a deck. Unmake the Atlas Wyrm.',
    W / 2, 222, 18, INK, 'center', '400');
  // gold rule with a diamond
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 260, 252); ctx.lineTo(W / 2 - 18, 252); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 + 18, 252); ctx.lineTo(W / 2 + 260, 252); ctx.stroke();
  ctx.save();
  ctx.translate(W / 2, 252); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD; ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  button(ctx, ui, 'begin', W / 2 - 150, 282, 300, 56, 'Begin the Run', { primary: true, size: 24 });
  if (ui.hasSave) button(ctx, ui, 'continue', W / 2 - 150, 350, 300, 48, 'Continue Saved Run', { size: 19 });
  button(ctx, ui, 'help', W / 2 - 150, ui.hasSave ? 410 : 350, 144, 44, 'How to Play', { size: 17 });
  button(ctx, ui, 'seed', W / 2 + 6, ui.hasSave ? 410 : 350, 144, 44, 'Enter Seed', { size: 17 });
  text(ctx, 'Mouse + keyboard · 1–9 play cards · E ends turn · D deck · H help · M sound',
    W / 2, H - 26, 15, 'rgba(243,229,200,0.75)', 'center', '400', 'system-ui, sans-serif');
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------
function mapPos(node) {
  const x = 190 + node.col * 225;
  const y = 688 - node.floor * 36;
  return { x, y };
}

function drawMap(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  // parchment chart
  panel(ctx, 120, 82, W - 240, H - 150, 18);
  text(ctx, 'The Burning Chart', W / 2, 112, 30, '#fff3da', 'center', '800');
  text(ctx, run.floor < 0 ? 'Choose your landing island.'
    : 'Choose the next island on your route.', W / 2, 140, 16, '#d8c9a8', 'center', '400');
  const open = new Set(reachable(run));
  // edges
  for (const row of run.map) {
    for (const node of row) {
      const a = mapPos(node);
      for (const nextId of node.next) {
        const b = mapPos(nodeById(run, nextId));
        const travelled = node.visited && nodeById(run, nextId).visited;
        const available = node.id === run.nodeId && open.has(nextId);
        ctx.strokeStyle = travelled ? 'rgba(255,170,80,0.95)'
          : available ? `rgba(255,190,110,${0.65 + Math.sin(t * 4) * 0.3})`
          : 'rgba(216,201,168,0.28)';
        ctx.lineWidth = travelled || available ? 3 : 1.6;
        ctx.setLineDash(travelled || available ? [] : [5, 6]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // nodes
  for (const row of run.map) {
    for (const node of row) {
      const { x, y } = mapPos(node);
      const style = NODE_STYLE[node.kind];
      const isOpen = open.has(node.id);
      const isHere = node.id === run.nodeId;
      const r = node.kind === 'boss' ? 24 : node.kind === 'elite' ? 18 : 15;
      if (isOpen) {
        ctx.strokeStyle = `rgba(255,180,90,${0.7 + Math.sin(t * 4.5) * 0.3})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r + 8 + Math.sin(t * 4.5) * 2, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.save();
      if (!isOpen && !node.visited) ctx.globalAlpha = 0.55;
      drawIcon(ctx, style.icon, x, y, r * 2, style.hue);
      ctx.restore();
      if (isHere) {
        ctx.strokeStyle = '#fff3da';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
        text(ctx, 'YOU', x, y - r - 14, 13, '#fff3da', 'center', '800', 'system-ui, sans-serif');
      }
      if (hovered(ui, x - r, y - r, r * 2, r * 2)) {
        ui.tooltip = `${style.label} — floor ${node.floor + 1}${isOpen ? ' (click to travel)' : ''}`;
      }
      if (isOpen) region(ui, 'node', x - r - 4, y - r - 4, (r + 4) * 2, (r + 4) * 2, { nodeId: node.id });
    }
  }
  // legend
  const kinds = ['battle', 'elite', 'shop', 'rest', 'event', 'treasure', 'boss'];
  kinds.forEach((kind, i) => {
    const x = 196 + i * 132;
    drawIcon(ctx, NODE_STYLE[kind].icon, x, H - 44, 26, NODE_STYLE[kind].hue);
    text(ctx, NODE_STYLE[kind].label, x + 18, H - 43, 14, INK, 'left', '400');
  });
  drawHud(ctx, run, ui);
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------
function enemyLayout(count) {
  if (count === 1) return [{ x: 905, scale: 1.18 }];
  if (count === 2) return [{ x: 770, scale: 1.02 }, { x: 1045, scale: 1.02 }];
  return [{ x: 665, scale: 0.92 }, { x: 895, scale: 0.92 }, { x: 1120, scale: 0.92 }];
}

function intentLabel(run, enemy) {
  const intent = enemy.intent;
  if (!intent) return null;
  if (intent.kind === 'attack') {
    const per = previewHit(intent.dmg, enemy, run.combat);
    return { icon: 'blade', hue: 8, label: intent.hits ? `${per} × ${intent.hits}` : `${per}`, danger: per * (intent.hits || 1) > run.hp + run.combat.block };
  }
  if (intent.kind === 'block') return { icon: 'shield', hue: 205, label: `${intent.amount}` };
  if (intent.kind === 'buff') return { icon: 'fist', hue: 45, label: `+${intent.str} STR` };
  if (intent.kind === 'debuff') return { icon: 'crack', hue: 275, label: intent.weak ? `Weak ${intent.weak}` : `Vuln ${intent.vuln}` };
  if (intent.kind === 'cinder') return { icon: 'flame', hue: 28, label: `Cinder ${intent.amount}` };
  return { icon: 'eye', hue: 250, label: '…' };
}

function drawCombat(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  const combat = run.combat;
  const layout = enemyLayout(combat.enemies.length);
  const groundY = 512;

  // log ticker
  const recent = run.log.slice(-3);
  recent.forEach((line, i) => {
    text(ctx, line, 26, 96 + i * 21, 14.5, `rgba(243,229,200,${0.45 + i * 0.27})`, 'left', '400');
  });
  text(ctx, combat.kind === 'boss' ? '— The Atlas Wyrm —'
    : combat.kind === 'elite' ? '— Elite Battle —' : `— Battle · Turn ${combat.turn} —`,
    W / 2, 96, 20, '#ffd98a', 'center', '700');

  // hero
  const heroFlash = ui.flash.hero || 0;
  drawHero(ctx, 238, groundY, 1.28, t, heroFlash);
  // hero plate
  panel(ctx, 128, groundY + 16, 220, 58, 10);
  text(ctx, 'The Cartographer', 238, groundY + 34, 16, '#fff3da', 'center', '700');
  statusChips(ctx, 142, groundY + 46, [
    ['Block', combat.block, '#9ad6ff'],
    ['STR', combat.str, '#ffd98a'],
    ['Weak', combat.weak, '#c9a8ff'],
    ['Vuln', combat.vuln, '#ff9a8a'],
    ['Cinder', combat.cinder, '#ffb35c'],
  ]);

  // enemies
  combat.enemies.forEach((enemy, i) => {
    const { x, scale } = layout[i];
    const targeted = ui.targeting && !enemy.dead;
    if (targeted) {
      ctx.strokeStyle = `rgba(255,122,60,${0.75 + Math.sin(t * 6) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, groundY - 78 * scale, 86 * scale, 104 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawEnemy(ctx, enemy, x, groundY, scale, t, ui.flash[enemy.id] || 0);
    if (enemy.dead) return;
    // intent bubble
    const intent = intentLabel(run, enemy);
    if (intent) {
      const iy = groundY - 188 * scale;
      ctx.font = '800 17px system-ui, sans-serif';
      const tw = ctx.measureText(intent.label).width;
      const bw = tw + 52;
      rr(ctx, x - bw / 2, iy - 19, bw, 38, 19);
      ctx.fillStyle = intent.danger ? 'rgba(120,26,18,0.92)' : 'rgba(16,10,26,0.88)';
      ctx.fill();
      ctx.strokeStyle = intent.danger ? '#ff7a5c' : 'rgba(232,179,75,0.7)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawIcon(ctx, intent.icon, x - bw / 2 + 20, iy, 27, intent.hue);
      text(ctx, intent.label, x + 13, iy + 1, 17, '#fff3da', 'center', '800', 'system-ui, sans-serif');
      if (hovered(ui, x - bw / 2, iy - 19, bw, 38)) {
        ui.tooltip = intent.danger ? 'Intent: lethal if unblocked!' : 'Intent: what it will do after your turn.';
      }
    }
    // name + hp plate
    const pw = 196;
    panel(ctx, x - pw / 2, groundY + 16, pw, 58, 10);
    text(ctx, enemy.name, x, groundY + 33, enemy.name.length > 20 ? 13.5 : 15.5, '#fff3da', 'center', '700');
    const frac = Math.max(0, enemy.hp / enemy.maxHp);
    rr(ctx, x - 84, groundY + 44, 168, 15, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();
    if (frac > 0) {
      rr(ctx, x - 84, groundY + 44, Math.max(12, 168 * frac), 15, 7);
      ctx.fillStyle = frac < 0.3 ? '#e04a3a' : '#c65b39';
      ctx.fill();
    }
    text(ctx, `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`, x, groundY + 52, 12.5,
      '#fff3da', 'center', '700', 'system-ui, sans-serif');
    statusChips(ctx, x - 84, groundY + 80, [
      ['Block', enemy.block, '#9ad6ff'],
      ['STR', enemy.str, '#ffd98a'],
      ['Weak', enemy.weak, '#c9a8ff'],
      ['Vuln', enemy.vuln, '#ff9a8a'],
      ['Cinder', enemy.cinder, '#ffb35c'],
    ]);
    region(ui, 'enemy', x - 88 * scale, groundY - 196 * scale, 176 * scale, 212 * scale, { index: i });
  });

  // targeting arrow from the selected card to the cursor
  if (ui.targeting && ui.selectedCard >= 0) {
    const from = ui.cardPos?.[ui.selectedCard];
    if (from) {
      ctx.strokeStyle = 'rgba(255,150,80,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(from.x + from.w / 2, from.y);
      ctx.quadraticCurveTo((from.x + ui.mouse.x) / 2, Math.min(from.y, ui.mouse.y) - 90, ui.mouse.x, ui.mouse.y);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'Choose a target (click enemy, or 1–3 / Esc)', W / 2, 150, 17, '#ffd98a', 'center', '700');
    }
  }
  if (ui.selectedPotion >= 0) {
    text(ctx, 'Choose a target for the potion (Esc to cancel)', W / 2, 150, 17, '#ffd98a', 'center', '700');
  }

  // hand of cards, fanned
  const hand = combat.hand;
  const cardW = 138;
  const cardH = 192;
  const spread = Math.min(136, hand.length > 1 ? 850 / (hand.length - 1) : 136);
  const startX = W / 2 - ((hand.length - 1) * spread) / 2 - cardW / 2;
  ui.cardPos = [];
  hand.forEach((inst, i) => {
    const def = cardDef(inst);
    const cx = startX + i * spread;
    const arc = Math.abs(i - (hand.length - 1) / 2);
    const cy = H - cardH + 2 + arc * 6;
    const isHover = hovered(ui, cx, cy, cardW, cardH - 30);
    const selected = ui.selectedCard === i;
    const lift = selected ? 46 : isHover ? 30 : 0;
    const affordable = def.cost <= combat.energy && !def.fx.unplayable;
    ui.cardPos.push({ x: cx, y: cy - lift, w: cardW, h: cardH });
    drawCard(ctx, inst, cx, cy, cardW, cardH, {
      dim: !affordable, glow: selected || (isHover && affordable),
      lift, affordable, rotate: (i - (hand.length - 1) / 2) * 0.035,
    });
    text(ctx, String(i + 1), cx + cardW / 2, cy - lift - 12, 13,
      'rgba(243,229,200,0.65)', 'center', '700', 'system-ui, sans-serif');
    region(ui, 'handCard', cx, cy - lift, cardW, cardH, { index: i });
  });

  // energy orb
  const ex = 86;
  const ey = H - 96;
  const orbGrad = ctx.createRadialGradient(ex - 12, ey - 14, 4, ex, ey, 52);
  orbGrad.addColorStop(0, '#ffe9a8');
  orbGrad.addColorStop(0.6, '#e88a3c');
  orbGrad.addColorStop(1, '#a34a2e');
  ctx.save();
  ctx.shadowColor = 'rgba(255,150,80,0.7)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = orbGrad;
  ctx.beginPath(); ctx.arc(ex, ey, 46, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#fff3da';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ex, ey, 46, 0, Math.PI * 2); ctx.stroke();
  text(ctx, `${combat.energy}`, ex, ey - 8, 36, '#3a1c10', 'center', '800', 'system-ui, sans-serif');
  text(ctx, `of ${combat.maxEnergy}`, ex, ey + 20, 14, '#5a2c14', 'center', '700', 'system-ui, sans-serif');
  text(ctx, 'ENERGY', ex, ey + 62, 13, '#ffd98a', 'center', '800', 'system-ui, sans-serif');

  // piles
  const pile = (x, label, count, hue) => {
    rr(ctx, x, H - 128, 64, 88, 8);
    ctx.fillStyle = `hsl(${hue},40%,22%)`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(243,229,200,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawIcon(ctx, 'book', x + 32, H - 96, 36, hue);
    text(ctx, String(count), x + 32, H - 58, 17, '#fff3da', 'center', '800', 'system-ui, sans-serif');
    text(ctx, label, x + 32, H - 26, 12, '#d8c9a8', 'center', '700', 'system-ui, sans-serif');
  };
  pile(150, 'DRAW', combat.draw.length, 250);
  pile(W - 214, 'DISCARD', combat.discard.length, 20);
  if (combat.exhaust.length) {
    text(ctx, `Exhausted ${combat.exhaust.length}`, W - 182, H - 146, 13,
      '#b8ab90', 'center', '400', 'system-ui, sans-serif');
  }

  button(ctx, ui, 'endTurn', W - 196, H - 238, 168, 54, 'End Turn  ⏎', { primary: true, size: 20 });
  drawHud(ctx, run, ui);
}

// ---------------------------------------------------------------------------
// Reward / shop / rest / event / endings
// ---------------------------------------------------------------------------
function drawReward(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  const reward = run.reward;
  panel(ctx, 150, 96, W - 300, H - 170, 18);
  const title = reward.from === 'treasure' ? 'A Cache in the Ash'
    : reward.from === 'elite' ? 'Elite Spoils' : 'Victory';
  text(ctx, title, W / 2, 146, 40, '#fff3da', 'center', '800');
  const spoils = [];
  if (reward.gold) spoils.push(`+${reward.gold} gold`);
  if (reward.relic) spoils.push(`Relic: ${RELICS[reward.relic].name}`);
  if (reward.potion) spoils.push(`Potion: ${POTIONS[reward.potion].name}`);
  text(ctx, spoils.join('   ·   ') || 'The way is clear.', W / 2, 188, 18, '#ffd98a', 'center', '400');
  if (reward.relic) {
    drawIcon(ctx, RELICS[reward.relic].icon, W / 2, 238, 54, 45);
    text(ctx, RELICS[reward.relic].text, W / 2, 282, 16, INK, 'center', '400');
  }
  if (reward.cards.length) {
    text(ctx, 'Choose a card for your deck:', W / 2, reward.relic ? 322 : 248, 19, INK, 'center', '700');
    const cw = 190;
    const ch = 264;
    const gap = 26;
    const total = reward.cards.length * cw + (reward.cards.length - 1) * gap;
    reward.cards.forEach((inst, i) => {
      const x = W / 2 - total / 2 + i * (cw + gap);
      const y = (reward.relic ? 346 : 276);
      const hot = hovered(ui, x, y, cw, ch);
      drawCard(ctx, inst, x, y, cw, ch, { glow: hot, lift: hot ? 10 : 0 });
      region(ui, 'rewardCard', x, y - 10, cw, ch + 10, { index: i });
    });
    button(ctx, ui, 'skipReward', W / 2 - 110, H - 128, 220, 46, 'Skip — take nothing', { size: 17 });
  } else {
    button(ctx, ui, 'skipReward', W / 2 - 130, 420, 260, 54, 'Take and Continue', { primary: true, size: 20 });
  }
  drawHud(ctx, run, ui);
}

function drawShop(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  const shop = run.shop;
  panel(ctx, 70, 88, W - 140, H - 150, 18);
  text(ctx, 'The Ferryman’s Stall', W / 2, 128, 36, '#fff3da', 'center', '800');
  text(ctx, '“Cards, curios, and one careful forgetting. No refunds across the river.”',
    W / 2, 162, 16, '#d8c9a8', 'center', '400');
  const cw = 168;
  const ch = 234;
  shop.cards.forEach((item, i) => {
    const x = 118 + i * (cw + 22);
    const y = 196;
    const afford = run.gold >= item.price && !item.sold;
    const hot = hovered(ui, x, y, cw, ch) && afford;
    drawCard(ctx, item.card, x, y, cw, ch, { dim: !afford, glow: hot, lift: hot ? 8 : 0, affordable: afford });
    if (item.sold) text(ctx, 'SOLD', x + cw / 2, y + ch / 2, 30, '#ff9a8a', 'center', '800');
    drawIcon(ctx, 'coin', x + cw / 2 - 26, y + ch + 26, 24, 48);
    text(ctx, String(item.price), x + cw / 2 + 2, y + ch + 27, 19,
      afford ? '#ffd98a' : '#9a8f7a', 'left', '800', 'system-ui, sans-serif');
    if (afford) region(ui, 'shopCard', x, y, cw, ch + 44, { index: i });
  });
  // bottom row: relic, potion, remove, leave
  const by = 540;
  if (shop.relic) {
    const item = shop.relic;
    const afford = run.gold >= item.price && !item.sold;
    panel(ctx, 118, by, 330, 104, 12);
    drawIcon(ctx, RELICS[item.id].icon, 162, by + 52, 56, 45);
    text(ctx, RELICS[item.id].name, 202, by + 30, 17, '#fff3da', 'left', '700');
    wrapText(ctx, RELICS[item.id].text, 202, by + 56, 228, 19, 14, '#d8c9a8');
    text(ctx, item.sold ? 'SOLD' : `${item.price} gold`, 202, by + 88, 15,
      afford ? '#ffd98a' : '#9a8f7a', 'left', '800', 'system-ui, sans-serif');
    if (afford) region(ui, 'shopRelic', 118, by, 330, 104);
  }
  {
    const item = shop.potion;
    const afford = run.gold >= item.price && !item.sold && run.potions.length < 3;
    panel(ctx, 474, by, 300, 104, 12);
    drawIcon(ctx, POTIONS[item.id].icon, 518, by + 52, 56, 150);
    text(ctx, POTIONS[item.id].name, 558, by + 30, 17, '#fff3da', 'left', '700');
    wrapText(ctx, POTIONS[item.id].text, 558, by + 56, 200, 19, 14, '#d8c9a8');
    text(ctx, item.sold ? 'SOLD' : run.potions.length >= 3 ? 'Potion belt full' : `${item.price} gold`,
      558, by + 88, 15, afford ? '#ffd98a' : '#9a8f7a', 'left', '800', 'system-ui, sans-serif');
    if (afford) region(ui, 'shopPotion', 474, by, 300, 104);
  }
  button(ctx, ui, 'shopRemove', 800, by, 300, 48,
    shop.removed ? 'Forgetting used' : `Remove a card — ${shop.removePrice} gold`,
    { size: 17, disabled: shop.removed || run.gold < shop.removePrice });
  button(ctx, ui, 'leaveShop', 800, by + 58, 300, 48, 'Leave the Stall', { primary: true, size: 18 });
  drawHud(ctx, run, ui);
}

function drawRest(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  drawHero(ctx, 330, 620, 1.3, t);
  // campfire
  const fx = 560;
  const fy = 628;
  const glow = ctx.createRadialGradient(fx, fy - 30, 4, fx, fy - 30, 150);
  glow.addColorStop(0, 'rgba(255,170,80,0.5)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(fx - 160, fy - 190, 320, 320);
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx - 44, fy); ctx.lineTo(fx + 40, fy - 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx + 44, fy); ctx.lineTo(fx - 40, fy - 12); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const fh = 58 - i * 14 + Math.sin(t * 7 + i * 2) * 7;
    ctx.fillStyle = ['rgba(255,110,50,0.85)', 'rgba(255,160,70,0.9)', 'rgba(255,220,140,0.95)'][i];
    ctx.beginPath();
    ctx.moveTo(fx - 26 + i * 8, fy - 8);
    ctx.quadraticCurveTo(fx, fy - fh - 26, fx + 26 - i * 8, fy - 8);
    ctx.quadraticCurveTo(fx, fy + 4, fx - 26 + i * 8, fy - 8);
    ctx.fill();
  }
  panel(ctx, 660, 170, 470, 400, 18);
  text(ctx, 'A Quiet Ledge', 895, 222, 36, '#fff3da', 'center', '800');
  wrapText(ctx, 'The wind drops. Below, the islands turn slowly in the ember-light, and for once nothing is trying to edit you out of the atlas.',
    895, 268, 400, 24, 17, '#d8c9a8', 'center');
  const healAmt = Math.round(run.maxHp * (run.relics.includes('calmrest') ? 0.5 : 0.3));
  button(ctx, ui, 'restHeal', 720, 360, 350, 58, `Rest — heal ${healAmt} HP`, { primary: true, size: 20 });
  button(ctx, ui, 'restUpgrade', 720, 434, 350, 58, 'Study — upgrade a card', { size: 20 });
  text(ctx, `HP ${run.hp} / ${run.maxHp} · Deck ${run.deck.length} cards`,
    895, 532, 16, '#b8ab90', 'center', '400', 'system-ui, sans-serif');
  drawHud(ctx, run, ui);
}

function drawEvent(ctx, run, ui, t) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  drawHero(ctx, 262, 636, 1.2, t);
  panel(ctx, 470, 130, 640, 500, 18);
  text(ctx, run.event.title, 790, 186, 34, '#fff3da', 'center', '800');
  wrapText(ctx, run.event.body, 790, 240, 540, 26, 18, '#e8dcc2', 'center');
  if (run.eventResult) {
    panel(ctx, 540, 392, 500, 96, 12);
    wrapText(ctx, run.eventResult, 790, 428, 440, 24, 17, '#ffd98a', 'center');
    button(ctx, ui, 'leaveEvent', 660, 524, 260, 54, 'Walk On', { primary: true, size: 20 });
  } else {
    run.event.choices.forEach((choice, i) => {
      const disabled = choice.need?.gold && run.gold < choice.need.gold;
      button(ctx, ui, 'eventChoice', 560, 392 + i * 72, 460, 56,
        disabled ? `${choice.label} (need ${choice.need.gold} gold)` : choice.label,
        { size: 18, disabled, data: { index: i } });
    });
  }
  drawHud(ctx, run, ui);
}

function drawEnding(ctx, run, ui, t, won) {
  drawSky(ctx, W, H, t, run.seed);
  drawEmbers(ctx, ui.embers);
  if (won) drawHero(ctx, W / 2, 600, 1.45, t);
  else drawEnemy(ctx, { shape: 'wyrm', hue: 18, dead: false }, W / 2 + 60, 612, 1.25, t);
  panel(ctx, W / 2 - 330, 104, 660, 330, 18);
  text(ctx, won ? 'THE ATLAS IS WHOLE' : 'THE CHART BURNS', W / 2, 162, 44,
    won ? '#ffd98a' : '#ff9a8a', 'center', '800');
  wrapText(ctx, won
    ? 'Vesskar uncoils into a river of harmless embers. The islands settle, the ink dries, and your atlas — every scar of it — is the truest map ever drawn.'
    : 'The last page curls, blackens, and lifts away on the wind. Somewhere below, a new cartographer is already sharpening a quill.',
    W / 2, 216, 560, 26, 18, '#e8dcc2', 'center');
  const rows = [
    ['Floors charted', `${Math.max(0, run.floor + 1)} / ${FLOORS}`],
    ['Battles won', run.stats.battles],
    ['Elites unmade', run.stats.elites],
    ['Cards played', run.stats.cardsPlayed],
    ['Damage dealt', run.stats.damageDealt],
    ['Relics carried', run.relics.length],
    ['Deck size', run.deck.length],
    ['Seed', run.seed],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = W / 2 - 280 + col * 300;
    const y = 300 + row * 30;
    text(ctx, label, x, y, 16, '#b8ab90', 'left', '400');
    text(ctx, String(value), x + 190, y, 16, '#fff3da', 'right', '700', 'system-ui, sans-serif');
  });
  text(ctx, `Score  ${score(run)}`, W / 2, 448, 30, '#ffd98a', 'center', '800');
  button(ctx, ui, 'again', W / 2 - 160, 478, 320, 56, 'Chart a New Run', { primary: true, size: 21 });
  button(ctx, ui, 'title', W / 2 - 160, 546, 320, 48, 'Title Screen', { size: 18 });
}

// ---------------------------------------------------------------------------
// Overlays: deck viewer / picker, help
// ---------------------------------------------------------------------------
function drawDeckOverlay(ctx, run, ui) {
  ctx.fillStyle = 'rgba(8,6,16,0.78)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 60, 44, W - 120, H - 88, 18);
  const titles = {
    view: `Your Deck (${run.deck.length})`,
    upgrade: 'Choose a card to upgrade',
    remove: 'Choose a card to remove',
  };
  text(ctx, titles[ui.deckMode] || titles.view, W / 2, 86, 30, '#fff3da', 'center', '800');
  const counts = {};
  for (const c of run.deck) counts[CARDS[c.id].type] = (counts[CARDS[c.id].type] || 0) + 1;
  text(ctx, Object.entries(counts).map(([k, v]) => `${v} ${k}s`).join(' · '),
    W / 2, 116, 15, '#b8ab90', 'center', '400', 'system-ui, sans-serif');
  const sorted = run.deck.map((card, index) => ({ card, index }))
    .sort((a, b) => CARDS[a.card.id].cost - CARDS[b.card.id].cost
      || CARDS[a.card.id].name.localeCompare(CARDS[b.card.id].name));
  const cw = 128;
  const ch = 178;
  const cols = 8;
  const gapX = 12;
  const startX = W / 2 - (cols * cw + (cols - 1) * gapX) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(70, 134, W - 140, H - 240);
  ctx.clip();
  sorted.forEach(({ card, index }, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cw + gapX);
    const y = 140 + row * (ch + 14) - ui.deckScroll;
    if (y + ch < 134 || y > H - 106) return;
    const pickable = ui.deckMode === 'remove' || (ui.deckMode === 'upgrade' && !card.up);
    const hot = pickable && hovered(ui, x, y, cw, ch);
    drawCard(ctx, card, x, y, cw, ch, { dim: ui.deckMode === 'upgrade' && card.up, glow: hot, lift: hot ? 6 : 0 });
    if (pickable) region(ui, 'deckCard', x, y, cw, ch, { index });
  });
  ctx.restore();
  const rowsTotal = Math.ceil(sorted.length / cols);
  ui.deckMaxScroll = Math.max(0, rowsTotal * (ch + 14) - (H - 254));
  if (ui.deckMaxScroll > 0) {
    text(ctx, 'Scroll to see more', W / 2, H - 96, 14, '#b8ab90', 'center', '400', 'system-ui, sans-serif');
  }
  button(ctx, ui, 'closeOverlay', W / 2 - 90, H - 88, 180, 44,
    ui.deckMode === 'view' ? 'Close' : 'Cancel', { size: 17 });
}

function drawHelp(ctx, ui) {
  ctx.fillStyle = 'rgba(8,6,16,0.78)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 56, W - 300, H - 112, 18);
  text(ctx, 'How to Play', W / 2, 104, 36, '#fff3da', 'center', '800');
  const left = [
    ['The run', 'Climb 15 floors of burning islands. Each floor, choose a reachable island: battles, elites, shops, rests, unknown events and treasure — then face Vesskar, the Atlas Wyrm. Death ends the run; the seed lets you retry the same chart.'],
    ['Combat', 'You draw 5 cards and have 3 Energy each turn. Click a card (or press its number), then click an enemy if it needs a target. Block absorbs damage and expires next turn. Enemies show their intent above their heads — plan around it.'],
    ['Statuses', 'Strength adds damage to every hit. Weak cuts attack damage by 25%. Vulnerable adds 50% to damage taken. Cinder burns at the start of the victim’s turn, then fades by 1.'],
  ];
  const right = [
    ['Building a deck', 'After each battle, draft 1 of 3 cards (or skip). Elites and treasure grant relics — passive run-changers. Shops sell cards, relics and potions, and will forget one card for a fee. Rest to heal, or study to upgrade a card.'],
    ['Potions', 'Click a potion in the top bar during combat. Starfire needs a target; the rest apply at once. You can carry 3.'],
    ['Keys', '1–9 play / target · E or Enter ends the turn · D deck · H help · M sound · Esc cancels or closes.'],
  ];
  const column = (items, x) => {
    let y = 152;
    for (const [head, body] of items) {
      text(ctx, head, x, y, 20, '#ffd98a', 'left', '700');
      const lines = wrapText(ctx, body, x, y + 28, 400, 22, 15.5, '#e8dcc2');
      y += 44 + lines * 22 + 18;
    }
  };
  column(left, 210);
  column(right, 680);
  button(ctx, ui, 'closeOverlay', W / 2 - 90, H - 124, 180, 46, 'Close', { primary: true, size: 18 });
}

// ---------------------------------------------------------------------------
export function drawScene(ctx, run, ui, t) {
  ui.regions = [];
  ui.tooltip = null;
  ctx.save();
  if (ui.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  }
  if (!run || ui.screen === 'title') drawTitle(ctx, ui, t);
  else if (run.screen === 'map') drawMap(ctx, run, ui, t);
  else if (run.screen === 'combat') drawCombat(ctx, run, ui, t);
  else if (run.screen === 'reward') drawReward(ctx, run, ui, t);
  else if (run.screen === 'shop') drawShop(ctx, run, ui, t);
  else if (run.screen === 'rest') drawRest(ctx, run, ui, t);
  else if (run.screen === 'event') drawEvent(ctx, run, ui, t);
  else if (run.screen === 'win') drawEnding(ctx, run, ui, t, true);
  else if (run.screen === 'over') drawEnding(ctx, run, ui, t, false);
  ctx.restore();

  if (ui.overlay === 'deck' && run) drawDeckOverlay(ctx, run, ui);
  if (ui.overlay === 'help') drawHelp(ctx, ui);

  // floating combat text
  for (const f of ui.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    text(ctx, f.text, f.x, f.y, f.size || 26, f.color, 'center', '800', 'system-ui, sans-serif');
    ctx.restore();
  }
  // burst particles
  for (const p of ui.bursts) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (ui.tooltip) {
    ctx.font = '400 15px Georgia, serif';
    const w = Math.min(460, ctx.measureText(ui.tooltip).width + 28);
    const x = Math.max(10, Math.min(W - w - 10, ui.mouse.x - w / 2));
    const y = Math.min(H - 64, ui.mouse.y + 24);
    panel(ctx, x, y, w, 44, 9);
    wrapText(ctx, ui.tooltip, x + w / 2, y + 15, w - 22, 18, 14.5, INK, 'center');
  }
}
