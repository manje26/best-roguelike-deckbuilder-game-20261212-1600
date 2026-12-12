// Procedural art for Cinder Atlas — every pixel is drawn in code.
//
// The look: a dusk sky over floating, burning islands; ink-and-parchment UI
// with ember-gold trim; creatures as layered silhouettes with glowing eyes.
// No image files, no fonts beyond the system serif/sans, so the game plays
// offline from static files and the dossier stays small. Shapes are built
// from ellipses, arcs and polygons keyed by a `shape` name from cards.js,
// which keeps each enemy recognisable at screenshot size.

import { visualStream } from './random.js';

export const INK = '#f3e5c8';
export const GOLD = '#e8b34b';
export const EMBER = '#ff7a3c';
export const PANEL = 'rgba(24,18,32,0.88)';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, r = 14) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  rr(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(4, r - 4));
  ctx.strokeStyle = 'rgba(232,179,75,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function text(ctx, str, x, y, size = 16, color = INK, align = 'left', weight = '400', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, size = 14, color = INK, align = 'left') {
  ctx.font = `400 ${size}px Georgia, serif`;
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, align));
  return lines.length;
}

/** Dusk sky, moon, drifting islands, stars. `t` is seconds for parallax. */
export function drawSky(ctx, W, H, t, seed = 'atlas') {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#171233');
  grad.addColorStop(0.45, '#3a2150');
  grad.addColorStop(0.72, '#8a3b4a');
  grad.addColorStop(1, '#d97a3f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rand = visualStream(seed);
  // stars fade near the horizon
  for (let i = 0; i < 130; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.55;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(255,240,210,${0.55 * tw * (1 - y / (H * 0.6))})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // moon with a bite of cloud
  const mx = W * 0.84;
  const my = H * 0.16;
  const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
  glow.addColorStop(0, 'rgba(255,230,180,0.5)');
  glow.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - 140, my - 140, 280, 280);
  ctx.fillStyle = '#f7e3b0';
  ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(58,33,80,0.35)';
  ctx.beginPath(); ctx.arc(mx - 14, my - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 12, my + 14, 6, 0, Math.PI * 2); ctx.fill();

  // three layers of floating islands, nearer = darker and lower
  const layers = [
    { y: 0.52, s: 0.55, color: 'rgba(74,44,86,0.75)', speed: 3 },
    { y: 0.64, s: 0.85, color: 'rgba(52,30,64,0.9)', speed: 6 },
    { y: 0.8, s: 1.25, color: '#2a1a38', speed: 10 },
  ];
  layers.forEach((layer, li) => {
    const r = visualStream(`${seed}-islands-${li}`);
    for (let i = 0; i < 6; i++) {
      const baseX = r() * (W + 320) - 160;
      const x = ((baseX + t * layer.speed) % (W + 320)) - 160;
      const y = H * layer.y + (r() - 0.5) * 70 + Math.sin(t * 0.4 + i * 2.1 + li) * 5;
      drawIsland(ctx, x, y, (90 + r() * 130) * layer.s, layer.color, r);
    }
  });

  // foreground ledge the combatants stand on
  const ledge = ctx.createLinearGradient(0, H * 0.78, 0, H);
  ledge.addColorStop(0, '#3d2748');
  ledge.addColorStop(1, '#191024');
  ctx.fillStyle = ledge;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.82);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, H * 0.82 + Math.sin(x * 0.011 + 2) * 10);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,150,80,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.82);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H * 0.82 + Math.sin(x * 0.011 + 2) * 10);
  ctx.stroke();
}

function drawIsland(ctx, x, y, w, color, rand) {
  const h = w * 0.32;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y - h * 0.55, x + w / 2, y);
  ctx.quadraticCurveTo(x + w * 0.18, y + h * 0.9, x, y + h * 1.7);
  ctx.quadraticCurveTo(x - w * 0.22, y + h * 0.85, x - w / 2, y);
  ctx.fill();
  // a pine or a ruin on top
  const tx = x + (rand() - 0.5) * w * 0.5;
  if (rand() < 0.6) {
    ctx.beginPath();
    ctx.moveTo(tx, y - h * 0.28 - 26);
    ctx.lineTo(tx + 9, y - h * 0.28);
    ctx.lineTo(tx - 9, y - h * 0.28);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(tx - 3, y - h * 0.28 - 30, 6, 30);
    ctx.fillRect(tx - 12, y - h * 0.28 - 34, 24, 5);
  }
  // ember cracks
  ctx.strokeStyle = 'rgba(255,122,60,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.16, y + h * 0.25);
  ctx.lineTo(x - w * 0.04, y + h * 0.62);
  ctx.lineTo(x + w * 0.08, y + h * 0.95);
  ctx.stroke();
}

/** Rising ember particles, drawn from the UI particle list. */
export function drawEmbers(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(255,${140 + Math.floor(p.heat * 80)},60,${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Icons: one small glyph vocabulary shared by cards, relics, potions, nodes.
// Each icon is a few strokes inside a soft disc, tinted by hue.
// ---------------------------------------------------------------------------
const ICON_KIND = {
  blade: 'blade', needles: 'blade', dart: 'blade', quill: 'blade',
  shield: 'shield', wall: 'shield', ward: 'shield', doublewall: 'shield', ninthwall: 'shield', bastion: 'shield',
  flame: 'flame', pyre: 'flame', inferno: 'flame', heart: 'flame', phoenix: 'flame', lantern: 'flame',
  arc: 'arc', cyclone: 'arc', storm: 'arc', wind: 'arc', veil: 'arc',
  meteor: 'star', starfall: 'star', closing: 'star',
  book: 'book', page: 'book', margin: 'book', fold: 'book',
  stones: 'stones', root: 'stones', briar: 'stones', stone: 'stones',
  eye: 'eye', compass: 'eye', atlas: 'eye',
  crack: 'crack', grudge: 'crack', ink: 'crack',
  bellows: 'bolt', bolt: 'bolt', fist: 'fist', cross: 'cross',
  pocket: 'bag', kit: 'bag', boot: 'bag',
  tooth: 'gem', coin: 'gem', ring: 'gem',
  bell: 'bell', moon: 'moon',
};

export function drawIcon(ctx, icon, x, y, size, hue = 40) {
  const kind = ICON_KIND[icon] || 'star';
  const s = size / 2;
  ctx.save();
  ctx.translate(x, y);
  const disc = ctx.createRadialGradient(-s * 0.3, -s * 0.3, 2, 0, 0, s * 1.15);
  disc.addColorStop(0, `hsla(${hue},80%,72%,0.95)`);
  disc.addColorStop(1, `hsla(${hue},75%,38%,0.95)`);
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.75)';
  ctx.lineWidth = Math.max(1, size * 0.045);
  ctx.stroke();
  ctx.strokeStyle = '#fff6e0';
  ctx.fillStyle = '#fff6e0';
  ctx.lineWidth = Math.max(1.6, size * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = s / 16; // unit so paths below are written on a 32-grid
  ctx.scale(u, u);
  ctx.beginPath();
  switch (kind) {
    case 'blade':
      ctx.moveTo(-8, 10); ctx.lineTo(7, -11); ctx.lineTo(11, -12); ctx.lineTo(10, -6); ctx.lineTo(-4, 11);
      ctx.moveTo(-10, 6); ctx.lineTo(-3, 13);
      break;
    case 'shield':
      ctx.moveTo(0, -12); ctx.quadraticCurveTo(10, -9, 10, -2);
      ctx.quadraticCurveTo(10, 8, 0, 13); ctx.quadraticCurveTo(-10, 8, -10, -2);
      ctx.quadraticCurveTo(-10, -9, 0, -12);
      ctx.moveTo(0, -12); ctx.lineTo(0, 13);
      break;
    case 'flame':
      ctx.moveTo(0, -13);
      ctx.quadraticCurveTo(9, -3, 7, 5); ctx.quadraticCurveTo(5, 12, 0, 12);
      ctx.quadraticCurveTo(-6, 12, -7, 4); ctx.quadraticCurveTo(-8, -4, -2, -8);
      ctx.quadraticCurveTo(-1, -4, 2, -3); ctx.quadraticCurveTo(1, -8, 0, -13);
      break;
    case 'arc':
      ctx.arc(0, 0, 10, Math.PI * 0.15, Math.PI * 1.5);
      ctx.moveTo(10, -7); ctx.lineTo(13, -13); ctx.lineTo(5, -12);
      ctx.moveTo(-4, 4); ctx.arc(0, 0, 5, Math.PI * 1.1, Math.PI * 2.4);
      break;
    case 'star':
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 4) / 5;
        const px = Math.cos(a) * 12;
        const py = Math.sin(a) * 12;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    case 'book':
      ctx.moveTo(0, -10); ctx.quadraticCurveTo(-7, -13, -11, -10);
      ctx.lineTo(-11, 10); ctx.quadraticCurveTo(-6, 7, 0, 10);
      ctx.quadraticCurveTo(6, 7, 11, 10); ctx.lineTo(11, -10);
      ctx.quadraticCurveTo(7, -13, 0, -10); ctx.lineTo(0, 10);
      break;
    case 'stones':
      ctx.moveTo(-11, 10); ctx.lineTo(-6, -2); ctx.lineTo(-1, 10);
      ctx.moveTo(-2, 10); ctx.lineTo(4, -9); ctx.lineTo(11, 10);
      ctx.moveTo(-13, 12); ctx.lineTo(13, 12);
      break;
    case 'eye':
      ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -11, 13, 0);
      ctx.quadraticCurveTo(0, 11, -13, 0);
      ctx.moveTo(4, 0); ctx.arc(0, 0, 4, 0, Math.PI * 2);
      break;
    case 'crack':
      ctx.moveTo(-3, -13); ctx.lineTo(3, -4); ctx.lineTo(-4, 2); ctx.lineTo(4, 13);
      ctx.moveTo(3, -4); ctx.lineTo(11, -7);
      ctx.moveTo(-4, 2); ctx.lineTo(-11, 6);
      break;
    case 'bolt':
      ctx.moveTo(3, -13); ctx.lineTo(-7, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 13); ctx.lineTo(8, -3); ctx.lineTo(1, -3);
      ctx.closePath();
      break;
    case 'fist':
      ctx.moveTo(-8, 12); ctx.lineTo(-8, -2); ctx.quadraticCurveTo(-8, -8, -3, -8);
      ctx.lineTo(-3, -11); ctx.quadraticCurveTo(2, -13, 3, -8);
      ctx.lineTo(8, -8); ctx.quadraticCurveTo(11, -8, 10, -2); ctx.lineTo(8, 12);
      ctx.closePath();
      break;
    case 'cross':
      ctx.moveTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(4, -4); ctx.lineTo(12, -4);
      ctx.lineTo(12, 4); ctx.lineTo(4, 4); ctx.lineTo(4, 12); ctx.lineTo(-4, 12);
      ctx.lineTo(-4, 4); ctx.lineTo(-12, 4); ctx.lineTo(-12, -4); ctx.lineTo(-4, -4);
      ctx.closePath();
      break;
    case 'bag':
      ctx.moveTo(-9, -4); ctx.quadraticCurveTo(0, -8, 9, -4);
      ctx.lineTo(11, 10); ctx.quadraticCurveTo(0, 14, -11, 10); ctx.closePath();
      ctx.moveTo(-5, -6); ctx.quadraticCurveTo(0, -14, 5, -6);
      break;
    case 'gem':
      ctx.moveTo(-10, -6); ctx.lineTo(-4, -12); ctx.lineTo(5, -12); ctx.lineTo(11, -5);
      ctx.lineTo(0, 13); ctx.closePath();
      ctx.moveTo(-10, -6); ctx.lineTo(11, -5); ctx.moveTo(0, 13); ctx.lineTo(-4, -12);
      break;
    case 'bell':
      ctx.moveTo(0, -13); ctx.quadraticCurveTo(8, -8, 8, 3); ctx.lineTo(11, 9);
      ctx.lineTo(-11, 9); ctx.lineTo(-8, 3); ctx.quadraticCurveTo(-8, -8, 0, -13);
      ctx.moveTo(-3, 13); ctx.arc(0, 12, 3, 0, Math.PI);
      break;
    case 'moon':
      ctx.arc(2, 0, 11, Math.PI * 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(-2, 0, 6, -10);
      break;
    default:
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Figures. The hero is a cloaked cartographer with a lantern and a deck of
// map-cards; enemies are silhouettes parameterised by shape and hue, each
// with glowing eyes and an idle bob. `flash` (0..1) whitens the figure when
// it has just been hit; `dead` fades and sinks it.
// ---------------------------------------------------------------------------
function silhouette(ctx, hue, flash, alpha) {
  const light = 26 + flash * 55;
  ctx.fillStyle = `hsla(${hue},45%,${light}%,${alpha})`;
  ctx.strokeStyle = `hsla(${hue},70%,${55 + flash * 35}%,${alpha})`;
}

export function drawHero(ctx, x, y, scale, t, flash = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.8) * 3);
  ctx.scale(scale, scale);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 4, 52, 11, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  const cloak = ctx.createLinearGradient(0, -150, 0, 0);
  cloak.addColorStop(0, flash > 0.3 ? '#cbb8e8' : '#4a3566');
  cloak.addColorStop(1, flash > 0.3 ? '#8f7ab5' : '#241733');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -148);
  ctx.quadraticCurveTo(38, -140, 44, -84);
  ctx.quadraticCurveTo(52, -30, 58, 0);
  ctx.lineTo(30, -8); ctx.lineTo(12, 2); ctx.lineTo(-8, -8); ctx.lineTo(-28, 2); ctx.lineTo(-52, 0);
  ctx.quadraticCurveTo(-46, -60, -38, -104);
  ctx.quadraticCurveTo(-30, -142, 0, -148);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-38, -104); ctx.quadraticCurveTo(0, -88, 44, -84);
  ctx.stroke();
  // hood + face shadow + eyes
  ctx.fillStyle = flash > 0.3 ? '#e6d9ff' : '#5d4480';
  ctx.beginPath(); ctx.arc(2, -138, 27, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#160f24';
  ctx.beginPath(); ctx.ellipse(4, -132, 17, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-2, -134, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -134, 2.6, 0, Math.PI * 2); ctx.fill();
  // scarf
  ctx.fillStyle = '#c65b39';
  ctx.beginPath();
  ctx.moveTo(-20, -114); ctx.quadraticCurveTo(4, -104, 28, -112);
  ctx.lineTo(24, -98); ctx.quadraticCurveTo(2, -90, -16, -100);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, -102);
  ctx.quadraticCurveTo(-44 + Math.sin(t * 2.4) * 5, -84, -50 + Math.sin(t * 2.4) * 7, -58);
  ctx.lineTo(-34, -62);
  ctx.quadraticCurveTo(-30, -84, -10, -94);
  ctx.closePath(); ctx.fill();
  // arm holding a fanned deck of cards
  ctx.strokeStyle = '#3a2852';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(30, -96); ctx.quadraticCurveTo(56, -82, 66, -62); ctx.stroke();
  for (let i = -1; i <= 1; i++) {
    ctx.save();
    ctx.translate(70, -58);
    ctx.rotate(i * 0.34 + Math.sin(t * 1.8) * 0.03);
    rr(ctx, -11, -30, 22, 32, 3);
    ctx.fillStyle = '#f3e5c8';
    ctx.fill();
    ctx.strokeStyle = '#b98a3e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = ['#c65b39', '#3e6fb0', '#7a4fa3'][i + 1];
    ctx.beginPath(); ctx.arc(0, -15, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // lantern in the other hand
  ctx.strokeStyle = '#3a2852';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-32, -94); ctx.quadraticCurveTo(-56, -78, -60, -54); ctx.stroke();
  const flicker = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05;
  const lampGlow = ctx.createRadialGradient(-62, -38, 2, -62, -38, 62 * flicker);
  lampGlow.addColorStop(0, 'rgba(255,190,90,0.55)');
  lampGlow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(-130, -106, 136, 136);
  ctx.strokeStyle = '#2a1c3d';
  ctx.lineWidth = 3;
  rr(ctx, -74, -54, 24, 32, 4);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,${170 + Math.floor(flicker * 40)},80,0.95)`;
  ctx.beginPath(); ctx.ellipse(-62, -38, 7, 10 * flicker, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-62, -54); ctx.lineTo(-62, -62); ctx.stroke();
  // belt satchel
  ctx.fillStyle = '#6e4a2a';
  rr(ctx, -16, -56, 30, 22, 4); ctx.fill();
  ctx.fillStyle = '#e8b34b';
  ctx.fillRect(-4, -48, 6, 6);
  ctx.restore();
}

export function drawEnemy(ctx, enemy, x, y, scale, t, flash = 0) {
  const alpha = enemy.dead ? 0.25 : 1;
  const sink = enemy.dead ? 16 : 0;
  ctx.save();
  ctx.translate(x, y + sink + Math.sin(t * 1.6 + x * 0.01) * 4);
  ctx.scale(scale, scale);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * alpha})`;
  ctx.beginPath(); ctx.ellipse(0, 4, 58, 12, 0, 0, Math.PI * 2); ctx.fill();
  const hue = enemy.hue;
  silhouette(ctx, hue, flash, alpha);
  ctx.lineWidth = 2.5;
  const body = (w, h, cy = -h / 2) => {
    ctx.beginPath(); ctx.ellipse(0, cy, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  const eyes = (ex, ey, gap = 13, r = 3.4, color = '#ffd98a') => {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(ex - gap / 2, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + gap / 2, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  };
  const wing = (side, w, h, flap) => {
    ctx.beginPath();
    ctx.moveTo(side * 18, -92);
    ctx.quadraticCurveTo(side * (18 + w), -118 - flap, side * (26 + w), -66 - flap);
    ctx.quadraticCurveTo(side * (44 + w * 0.5), -84, side * 30, -52);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };

  switch (enemy.shape) {
    case 'imp': {
      wing(-1, 52, 60, Math.sin(t * 7) * 8);
      wing(1, 52, 60, Math.sin(t * 7) * 8);
      body(74, 96, -52);
      ctx.beginPath(); // horns
      ctx.moveTo(-22, -92); ctx.quadraticCurveTo(-44, -118, -34, -132); ctx.quadraticCurveTo(-24, -112, -12, -100);
      ctx.moveTo(22, -92); ctx.quadraticCurveTo(44, -118, 34, -132); ctx.quadraticCurveTo(24, -112, 12, -100);
      ctx.fill();
      eyes(0, -72, 24, 4, '#ffb35c');
      ctx.strokeStyle = '#ffb35c';
      ctx.beginPath(); ctx.arc(0, -52, 13, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      break;
    }
    case 'moth': {
      const flap = Math.sin(t * 6) * 16;
      wing(-1, 86, 80, flap);
      wing(1, 86, 80, flap);
      body(46, 104, -58);
      ctx.strokeStyle = `hsla(${hue},70%,65%,${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -106); ctx.quadraticCurveTo(-26, -132, -38, -128);
      ctx.moveTo(6, -106); ctx.quadraticCurveTo(26, -132, 38, -128);
      ctx.stroke();
      eyes(0, -88, 18, 5, '#ffe9a8');
      break;
    }
    case 'golem': case 'keeper': {
      body(118, 128, -64);
      ctx.fillRect(-34, -152, 68, 44); ctx.strokeRect(-34, -152, 68, 44);
      ctx.fillRect(-82, -118, 34, 84); ctx.strokeRect(-82, -118, 34, 84);
      ctx.fillRect(48, -118, 34, 84); ctx.strokeRect(48, -118, 34, 84);
      // glowing core + cracks
      ctx.fillStyle = '#ffb35c';
      ctx.shadowColor = '#ff7a3c'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(0, -74, 13, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,150,80,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-30, -120); ctx.lineTo(-14, -92); ctx.lineTo(-24, -60);
      ctx.moveTo(34, -118); ctx.lineTo(20, -88); ctx.lineTo(30, -52);
      ctx.stroke();
      eyes(0, -132, 26, 4, '#ffd98a');
      if (enemy.shape === 'keeper') { // key ring crown
        ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -168, 17, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -151); ctx.lineTo(0, -138); ctx.stroke();
      }
      break;
    }
    case 'wraith': {
      ctx.beginPath();
      ctx.moveTo(-44, 0);
      ctx.quadraticCurveTo(-52, -96, 0, -138);
      ctx.quadraticCurveTo(52, -96, 44, 0);
      ctx.lineTo(28, -14); ctx.lineTo(12, 0); ctx.lineTo(-4, -14); ctx.lineTo(-22, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,20,0.85)';
      ctx.beginPath(); ctx.ellipse(0, -104, 20, 24, 0, 0, Math.PI * 2); ctx.fill();
      eyes(0, -108, 18, 3.6, '#c9a8ff');
      // tattered map in its hands
      ctx.fillStyle = `rgba(243,229,200,${0.9 * alpha})`;
      ctx.save(); ctx.translate(0, -52); ctx.rotate(Math.sin(t * 1.4) * 0.06);
      ctx.fillRect(-26, -16, 52, 34);
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-20, 8); ctx.quadraticCurveTo(-6, -10, 6, 0); ctx.quadraticCurveTo(14, 6, 20, -8);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'wolf': {
      body(124, 72, -52);
      ctx.beginPath(); // head
      ctx.moveTo(38, -96); ctx.lineTo(84, -72); ctx.lineTo(88, -54); ctx.lineTo(48, -44);
      ctx.quadraticCurveTo(30, -70, 38, -96);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); // ears + tail
      ctx.moveTo(42, -94); ctx.lineTo(36, -118); ctx.lineTo(54, -102);
      ctx.moveTo(-58, -70); ctx.quadraticCurveTo(-96, -86, -92, -48);
      ctx.quadraticCurveTo(-76, -62, -56, -52);
      ctx.fill();
      ctx.fillRect(-46, -34, 13, 36); ctx.fillRect(28, -34, 13, 36);
      eyes(58, -78, 16, 3.4, '#b8ff9a');
      ctx.fillStyle = '#fff6e0'; // fangs
      ctx.beginPath();
      ctx.moveTo(72, -56); ctx.lineTo(76, -44); ctx.lineTo(80, -56);
      ctx.moveTo(58, -54); ctx.lineTo(61, -44); ctx.lineTo(65, -54);
      ctx.fill();
      break;
    }
    case 'jaw': {
      body(96, 110, -58);
      // lantern lure
      ctx.strokeStyle = `hsla(${hue},70%,65%,${alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -112); ctx.quadraticCurveTo(30, -150, 48, -138); ctx.stroke();
      const lg = ctx.createRadialGradient(50, -132, 2, 50, -132, 44);
      lg.addColorStop(0, 'rgba(255,210,110,0.8)');
      lg.addColorStop(1, 'rgba(255,210,110,0)');
      ctx.fillStyle = lg; ctx.fillRect(2, -180, 96, 96);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(50, -132, 9, 0, Math.PI * 2); ctx.fill();
      // huge jaw
      silhouette(ctx, hue, flash, alpha);
      ctx.beginPath(); ctx.ellipse(6, -48, 44, 30, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      for (let i = 0; i < 6; i++) {
        const tx = -28 + i * 13;
        ctx.beginPath(); ctx.moveTo(tx, -50); ctx.lineTo(tx + 5, -34); ctx.lineTo(tx + 10, -50); ctx.fill();
      }
      eyes(-8, -92, 30, 4, '#ffe9a8');
      break;
    }
    case 'knight': case 'herald': {
      body(84, 122, -62);
      ctx.beginPath(); ctx.arc(0, -128, 27, Math.PI, 0); ctx.fill(); ctx.stroke(); // helm dome
      ctx.fillRect(-27, -128, 54, 26); ctx.strokeRect(-27, -128, 54, 26);
      ctx.fillStyle = '#120c1e';
      ctx.fillRect(-19, -118, 38, 7);
      eyes(0, -114, 20, 3, '#9ad6ff');
      // plume / banner
      ctx.fillStyle = `hsla(${hue},80%,58%,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -156);
      ctx.quadraticCurveTo(44 + Math.sin(t * 3) * 6, -146, 58, -118);
      ctx.quadraticCurveTo(30, -128, 4, -140);
      ctx.closePath(); ctx.fill();
      // quill lance + shield
      silhouette(ctx, hue, flash, alpha);
      ctx.save(); ctx.translate(58, -70); ctx.rotate(0.5);
      ctx.fillRect(-3, -96, 6, 150);
      ctx.beginPath(); ctx.moveTo(-9, -96); ctx.lineTo(0, -126); ctx.lineTo(9, -96); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-72, -104); ctx.lineTo(-30, -104); ctx.lineTo(-30, -44);
      ctx.quadraticCurveTo(-51, -24, -72, -44);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(-51, -72, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cultist': case 'bishop': {
      ctx.beginPath(); // robe
      ctx.moveTo(0, -146);
      ctx.quadraticCurveTo(40, -132, 46, -70);
      ctx.quadraticCurveTo(52, -24, 58, 0);
      ctx.lineTo(-58, 0);
      ctx.quadraticCurveTo(-52, -24, -46, -70);
      ctx.quadraticCurveTo(-40, -132, 0, -146);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,20,0.9)';
      ctx.beginPath(); ctx.ellipse(0, -122, 17, 20, 0, 0, Math.PI * 2); ctx.fill();
      eyes(0, -126, 15, 3.2, '#ffb35c');
      // tall mitre / hood point
      silhouette(ctx, hue, flash, alpha);
      ctx.beginPath();
      ctx.moveTo(-20, -138); ctx.quadraticCurveTo(0, -196, 20, -138);
      ctx.quadraticCurveTo(0, -128, -20, -138);
      ctx.fill(); ctx.stroke();
      // staff with ember
      ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(56, 0); ctx.lineTo(50, -128); ctx.stroke();
      const sg = ctx.createRadialGradient(50, -140, 2, 50, -140, 40);
      sg.addColorStop(0, 'rgba(255,140,60,0.85)');
      sg.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = sg; ctx.fillRect(6, -184, 88, 88);
      ctx.fillStyle = '#ff9a4c';
      ctx.beginPath(); ctx.arc(50, -140, 8 + Math.sin(t * 8) * 1.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'wyrm': {
      // coiled body
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(-70 + i * 42, -26 - Math.sin(i * 1.4) * 14, 52, 34, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      wing(-1, 120, 110, Math.sin(t * 2.2) * 10);
      // neck + head
      ctx.beginPath();
      ctx.moveTo(30, -40);
      ctx.quadraticCurveTo(66, -130, 44, -196);
      ctx.quadraticCurveTo(78, -216, 118, -196);
      ctx.lineTo(132, -172);
      ctx.quadraticCurveTo(96, -156, 76, -168);
      ctx.quadraticCurveTo(88, -104, 84, -40);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // horns + frill
      ctx.beginPath();
      ctx.moveTo(52, -204); ctx.quadraticCurveTo(22, -244, 6, -238); ctx.quadraticCurveTo(28, -216, 40, -192);
      ctx.moveTo(84, -212); ctx.quadraticCurveTo(76, -254, 58, -258); ctx.quadraticCurveTo(72, -232, 72, -204);
      ctx.fill();
      eyes(88, -192, 24, 4.6, '#ffb35c');
      ctx.fillStyle = '#fff6e0';
      for (let i = 0; i < 4; i++) {
        const tx = 92 + i * 11;
        ctx.beginPath(); ctx.moveTo(tx, -170); ctx.lineTo(tx + 4, -154); ctx.lineTo(tx + 8, -170); ctx.fill();
      }
      // ember belly plates
      ctx.strokeStyle = 'rgba(255,150,80,0.85)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(58, -60 - i * 30, 20 - i * 2, Math.PI * 0.1, Math.PI * 0.9);
        ctx.stroke();
      }
      break;
    }
    default:
      body(90, 120, -62);
      eyes(0, -96, 26, 4);
  }
  ctx.restore();
}
