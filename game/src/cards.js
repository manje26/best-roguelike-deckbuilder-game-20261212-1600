// The content tables for Cinder Atlas: cards, enemies, relics, potions, events.
//
// Design notes (the deckbuilder in one page):
//  * Three verbs carry the whole game — Strike (damage), Guard (Block) and
//    Kindle (Cinder, a damage-over-time that ticks at the start of the
//    enemy's turn). Everything else is a twist on those: multi-hits reward
//    Strength, Expose (Vulnerable) rewards burst, Weak blunts intents.
//  * Rarity is about shape, not just size: commons are efficient, uncommons
//    change the rules (powers, Exhaust engines), rares are run-defining.
//  * Every card has an upgraded form (rest sites and some events), written
//    as `up` overrides merged over the base effect, so the engine stays
//    generic and the tables stay readable.
//  * Enemies telegraph one intent at a time and follow loose patterns, so a
//    fight is a small puzzle: block the big hit, race the buffer, cleanse
//    nothing — there is no cleanse, Weak and Vulnerable must be played around.

export const CARDS = {
  // ---- starter deck -------------------------------------------------------
  strike:   { name: 'Surveyor’s Cut', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', hue: 18,  icon: 'blade',
              text: 'Deal 6 damage.', fx: { dmg: 6 }, up: { dmg: 9 }, upText: 'Deal 9 damage.' },
  guard:    { name: 'Charted Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'self', hue: 205, icon: 'shield',
              text: 'Gain 5 Block.', fx: { block: 5 }, up: { block: 8 }, upText: 'Gain 8 Block.' },
  kindle:   { name: 'Kindle', cost: 1, type: 'skill', rarity: 'starter', target: 'enemy', hue: 32, icon: 'flame',
              text: 'Apply 3 Cinder.', fx: { cinder: 3 }, up: { cinder: 5 }, upText: 'Apply 5 Cinder.' },

  // ---- commons ------------------------------------------------------------
  cleave:   { name: 'Horizon Cleave', cost: 1, type: 'attack', rarity: 'common', target: 'all', hue: 14, icon: 'arc',
              text: 'Deal 7 damage to ALL enemies.', fx: { dmg: 7 }, up: { dmg: 10 }, upText: 'Deal 10 damage to ALL enemies.' },
  jab:      { name: 'Twin Needles', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', hue: 350, icon: 'needles',
              text: 'Deal 3 damage twice.', fx: { dmg: 3, hits: 2 }, up: { dmg: 4 }, upText: 'Deal 4 damage twice.' },
  heavy:    { name: 'Falling Meridian', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', hue: 8, icon: 'meteor',
              text: 'Deal 15 damage.', fx: { dmg: 15 }, up: { dmg: 20 }, upText: 'Deal 20 damage.' },
  pommel:   { name: 'Pommel Note', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', hue: 40, icon: 'book',
              text: 'Deal 8 damage. Draw 1 card.', fx: { dmg: 8, draw: 1 }, up: { dmg: 10, draw: 2 }, upText: 'Deal 10 damage. Draw 2 cards.' },
  trip:     { name: 'Loose Scree', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', hue: 90, icon: 'stones',
              text: 'Deal 5 damage. Apply 2 Weak.', fx: { dmg: 5, weak: 2 }, up: { dmg: 7, weak: 3 }, upText: 'Deal 7 damage. Apply 3 Weak.' },
  emberdart:{ name: 'Ember Dart', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', hue: 28, icon: 'dart',
              text: 'Deal 3 damage. Apply 1 Cinder.', fx: { dmg: 3, cinder: 1 }, up: { dmg: 5, cinder: 2 }, upText: 'Deal 5 damage. Apply 2 Cinder.' },
  shrug:    { name: 'Windbreak', cost: 1, type: 'skill', rarity: 'common', target: 'self', hue: 190, icon: 'wall',
              text: 'Gain 8 Block. Draw 1 card.', fx: { block: 8, draw: 1 }, up: { block: 11 }, upText: 'Gain 11 Block. Draw 1 card.' },
  brace:    { name: 'Rooted Stance', cost: 2, type: 'skill', rarity: 'common', target: 'self', hue: 160, icon: 'root',
              text: 'Gain 14 Block.', fx: { block: 14 }, up: { block: 18 }, upText: 'Gain 18 Block.' },
  survey:   { name: 'Wide Survey', cost: 1, type: 'skill', rarity: 'common', target: 'self', hue: 250, icon: 'eye',
              text: 'Draw 2 cards.', fx: { draw: 2 }, up: { draw: 3 }, upText: 'Draw 3 cards.' },
  expose:   { name: 'Mark the Fault', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', hue: 280, icon: 'crack',
              text: 'Apply 2 Vulnerable.', fx: { vuln: 2 }, up: { vuln: 3 }, upText: 'Apply 3 Vulnerable.' },
  ashveil:  { name: 'Ash Veil', cost: 1, type: 'skill', rarity: 'common', target: 'all', hue: 220, icon: 'veil',
              text: 'Apply 1 Weak to ALL enemies. Gain 4 Block.', fx: { weak: 1, block: 4 }, up: { weak: 2, block: 6 },
              upText: 'Apply 2 Weak to ALL enemies. Gain 6 Block.' },
  stoke:    { name: 'Stoke', cost: 1, type: 'skill', rarity: 'common', target: 'self', hue: 36, icon: 'bellows',
              text: 'Gain 1 Energy. Draw 1 card. Exhaust.', fx: { energy: 1, draw: 1, exhaust: true },
              up: { energy: 2 }, upText: 'Gain 2 Energy. Draw 1 card. Exhaust.' },

  // ---- uncommons ----------------------------------------------------------
  whirl:    { name: 'Cyclone Ledger', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', hue: 175, icon: 'cyclone',
              text: 'Deal 6 damage to ALL enemies twice.', fx: { dmg: 6, hits: 2 }, up: { dmg: 8 }, upText: 'Deal 8 damage to ALL enemies twice.' },
  uppercut: { name: 'Faultline Blow', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', hue: 20, icon: 'fist',
              text: 'Deal 12 damage. Apply 1 Weak and 1 Vulnerable.', fx: { dmg: 12, weak: 1, vuln: 1 },
              up: { dmg: 15, weak: 2, vuln: 2 }, upText: 'Deal 15 damage. Apply 2 Weak and 2 Vulnerable.' },
  rampage:  { name: 'Growing Grudge', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', hue: 340, icon: 'grudge',
              text: 'Deal 7 damage. This card deals +4 more each time it is played this combat.',
              fx: { dmg: 7, grows: 4 }, up: { dmg: 9, grows: 6 }, upText: 'Deal 9 damage. +6 more each time it is played this combat.' },
  shieldbash:{ name: 'Atlas Slam', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', hue: 200, icon: 'atlas',
              text: 'Deal damage equal to your Block.', fx: { dmgFromBlock: true }, up: { draw: 1 },
              upText: 'Deal damage equal to your Block. Draw 1 card.' },
  finisher: { name: 'Last Entry', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', hue: 45, icon: 'quill',
              text: 'Deal 5 damage for each card in your discard pile (max 25).', fx: { dmgPerDiscard: 5 },
              up: { dmgPerDiscard: 7 }, upText: 'Deal 7 damage for each card in your discard pile (max 35).' },
  pyre:     { name: 'Signal Pyre', cost: 1, type: 'skill', rarity: 'uncommon', target: 'all', hue: 30, icon: 'pyre',
              text: 'Apply 3 Cinder to ALL enemies.', fx: { cinder: 3 }, up: { cinder: 4 }, upText: 'Apply 4 Cinder to ALL enemies.' },
  focus:    { name: 'Iron Compass', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', hue: 55, icon: 'compass',
              text: 'Gain 2 Strength.', fx: { str: 2 }, up: { str: 3 }, upText: 'Gain 3 Strength.' },
  ward:     { name: 'Standing Ward', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', hue: 195, icon: 'ward',
              text: 'At the start of your turn, gain 3 Block.', fx: { power: 'ward', amount: 3 },
              up: { amount: 4 }, upText: 'At the start of your turn, gain 4 Block.' },
  thorns:   { name: 'Briar Binding', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', hue: 120, icon: 'briar',
              text: 'Whenever you are attacked, deal 3 damage back.', fx: { power: 'thorns', amount: 3 },
              up: { amount: 5 }, upText: 'Whenever you are attacked, deal 5 damage back.' },
  adrenaline:{ name: 'Second Wind', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', hue: 150, icon: 'wind',
              text: 'Gain 1 Energy. Draw 2 cards. Exhaust.', fx: { energy: 1, draw: 2, exhaust: true },
              up: { energy: 2 }, upText: 'Gain 2 Energy. Draw 2 cards. Exhaust.' },
  mend:     { name: 'Field Dressing', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', hue: 330, icon: 'cross',
              text: 'Heal 6 HP. Exhaust.', fx: { heal: 6, exhaust: true }, up: { heal: 9 }, upText: 'Heal 9 HP. Exhaust.' },
  entrench: { name: 'Double the Wall', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', hue: 210, icon: 'doublewall',
              text: 'Double your Block.', fx: { doubleBlock: true }, up: { draw: 1 }, upText: 'Double your Block. Draw 1 card.' },
  sacrifice:{ name: 'Blood Ink', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', hue: 355, icon: 'ink',
              text: 'Lose 3 HP. Gain 2 Energy. Draw 2 cards. Exhaust.', fx: { selfDmg: 3, energy: 2, draw: 2, exhaust: true },
              up: { draw: 3 }, upText: 'Lose 3 HP. Gain 2 Energy. Draw 3 cards. Exhaust.' },
  immolate: { name: 'Immolate the Map', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', hue: 12, icon: 'inferno',
              text: 'Deal 12 damage to ALL enemies. Add a Burned Page to your discard.',
              fx: { dmg: 12, addBurn: true }, up: { dmg: 16 }, upText: 'Deal 16 damage to ALL enemies. Add a Burned Page to your discard.' },
  burnpage: { name: 'Burned Page', cost: 0, type: 'status', rarity: 'status', target: 'self', hue: 0, icon: 'page',
              text: 'Unplayable. At the end of your turn, take 2 damage.', fx: { unplayable: true, endTurnDmg: 2 },
              up: {}, upText: 'Unplayable.' },

  // ---- rares --------------------------------------------------------------
  meteor:   { name: 'Starfall', cost: 3, type: 'attack', rarity: 'rare', target: 'all', hue: 265, icon: 'starfall',
              text: 'Deal 20 damage to ALL enemies. Apply 3 Cinder to ALL.', fx: { dmg: 20, cinder: 3 },
              up: { dmg: 26, cinder: 4 }, upText: 'Deal 26 damage to ALL enemies. Apply 4 Cinder to ALL.' },
  execution:{ name: 'Closing the Atlas', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', hue: 300, icon: 'closing',
              text: 'Deal 16 damage. Double it if the enemy is Vulnerable.', fx: { dmg: 16, doubleIfVuln: true },
              up: { dmg: 22 }, upText: 'Deal 22 damage. Double it if the enemy is Vulnerable.' },
  storm:    { name: 'Needle Storm', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', hue: 185, icon: 'storm',
              text: 'Deal 4 damage 4 times.', fx: { dmg: 4, hits: 4 }, up: { dmg: 5 }, upText: 'Deal 5 damage 4 times.' },
  phoenix:  { name: 'Phoenix Margin', cost: 2, type: 'power', rarity: 'rare', target: 'self', hue: 38, icon: 'phoenix',
              text: 'Heal 8 HP. Gain 2 Strength. At the start of your turn, heal 2 HP.',
              fx: { heal: 8, str: 2, power: 'regen', amount: 2 }, up: { heal: 12, amount: 3 },
              upText: 'Heal 12 HP. Gain 2 Strength. At the start of your turn, heal 3 HP.' },
  bulwark:  { name: 'The Ninth Wall', cost: 2, type: 'skill', rarity: 'rare', target: 'self', hue: 215, icon: 'ninthwall',
              text: 'Gain 22 Block. Draw 1 card.', fx: { block: 22, draw: 1 }, up: { block: 28 }, upText: 'Gain 28 Block. Draw 1 card.' },
  timewarp: { name: 'Fold the Page', cost: 1, type: 'skill', rarity: 'rare', target: 'self', hue: 275, icon: 'fold',
              text: 'Draw 3 cards. Gain 1 Energy. Exhaust.', fx: { draw: 3, energy: 1, exhaust: true },
              up: { draw: 4 }, upText: 'Draw 4 cards. Gain 1 Energy. Exhaust.' },
  inferno:  { name: 'Heart of the Atlas', cost: 2, type: 'power', rarity: 'rare', target: 'self', hue: 24, icon: 'heart',
              text: 'At the start of each enemy turn, ALL enemies gain 2 Cinder.', fx: { power: 'inferno', amount: 2 },
              up: { amount: 3 }, upText: 'At the start of each enemy turn, ALL enemies gain 3 Cinder.' },
  juggernaut:{ name: 'Walking Bastion', cost: 2, type: 'power', rarity: 'rare', target: 'self', hue: 170, icon: 'bastion',
              text: 'Whenever you gain Block, deal 4 damage to a random enemy.', fx: { power: 'juggernaut', amount: 4 },
              up: { amount: 6 }, upText: 'Whenever you gain Block, deal 6 damage to a random enemy.' },
};

/** Card instance: { id, up } — the deck is a list of these. */
export function cardDef(inst) {
  const base = CARDS[inst.id];
  if (!inst.up) return { ...base, fx: { ...base.fx }, up: false };
  return {
    ...base,
    name: `${base.name}+`,
    text: base.upText || base.text,
    fx: { ...base.fx, ...base.up },
    up: true,
  };
}

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'kindle',
].map((id) => ({ id, up: false }));

export const REWARD_POOL = Object.keys(CARDS).filter(
  (id) => !['starter', 'status'].includes(CARDS[id].rarity),
);

// ---------------------------------------------------------------------------
// Enemies. `moves` is the intent pattern the engine cycles through with a
// little seeded jitter; kinds: attack / block / buff (Strength) / debuff
// (Weak or Vulnerable on the player) / cinder (Cinder on the player) /
// summon (boss only). `shape` picks the procedural silhouette in render.js.
// ---------------------------------------------------------------------------
export const ENEMIES = {
  ashimp:   { name: 'Ash Imp', shape: 'imp', hp: [24, 30], hue: 24, moves: [
    { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 4, hits: 2 }, { kind: 'debuff', weak: 1 } ] },
  cindermoth:{ name: 'Cinder Moth', shape: 'moth', hp: [20, 26], hue: 42, moves: [
    { kind: 'cinder', amount: 2 }, { kind: 'attack', dmg: 7 }, { kind: 'block', amount: 8 } ] },
  tollgolem:{ name: 'Toll Golem', shape: 'golem', hp: [42, 50], hue: 210, moves: [
    { kind: 'attack', dmg: 9 }, { kind: 'block', amount: 12 }, { kind: 'attack', dmg: 13 } ] },
  mapwraith:{ name: 'Map Wraith', shape: 'wraith', hp: [30, 38], hue: 265, moves: [
    { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 8 }, { kind: 'attack', dmg: 5, hits: 2 } ] },
  briarwolf:{ name: 'Briar Wolf', shape: 'wolf', hp: [34, 42], hue: 120, moves: [
    { kind: 'attack', dmg: 8 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 6, hits: 2 } ] },
  lanternjaw:{ name: 'Lanternjaw', shape: 'jaw', hp: [38, 46], hue: 52, moves: [
    { kind: 'attack', dmg: 11 }, { kind: 'cinder', amount: 3 }, { kind: 'block', amount: 10 } ] },
  quillknight:{ name: 'Quill Knight', shape: 'knight', hp: [48, 58], hue: 200, moves: [
    { kind: 'block', amount: 14 }, { kind: 'attack', dmg: 12 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 7, hits: 2 } ] },
  embercult:{ name: 'Ember Acolyte', shape: 'cultist', hp: [28, 34], hue: 10, moves: [
    { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 6 }, { kind: 'cinder', amount: 2 } ] },
  // elites
  vaultkeeper:{ name: 'The Vault Keeper', shape: 'keeper', hp: [78, 88], hue: 45, elite: true, moves: [
    { kind: 'attack', dmg: 14 }, { kind: 'block', amount: 18 }, { kind: 'attack', dmg: 8, hits: 2 }, { kind: 'buff', str: 2 } ] },
  stormherald:{ name: 'Storm Herald', shape: 'herald', hp: [70, 80], hue: 185, elite: true, moves: [
    { kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'attack', dmg: 16 }, { kind: 'block', amount: 14 } ] },
  pyrebishop:{ name: 'Pyre Bishop', shape: 'bishop', hp: [74, 84], hue: 355, elite: true, moves: [
    { kind: 'cinder', amount: 4 }, { kind: 'attack', dmg: 13 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 9, hits: 2 } ] },
  // boss
  atlaswyrm:{ name: 'Vesskar, the Atlas Wyrm', shape: 'wyrm', hp: [152, 152], hue: 18, boss: true, moves: [
    { kind: 'attack', dmg: 15 }, { kind: 'cinder', amount: 4 }, { kind: 'attack', dmg: 7, hits: 3 },
    { kind: 'block', amount: 22 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 21 } ] },
};

export const NORMAL_ENCOUNTERS = [
  ['ashimp'], ['cindermoth'], ['ashimp', 'cindermoth'], ['tollgolem'],
  ['mapwraith'], ['briarwolf'], ['embercult', 'ashimp'], ['lanternjaw'],
  ['quillknight'], ['briarwolf', 'cindermoth'], ['mapwraith', 'embercult'],
  ['tollgolem', 'ashimp'], ['quillknight', 'cindermoth'], ['lanternjaw', 'mapwraith'],
];
export const ELITE_ENCOUNTERS = [['vaultkeeper'], ['stormherald'], ['pyrebishop']];
export const BOSS_ENCOUNTER = ['atlaswyrm'];

// ---------------------------------------------------------------------------
// Relics: passive run-changers. Hooks are read by the engine by id.
// ---------------------------------------------------------------------------
export const RELICS = {
  lantern:  { name: 'Cartographer’s Lantern', icon: 'lantern', text: 'Start each combat with 6 Block.' },
  whetstone:{ name: 'Whetstone Charm', icon: 'stone', text: 'Start each combat with 1 Strength.' },
  deeppocket:{ name: 'Deep Pockets', icon: 'pocket', text: 'Draw 1 extra card on your first turn.' },
  emberheart:{ name: 'Ember Heart', icon: 'heart', text: 'Your Cinder deals +1 damage per tick.' },
  goldtooth:{ name: 'Gold Tooth', icon: 'tooth', text: 'Gain 25% more gold from battles.' },
  fieldkit: { name: 'Field Kit', icon: 'kit', text: 'Heal 4 HP after each battle.' },
  haggle:   { name: 'Haggler’s Coin', icon: 'coin', text: 'Shop prices are 25% lower.' },
  widechoice:{ name: 'Wide Margins', icon: 'margin', text: 'Card rewards offer 4 choices instead of 3.' },
  ironboots:{ name: 'Iron Boots', icon: 'boot', text: 'Gain 10 max HP. Heal 10.' },
  thornring:{ name: 'Thorn Ring', icon: 'ring', text: 'Deal 2 damage back whenever attacked.' },
  secondbell:{ name: 'Second Bell', icon: 'bell', text: 'Gain 1 extra Energy on your first turn.' },
  calmrest: { name: 'Calm Rest', icon: 'moon', text: 'Resting heals 50% of max HP instead of 30%.' },
};

export const POTIONS = {
  fire:    { name: 'Bottled Starfire', icon: 'flame', text: 'Deal 18 damage to an enemy.', target: 'enemy' },
  block:   { name: 'Stonewater Draught', icon: 'shield', text: 'Gain 14 Block.', target: 'self' },
  energy:  { name: 'Quicklime Tonic', icon: 'bolt', text: 'Gain 2 Energy.', target: 'self' },
  draw:    { name: 'Clarity Elixir', icon: 'eye', text: 'Draw 3 cards.', target: 'self' },
  strength:{ name: 'Ogre’s Ink', icon: 'fist', text: 'Gain 2 Strength.', target: 'self' },
  heal:    { name: 'Mending Salve', icon: 'cross', text: 'Heal 12 HP.', target: 'self' },
};

// ---------------------------------------------------------------------------
// Events: a paragraph and 2–3 choices. Effects are interpreted by the engine:
// gold / heal / hurt / maxHp / card (random reward) / relic / upgradeRandom /
// removeRandom / potion / nothing. `risk` shows the gamble in the text.
// ---------------------------------------------------------------------------
export const EVENTS = [
  { id: 'shrine', title: 'The Half-Burned Shrine',
    body: 'A shrine to the First Cartographer stands in a ring of cold ash. Its offering bowl is empty; its prayer flags still flutter, unburned, in a wind that smells of rain.',
    choices: [
      { label: 'Leave 40 gold', fx: { gold: -40, heal: 18 }, need: { gold: 40 }, result: 'Warmth returns to your hands. You heal 18 HP.' },
      { label: 'Pray for guidance', fx: { upgradeRandom: true }, result: 'A route you had not seen inked itself across your best card. It is upgraded.' },
      { label: 'Take the prayer flags', fx: { gold: 55, hurt: 6 }, result: 'The flags are woven with gold thread — and thorns. +55 gold, take 6 damage.' },
    ] },
  { id: 'cart', title: 'The Overturned Cart',
    body: 'A merchant’s cart lies axle-up in the scree, crates spilled. Something glints under the canvas. The mule is gone; its harness bells ring somewhere below.',
    choices: [
      { label: 'Search the crates', fx: { potion: true, gold: 30 }, result: 'A sealed potion and a purse of small coins. +30 gold.' },
      { label: 'Right the cart and wait', fx: { relic: true }, result: 'The merchant returns at dusk, astonished, and presses a relic into your hands.' },
      { label: 'Walk on', fx: {}, result: 'The bells fade. The road keeps its own counsel.' },
    ] },
  { id: 'well', title: 'The Ink Well',
    body: 'A well of black ink bubbles in a hollow of white stone. Cartographers whisper that it edits whatever is dipped in it — a page, a memory, a name.',
    choices: [
      { label: 'Dip a card', fx: { removeRandom: true }, result: 'The ink takes one card from your deck and keeps it. Your deck is leaner.' },
      { label: 'Dip your hand', fx: { maxHp: 6, hurt: 4 }, result: 'Your lines redraw themselves, stronger. +6 max HP, take 4 damage.' },
      { label: 'Bottle some ink', fx: { card: true }, result: 'The bottled ink writes a new card into your deck as you watch.' },
    ] },
  { id: 'camp', title: 'Abandoned Survey Camp',
    body: 'Tents, a cold fire, a tripod still aimed at the burning horizon. Whoever surveyed this ridge left in a hurry — or was edited out of it.',
    choices: [
      { label: 'Rest in the tents', fx: { heal: 14 }, result: 'You sleep without dreaming. Heal 14 HP.' },
      { label: 'Study the survey notes', fx: { upgradeRandom: true }, result: 'Their marginalia improves one of your cards. It is upgraded.' },
      { label: 'Strip the camp for supplies', fx: { gold: 70 }, result: 'Brass, canvas, lamp oil — all saleable. +70 gold.' },
    ] },
  { id: 'wyrm', title: 'A Scale of the Wyrm',
    body: 'A scale the size of a shield lies across the path, still warm, its edge engraved with a coastline that does not exist yet.',
    choices: [
      { label: 'Take the scale', fx: { relic: true, hurt: 8 }, result: 'It burns through your glove, but it is yours. Gain a relic, take 8 damage.' },
      { label: 'Trace the coastline', fx: { card: true }, result: 'Tracing it teaches your hand a new technique. Gain a card.' },
      { label: 'Leave it', fx: { heal: 8 }, result: 'You sit a while in its warmth. Heal 8 HP.' },
    ] },
];
