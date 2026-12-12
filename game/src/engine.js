// The run engine for Cinder Atlas — pure, serialisable, DOM-free.
//
// The whole game state is one plain object (`run`) so it can be saved to
// localStorage, replayed from a seed, and unit-tested in Node with no
// browser. Rendering and input live elsewhere; this file only answers
// "what happens next?" and returns a list of events ({kind, ...}) that the
// presentation layer turns into particles, sounds and log lines.
//
// Combat model, in brief:
//   * You have 3 Energy a turn, draw 5, discard your hand at end of turn.
//   * Block absorbs damage and expires at the start of your next turn.
//   * Strength adds to every hit; Weak cuts attack damage by 25%;
//     Vulnerable adds 50% to damage taken; Cinder ticks at the start of the
//     afflicted side's turn, then decreases by 1. Weak/Vulnerable tick down
//     at the end of the afflicted side's turn.
//   * Enemies show one intent and act after you end your turn.

import {
  CARDS, ENEMIES, NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, BOSS_ENCOUNTER,
  RELICS, POTIONS, EVENTS, REWARD_POOL, STARTER_DECK, cardDef,
} from './cards.js';
import { hashSeed, nextInt, chance, pick, sample, shuffle, weighted } from './random.js';

export const FLOORS = 15; // rows 0..14; row 14 is the boss
export const MAX_HAND = 10;

export function newRun(seedText) {
  const seed = seedText ?? String(Math.floor(Math.random() * 900000 + 100000));
  const run = {
    seed,
    rng: hashSeed(seed),
    screen: 'map', // map | combat | reward | shop | rest | event | treasure | over | win
    hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map((c) => ({ ...c })),
    relics: [], potions: ['fire'],
    floor: -1, nodeId: null, map: null,
    combat: null, reward: null, shop: null, event: null, eventResult: null,
    stats: { battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, turns: 0 },
    log: [],
  };
  run.map = generateMap(run);
  return run;
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

function say(run, events, text) {
  run.log.push(text);
  if (run.log.length > 40) run.log.shift();
  events.push({ kind: 'log', text });
}

// ---------------------------------------------------------------------------
// Map generation: 15 floors, 3–5 nodes a floor, edges to the next floor that
// never cross awkwardly (each node links to 1–2 nodes within one column).
// Node kinds are dealt by floor band so a run has a shape: gentle fights,
// then a shop/rest rhythm, elites from floor 5, a guaranteed rest before
// the boss, and the boss alone on the last floor.
// ---------------------------------------------------------------------------
export function generateMap(run) {
  const rows = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    if (floor === FLOORS - 1) {
      rows.push([{ id: `${floor}-0`, floor, col: 2, kind: 'boss', next: [] }]);
      continue;
    }
    const count = floor === 0 ? 3 : nextInt(run, 3, 5);
    const cols = sample(run, [0, 1, 2, 3, 4], count).sort((a, b) => a - b);
    rows.push(cols.map((col, i) => ({
      id: `${floor}-${i}`, floor, col, kind: nodeKind(run, floor), next: [],
    })));
  }
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const here = rows[floor];
    const above = rows[floor + 1];
    for (const node of here) {
      const near = above.filter((n) => Math.abs(n.col - node.col) <= 1);
      const targets = near.length ? near : [above.reduce((a, b) =>
        Math.abs(b.col - node.col) < Math.abs(a.col - node.col) ? b : a)];
      node.next = [pick(run, targets).id];
      if (targets.length > 1 && chance(run, 0.45)) {
        const extra = pick(run, targets).id;
        if (!node.next.includes(extra)) node.next.push(extra);
      }
    }
    // No orphan nodes above: every node must be reachable from below.
    for (const up of above) {
      if (!here.some((n) => n.next.includes(up.id))) {
        const nearest = here.reduce((a, b) =>
          Math.abs(b.col - up.col) < Math.abs(a.col - up.col) ? b : a);
        nearest.next.push(up.id);
      }
    }
  }
  return rows;
}

function nodeKind(run, floor) {
  if (floor === 0) return 'battle';
  if (floor === FLOORS - 2) return 'rest'; // breathe before the boss
  if (floor === 7) return weighted(run, [['treasure', 2], ['event', 1], ['shop', 1]]);
  const table = [
    ['battle', 46], ['event', 16], ['shop', 9], ['rest', 12],
    ['treasure', 5], ['elite', floor >= 4 ? 12 : 0],
  ];
  return weighted(run, table);
}

export function nodeById(run, id) {
  for (const row of run.map) for (const node of row) if (node.id === id) return node;
  return null;
}

/** Nodes the player may travel to right now. */
export function reachable(run) {
  if (run.floor < 0) return run.map[0].map((n) => n.id);
  const current = nodeById(run, run.nodeId);
  return current ? current.next.slice() : [];
}

/** Travel to a node and set up whatever it holds. Returns events. */
export function enterNode(run, id) {
  const events = [];
  const node = nodeById(run, id);
  if (!node || !reachable(run).includes(id)) return events;
  run.floor = node.floor;
  run.nodeId = id;
  node.visited = true;
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startCombat(run, node.kind, events);
  } else if (node.kind === 'shop') {
    run.shop = makeShop(run);
    run.screen = 'shop';
  } else if (node.kind === 'rest') {
    run.screen = 'rest';
  } else if (node.kind === 'treasure') {
    run.reward = { gold: 0, cards: [], relic: randomRelic(run), potion: null, from: 'treasure' };
    run.screen = 'reward';
  } else {
    run.event = pick(run, EVENTS);
    run.eventResult = null;
    run.screen = 'event';
  }
  return events;
}

// ---------------------------------------------------------------------------
// Combat setup
// ---------------------------------------------------------------------------
function makeEnemy(run, id, floorScale) {
  const def = ENEMIES[id];
  const hp = nextInt(run, def.hp[0], def.hp[1]) + floorScale;
  return {
    id, name: def.name, shape: def.shape, hue: def.hue,
    hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, cinder: 0,
    moveIndex: nextInt(run, 0, def.moves.length - 1), intent: null,
    elite: !!def.elite, boss: !!def.boss, phase: 0,
  };
}

export function startCombat(run, kind, events = []) {
  const scale = Math.floor(run.floor * 1.0);
  // Early floors are single-enemy duels while the deck is still the starter;
  // pairs join the pool once the player has drafted a few cards.
  const normalPool = run.floor < 3
    ? NORMAL_ENCOUNTERS.filter((encounter) => encounter.length === 1)
    : NORMAL_ENCOUNTERS;
  const ids = kind === 'boss' ? BOSS_ENCOUNTER
    : kind === 'elite' ? pick(run, ELITE_ENCOUNTERS)
    : pick(run, normalPool);
  const combat = {
    kind,
    enemies: ids.map((id) => makeEnemy(run, id, kind === 'boss' ? 0 : scale)),
    draw: shuffle(run, run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, turn: 0,
    block: hasRelic(run, 'lantern') ? 6 : 0,
    str: hasRelic(run, 'whetstone') ? 1 : 0,
    weak: 0, vuln: 0, cinder: 0,
    powers: {}, // ward / thorns / regen / inferno / juggernaut -> amount
    grown: {},  // Growing Grudge bonus per card instance key
    firstAttackDone: false,
  };
  run.combat = combat;
  run.screen = 'combat';
  for (const enemy of combat.enemies) rollIntent(run, enemy);
  beginPlayerTurn(run, events, true);
  say(run, events, kind === 'boss' ? 'Vesskar unfolds across the sky.'
    : kind === 'elite' ? 'An elite bars the way!' : 'The ash stirs — battle!');
  return events;
}

function rollIntent(run, enemy) {
  const def = ENEMIES[enemy.id];
  enemy.intent = def.moves[enemy.moveIndex % def.moves.length];
  enemy.moveIndex++;
}

/** Damage a hit will actually deal, after Strength/Weak/Vulnerable. */
export function previewHit(base, attacker, defender) {
  let dmg = base + (attacker.str || 0);
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function dealDamage(run, events, target, amount, source) {
  // target: enemy object, or 'player'
  if (target === 'player') {
    const combat = run.combat;
    const blocked = Math.min(combat.block, amount);
    combat.block -= blocked;
    const through = amount - blocked;
    run.hp -= through;
    events.push({ kind: 'hurtPlayer', amount: through, blocked });
    if (through > 0) say(run, events, `You take ${through} damage${blocked ? ` (${blocked} blocked)` : ''}.`);
    else if (amount > 0) say(run, events, `Blocked ${blocked}.`);
    const thorns = (combat.powers.thorns || 0) + (hasRelic(run, 'thornring') ? 2 : 0);
    if (thorns > 0 && source && source.hp > 0) {
      hurtEnemy(run, events, source, thorns, 'Thorns');
    }
    if (run.hp <= 0) {
      run.hp = 0;
      run.screen = 'over';
      events.push({ kind: 'defeat' });
    }
    return through;
  }
  return hurtEnemy(run, events, target, amount, null);
}

function hurtEnemy(run, events, enemy, amount, label) {
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const through = amount - blocked;
  enemy.hp -= through;
  run.stats.damageDealt += through;
  events.push({ kind: 'hurtEnemy', enemy: enemy.id, amount: through, blocked, label });
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    events.push({ kind: 'enemyDown', enemy: enemy.id });
    say(run, events, `${enemy.name} is unmade.`);
  }
  return through;
}

function gainBlock(run, events, amount) {
  const combat = run.combat;
  combat.block += amount;
  events.push({ kind: 'block', amount });
  const jug = combat.powers.juggernaut || 0;
  if (jug > 0) {
    const alive = combat.enemies.filter((e) => !e.dead);
    if (alive.length) hurtEnemy(run, events, pick(run, alive), jug, 'Bastion');
  }
}

function drawCards(run, events, n) {
  const combat = run.combat;
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= MAX_HAND) break;
    if (!combat.draw.length) {
      if (!combat.discard.length) break;
      combat.draw = shuffle(run, combat.discard);
      combat.discard = [];
      events.push({ kind: 'reshuffle' });
    }
    combat.hand.push(combat.draw.pop());
  }
}

function beginPlayerTurn(run, events, first = false) {
  const combat = run.combat;
  combat.turn++;
  run.stats.turns++;
  combat.energy = combat.maxEnergy + (first && hasRelic(run, 'secondbell') ? 1 : 0);
  if (!first) combat.block = 0; // Block expires; the Lantern's opening Block stays
  if (combat.cinder > 0) {
    say(run, events, `Cinder burns you for ${combat.cinder}.`);
    run.hp -= combat.cinder;
    events.push({ kind: 'hurtPlayer', amount: combat.cinder, blocked: 0 });
    combat.cinder = Math.max(0, combat.cinder - 1);
    if (run.hp <= 0) { run.hp = 0; run.screen = 'over'; events.push({ kind: 'defeat' }); return; }
  }
  if (combat.powers.ward) gainBlock(run, events, combat.powers.ward);
  if (combat.powers.regen) {
    run.hp = Math.min(run.maxHp, run.hp + combat.powers.regen);
    events.push({ kind: 'heal', amount: combat.powers.regen });
  }
  drawCards(run, events, 5 + (first && hasRelic(run, 'deeppocket') ? 1 : 0));
}

// ---------------------------------------------------------------------------
// Playing cards and potions
// ---------------------------------------------------------------------------
export function canPlay(run, handIndex) {
  const combat = run.combat;
  if (!combat || run.screen !== 'combat') return false;
  const inst = combat.hand[handIndex];
  if (!inst) return false;
  const def = cardDef(inst);
  return !def.fx.unplayable && def.cost <= combat.energy;
}

/**
 * Play hand[handIndex] at enemy index `targetIndex` (ignored for self/all).
 * Returns events; an empty array means the play was illegal.
 */
export function playCard(run, handIndex, targetIndex = 0) {
  const events = [];
  if (!canPlay(run, handIndex)) return events;
  const combat = run.combat;
  const [inst] = combat.hand.splice(handIndex, 1);
  const def = cardDef(inst);
  const fx = def.fx;
  combat.energy -= def.cost;
  run.stats.cardsPlayed++;
  events.push({ kind: 'playCard', card: inst.id, name: def.name });

  const alive = combat.enemies.filter((e) => !e.dead);
  const targets = def.target === 'all' ? alive
    : def.target === 'enemy' ? [combat.enemies[targetIndex]].filter((e) => e && !e.dead)
    : [];
  if (def.target === 'enemy' && !targets.length && alive.length) targets.push(alive[0]);

  // Damage first, then riders, so "deal X, apply Weak" reads naturally.
  let base = fx.dmg || 0;
  if (fx.grows) {
    const key = `${inst.id}:${handIndex}:${combat.turn}`;
    base += combat.grown[inst.id] || 0;
    combat.grown[inst.id] = (combat.grown[inst.id] || 0) + fx.grows;
    void key;
  }
  if (fx.dmgFromBlock) base = combat.block;
  if (fx.dmgPerDiscard) base = Math.min(fx.dmgPerDiscard * 5, fx.dmgPerDiscard * combat.discard.length);
  if (base > 0 || fx.dmgFromBlock) {
    for (const target of targets) {
      const hits = fx.hits || 1;
      for (let h = 0; h < hits && !target.dead; h++) {
        let hitBase = base;
        if (fx.doubleIfVuln && target.vuln > 0) hitBase *= 2;
        const dmg = previewHit(hitBase, combat, target);
        hurtEnemy(run, events, target, dmg, def.name);
      }
    }
  }
  for (const target of targets) {
    if (target.dead) continue;
    if (fx.cinder) { target.cinder += fx.cinder; events.push({ kind: 'status', enemy: target.id, what: 'cinder', amount: fx.cinder }); }
    if (fx.weak) { target.weak += fx.weak; events.push({ kind: 'status', enemy: target.id, what: 'weak', amount: fx.weak }); }
    if (fx.vuln) { target.vuln += fx.vuln; events.push({ kind: 'status', enemy: target.id, what: 'vuln', amount: fx.vuln }); }
  }
  if (fx.block) gainBlock(run, events, fx.block);
  if (fx.doubleBlock) gainBlock(run, events, combat.block);
  if (fx.str) { combat.str += fx.str; events.push({ kind: 'strength', amount: fx.str }); }
  if (fx.power) {
    combat.powers[fx.power] = (combat.powers[fx.power] || 0) + fx.amount;
    events.push({ kind: 'power', what: fx.power, amount: fx.amount });
  }
  if (fx.energy) combat.energy += fx.energy;
  if (fx.heal) {
    run.hp = Math.min(run.maxHp, run.hp + fx.heal);
    events.push({ kind: 'heal', amount: fx.heal });
  }
  if (fx.selfDmg) {
    run.hp -= fx.selfDmg;
    events.push({ kind: 'hurtPlayer', amount: fx.selfDmg, blocked: 0 });
    if (run.hp <= 0) { run.hp = 0; run.screen = 'over'; events.push({ kind: 'defeat' }); }
  }
  if (fx.addBurn) combat.discard.push({ id: 'burnpage', up: false });
  if (fx.draw) drawCards(run, events, fx.draw);

  if (fx.exhaust || def.type === 'power') combat.exhaust.push(inst);
  else combat.discard.push(inst);

  checkCombatEnd(run, events);
  return events;
}

export function usePotion(run, potionIndex, targetIndex = 0) {
  const events = [];
  const combat = run.combat;
  if (!combat || run.screen !== 'combat') return events;
  const id = run.potions[potionIndex];
  if (!id) return events;
  run.potions.splice(potionIndex, 1);
  events.push({ kind: 'potion', potion: id, name: POTIONS[id].name });
  const alive = combat.enemies.filter((e) => !e.dead);
  if (id === 'fire') {
    const target = combat.enemies[targetIndex]?.dead ? alive[0] : combat.enemies[targetIndex] || alive[0];
    if (target) hurtEnemy(run, events, target, 18, 'Starfire');
  } else if (id === 'block') gainBlock(run, events, 14);
  else if (id === 'energy') combat.energy += 2;
  else if (id === 'draw') drawCards(run, events, 3);
  else if (id === 'strength') combat.str += 2;
  else if (id === 'heal') {
    run.hp = Math.min(run.maxHp, run.hp + 12);
    events.push({ kind: 'heal', amount: 12 });
  }
  checkCombatEnd(run, events);
  return events;
}

function checkCombatEnd(run, events) {
  const combat = run.combat;
  if (!combat || run.screen !== 'combat') return;
  if (combat.enemies.every((e) => e.dead)) winCombat(run, events);
}

function winCombat(run, events) {
  const combat = run.combat;
  run.stats.battles++;
  if (combat.kind === 'elite') run.stats.elites++;
  if (hasRelic(run, 'fieldkit')) {
    run.hp = Math.min(run.maxHp, run.hp + 4);
    events.push({ kind: 'heal', amount: 4 });
  }
  events.push({ kind: 'victory', combatKind: combat.kind });
  if (combat.kind === 'boss') {
    run.screen = 'win';
    run.combat = null;
    return;
  }
  let gold = combat.kind === 'elite' ? nextInt(run, 55, 80) : nextInt(run, 18, 34);
  if (hasRelic(run, 'goldtooth')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.stats.goldEarned += gold;
  const choices = hasRelic(run, 'widechoice') ? 4 : 3;
  run.reward = {
    gold,
    cards: sample(run, REWARD_POOL, choices).map((id) => ({ id, up: false })),
    relic: combat.kind === 'elite' ? randomRelic(run) : null,
    potion: chance(run, 0.4) && run.potions.length < 3 ? pick(run, Object.keys(POTIONS)) : null,
    from: combat.kind,
  };
  run.combat = null;
  run.screen = 'reward';
  say(run, events, `Victory. +${gold} gold.`);
}

/** End the player's turn: discard, Burned Pages bite, enemies act. */
export function endTurn(run) {
  const events = [];
  const combat = run.combat;
  if (!combat || run.screen !== 'combat') return events;
  const burns = combat.hand.filter((c) => c.id === 'burnpage').length;
  if (burns) {
    run.hp -= burns * 2;
    events.push({ kind: 'hurtPlayer', amount: burns * 2, blocked: 0 });
    say(run, events, `Burned Pages sear you for ${burns * 2}.`);
    if (run.hp <= 0) { run.hp = 0; run.screen = 'over'; events.push({ kind: 'defeat' }); return events; }
  }
  combat.discard.push(...combat.hand);
  combat.hand = [];
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;

  // The Heart of the Atlas kindles everything before it acts.
  if (combat.powers.inferno) {
    for (const enemy of combat.enemies) if (!enemy.dead) enemy.cinder += combat.powers.inferno;
  }
  for (const enemy of combat.enemies) {
    if (enemy.dead || run.screen !== 'combat') continue;
    if (enemy.cinder > 0) {
      const tick = enemy.cinder + (hasRelic(run, 'emberheart') ? 1 : 0);
      say(run, events, `${enemy.name} burns for ${tick}.`);
      hurtEnemy(run, events, enemy, tick, 'Cinder');
      enemy.cinder = Math.max(0, enemy.cinder - 1);
      if (enemy.dead) continue;
    }
    enemy.block = 0;
    actEnemy(run, events, enemy);
    if (enemy.weak > 0) enemy.weak--;
    if (enemy.vuln > 0) enemy.vuln--;
    rollIntent(run, enemy);
  }
  checkCombatEnd(run, events);
  if (run.screen === 'combat') beginPlayerTurn(run, events);
  return events;
}

function actEnemy(run, events, enemy) {
  const combat = run.combat;
  const intent = enemy.intent;
  events.push({ kind: 'enemyAct', enemy: enemy.id, intent: intent.kind });
  if (intent.kind === 'attack') {
    for (let h = 0; h < (intent.hits || 1); h++) {
      if (run.screen !== 'combat') break;
      const dmg = previewHit(intent.dmg, enemy, combat);
      dealDamage(run, events, 'player', dmg, enemy);
    }
  } else if (intent.kind === 'block') {
    enemy.block += intent.amount;
    say(run, events, `${enemy.name} gains ${intent.amount} Block.`);
  } else if (intent.kind === 'buff') {
    enemy.str += intent.str;
    say(run, events, `${enemy.name} gains ${intent.str} Strength.`);
    // The Wyrm's second phase: below half health it enrages once.
    if (enemy.boss && enemy.phase === 0 && enemy.hp < enemy.maxHp / 2) {
      enemy.phase = 1;
      enemy.str += 3;
      say(run, events, 'Vesskar’s wings ignite — it is enraged!');
      events.push({ kind: 'enrage' });
    }
  } else if (intent.kind === 'debuff') {
    if (intent.weak) combat.weak += intent.weak;
    if (intent.vuln) combat.vuln += intent.vuln;
    say(run, events, `${enemy.name} hexes you.`);
  } else if (intent.kind === 'cinder') {
    combat.cinder += intent.amount;
    say(run, events, `${enemy.name} sets your charts alight (${intent.amount} Cinder).`);
  }
}

// ---------------------------------------------------------------------------
// Rewards, shop, rest, events
// ---------------------------------------------------------------------------
export function randomRelic(run) {
  const unowned = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  return unowned.length ? pick(run, unowned) : null;
}

export function gainRelic(run, id, events = []) {
  if (!id || run.relics.includes(id)) return events;
  run.relics.push(id);
  if (id === 'ironboots') {
    run.maxHp += 10;
    run.hp = Math.min(run.maxHp, run.hp + 10);
  }
  events.push({ kind: 'relic', relic: id, name: RELICS[id].name });
  say(run, events, `Relic gained: ${RELICS[id].name}.`);
  return events;
}

/** Take reward card `index`, or -1 to skip. Collects relic/potion too. */
export function takeReward(run, index) {
  const events = [];
  if (!run.reward) return events;
  if (index >= 0 && run.reward.cards[index]) {
    const card = run.reward.cards[index];
    run.deck.push(card);
    events.push({ kind: 'gainCard', card: card.id, name: CARDS[card.id].name });
    say(run, events, `Added ${CARDS[card.id].name} to your deck.`);
  }
  if (run.reward.relic) gainRelic(run, run.reward.relic, events);
  if (run.reward.potion && run.potions.length < 3) {
    run.potions.push(run.reward.potion);
    events.push({ kind: 'gainPotion', potion: run.reward.potion });
  }
  run.reward = null;
  run.screen = 'map';
  return events;
}

const RARITY_PRICE = { common: 48, uncommon: 78, rare: 150 };
export function makeShop(run) {
  const discount = hasRelic(run, 'haggle') ? 0.75 : 1;
  const cards = sample(run, REWARD_POOL, 5).map((id) => ({
    card: { id, up: false },
    price: Math.round((RARITY_PRICE[CARDS[id].rarity] + nextInt(run, -8, 12)) * discount),
    sold: false,
  }));
  const relic = randomRelic(run);
  return {
    cards,
    relic: relic ? { id: relic, price: Math.round(nextInt(run, 140, 180) * discount), sold: false } : null,
    potion: { id: pick(run, Object.keys(POTIONS)), price: Math.round(48 * discount), sold: false },
    removePrice: Math.round(75 * discount),
    removed: false,
  };
}

export function shopBuyCard(run, index) {
  const events = [];
  const item = run.shop?.cards[index];
  if (!item || item.sold || run.gold < item.price) return events;
  run.gold -= item.price;
  item.sold = true;
  run.deck.push(item.card);
  events.push({ kind: 'gainCard', card: item.card.id, name: CARDS[item.card.id].name });
  return events;
}

export function shopBuyRelic(run) {
  const events = [];
  const item = run.shop?.relic;
  if (!item || item.sold || run.gold < item.price) return events;
  run.gold -= item.price;
  item.sold = true;
  gainRelic(run, item.id, events);
  return events;
}

export function shopBuyPotion(run) {
  const events = [];
  const item = run.shop?.potion;
  if (!item || item.sold || run.gold < item.price || run.potions.length >= 3) return events;
  run.gold -= item.price;
  item.sold = true;
  run.potions.push(item.id);
  events.push({ kind: 'gainPotion', potion: item.id });
  return events;
}

export function shopRemoveCard(run, deckIndex) {
  const events = [];
  if (!run.shop || run.shop.removed || run.gold < run.shop.removePrice) return events;
  if (!run.deck[deckIndex]) return events;
  run.gold -= run.shop.removePrice;
  run.shop.removed = true;
  const [gone] = run.deck.splice(deckIndex, 1);
  events.push({ kind: 'removeCard', card: gone.id, name: CARDS[gone.id].name });
  return events;
}

export function leaveShop(run) {
  run.shop = null;
  run.screen = 'map';
  return [];
}

/** Rest: 'heal' or upgrade deck[deckIndex]. */
export function restChoice(run, mode, deckIndex = -1) {
  const events = [];
  if (mode === 'heal') {
    const frac = hasRelic(run, 'calmrest') ? 0.5 : 0.3;
    const amount = Math.round(run.maxHp * frac);
    run.hp = Math.min(run.maxHp, run.hp + amount);
    events.push({ kind: 'heal', amount });
    say(run, events, `You rest and heal ${amount} HP.`);
  } else if (mode === 'upgrade' && run.deck[deckIndex] && !run.deck[deckIndex].up) {
    run.deck[deckIndex].up = true;
    events.push({ kind: 'upgrade', card: run.deck[deckIndex].id });
    say(run, events, `${CARDS[run.deck[deckIndex].id].name} is upgraded.`);
  } else {
    return events;
  }
  run.screen = 'map';
  return events;
}

export function eventChoice(run, index) {
  const events = [];
  const choice = run.event?.choices[index];
  if (!choice || run.eventResult) return events;
  if (choice.need?.gold && run.gold < choice.need.gold) return events;
  const fx = choice.fx;
  if (fx.gold) {
    run.gold = Math.max(0, run.gold + fx.gold);
    if (fx.gold > 0) run.stats.goldEarned += fx.gold;
  }
  if (fx.heal) { run.hp = Math.min(run.maxHp, run.hp + fx.heal); events.push({ kind: 'heal', amount: fx.heal }); }
  if (fx.hurt) {
    run.hp -= fx.hurt;
    events.push({ kind: 'hurtPlayer', amount: fx.hurt, blocked: 0 });
    if (run.hp <= 0) { run.hp = 0; run.screen = 'over'; events.push({ kind: 'defeat' }); }
  }
  if (fx.maxHp) { run.maxHp += fx.maxHp; run.hp += fx.maxHp; }
  if (fx.card) {
    const id = pick(run, REWARD_POOL);
    run.deck.push({ id, up: false });
    events.push({ kind: 'gainCard', card: id, name: CARDS[id].name });
  }
  if (fx.relic) gainRelic(run, randomRelic(run), events);
  if (fx.potion && run.potions.length < 3) run.potions.push(pick(run, Object.keys(POTIONS)));
  if (fx.upgradeRandom) {
    const plain = run.deck.filter((c) => !c.up && CARDS[c.id].rarity !== 'status');
    if (plain.length) {
      const card = pick(run, plain);
      card.up = true;
      events.push({ kind: 'upgrade', card: card.id });
    }
  }
  if (fx.removeRandom && run.deck.length > 5) {
    const index2 = nextInt(run, 0, run.deck.length - 1);
    const [gone] = run.deck.splice(index2, 1);
    events.push({ kind: 'removeCard', card: gone.id, name: CARDS[gone.id].name });
  }
  run.eventResult = choice.result;
  return events;
}

export function leaveEvent(run) {
  run.event = null;
  run.eventResult = null;
  if (run.screen !== 'over') run.screen = 'map';
  return [];
}

/** Final score for the win/lose screens. */
export function score(run) {
  return Math.round(
    run.floor * 120 + run.stats.battles * 60 + run.stats.elites * 250
    + run.hp * 8 + run.gold + run.relics.length * 90
    + (run.screen === 'win' ? 1500 : 0),
  );
}
