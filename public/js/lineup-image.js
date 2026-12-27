import { SHIRT_PATH, shortName, formationSpots } from './lineup.js';
import { h, initials, money } from './ui.js';

// Draws one team's lineup as a picture players can post, and the dialog for
// sharing or saving it. The picture is made in the browser; nothing is uploaded.

// `top` is where the artwork starts and `goalLine` where the pitch ends, with
// the kickoff details below it. In a story the pitch carries on above and below
// the artwork, to keep text clear of the buttons apps put over stories.
const WIDTH = 1080;
export const SHAPES = {
  post: { label: 'Post', height: 1350, top: 0, goalLine: 1212 },
  story: { label: 'Story', height: 1920, top: 210, goalLine: 1540 },
};

const MARGIN = 40;
// Height of the text above the lineup, from `top`.
const HEADER = 232;

const GOLD = '#f2b100';
const KITS = {
  A: { shirt: '#f1f3f5', ink: '#15201a', trim: '#0b7a4b' },
  B: { shirt: '#1f2933', ink: '#ffffff', trim: GOLD },
};
// Fewer players leave room for bigger shirts.
const SHIRT_SCALE = { '3v3': 1.2, '8v8': 1, '11v11': 1 };

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

// Pitch markings in metres, measured up from the middle of the goal line.
const PITCH_LINES = [
  'M-34 0H34V-105H-34Z',
  'M-34 -52.5H34',
  'M-9.15 -52.5A9.15 9.15 0 1 0 9.15 -52.5A9.15 9.15 0 1 0 -9.15 -52.5',
  'M-20.16 0V-16.5H20.16V0',
  'M-9.16 0V-5.5H9.16V0',
  'M-7.31 -16.5A9.15 9.15 0 0 1 7.31 -16.5',
].join('');

// `recruiting` is true while there is still time to fill the open spots.
export function headline(game, team) {
  const missing = game.playersPerTeam - game.teams[team].length;
  if (missing === 0) return { text: `Starting ${game.playersPerTeam === 11 ? 'XI' : game.playersPerTeam}`, recruiting: false };
  if (game.phase === 'upcoming') return { text: `We need ${missing} more`, recruiting: true };
  return { text: `Team ${team} lineup`, recruiting: false };
}

// The full date, never "Today": a picture gets looked at on other days.
export function kickoffLabel(iso) {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(date);
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  return `${day} · ${time}`;
}

function setFont(ctx, size, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

// Shrinks text to fit, then cuts it short if it is still too wide. Leaves the
// chosen font set and returns the text to draw.
function fit(ctx, text, maxWidth, { size, min = size, weight }) {
  let current = size;
  setFont(ctx, current, weight);
  while (current > min && ctx.measureText(text).width > maxWidth) {
    current -= 2;
    setFont(ctx, current, weight);
  }
  if (ctx.measureText(text).width <= maxWidth) return text;
  const letters = [...text];
  while (letters.length > 1 && ctx.measureText(`${letters.join('').trimEnd()}…`).width > maxWidth) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}

function fillBox(ctx, x, y, width, height, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

// Darkens a band of the pitch. Each stop is [y, how dark], top to bottom.
function shade(ctx, stops) {
  const from = stops[0][0];
  const to = stops[stops.length - 1][0];
  const gradient = ctx.createLinearGradient(0, from, 0, to);
  stops.forEach(([y, alpha]) => gradient.addColorStop((y - from) / (to - from), `rgba(5, 20, 12, ${alpha})`));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, from, WIDTH, to - from);
}

function drawPitch(ctx, { height, top, goalLine }) {
  const centre = (top + goalLine) / 2;
  const grass = ctx.createRadialGradient(WIDTH / 2, centre, 80, WIDTH / 2, centre, height * 0.62);
  grass.addColorStop(0, '#2b9553');
  grass.addColorStop(1, '#125232');
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, WIDTH, height);

  const metre = (WIDTH - MARGIN * 2) / 68;
  const stripe = 10.5 * metre;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = goalLine - stripe; y > -stripe; y -= stripe * 2) ctx.fillRect(0, y, WIDTH, stripe);

  ctx.save();
  ctx.translate(WIDTH / 2, goalLine);
  ctx.scale(metre, metre);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 4 / metre;
  ctx.stroke(new Path2D(PITCH_LINES));
  ctx.restore();

  // Behind the text at the top and bottom.
  shade(ctx, [[0, 0.45], [top + 30, 0.95], [top + HEADER, 0.9], [top + HEADER + 150, 0]]);
  shade(ctx, [[goalLine - 60, 0], [goalLine + 10, 0.9], [goalLine + 120, 0.95], [height, 0.45]]);
}

function drawSpot(ctx, { spot, player, kit, scale, shape }) {
  const x = MARGIN + (spot.x / 100) * (WIDTH - MARGIN * 2);
  const boardTop = shape.top + HEADER;
  const y = boardTop + (spot.y / 100) * (shape.goalLine - 18 - boardTop);
  const plate = 'rgba(5, 20, 12, 0.8)';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  setFont(ctx, 20, 900);
  const posWidth = ctx.measureText(spot.pos).width + 18;
  fillBox(ctx, -posWidth / 2, -86, posWidth, 27, 6, plate);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(spot.pos, 0, -72);

  const size = 104;
  const shirt = new Path2D(SHIRT_PATH);
  ctx.save();
  ctx.translate(-size / 2, -60);
  ctx.scale(size / 40, size / 40);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  if (player) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = kit.shirt;
    ctx.fill(shirt);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = kit.trim;
  } else {
    ctx.fillStyle = 'rgba(5, 20, 12, 0.25)';
    ctx.fill(shirt);
    ctx.setLineDash([2.5, 2]);
    ctx.strokeStyle = '#ffd60a';
  }
  ctx.stroke(shirt);
  ctx.restore();

  if (player) {
    ctx.fillStyle = kit.ink;
    ctx.fillText(fit(ctx, initials(player.displayName), 41, { size: 34, min: 18, weight: 900 }), 0, 2);
    if (player.isCaptain) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(46, -44, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3d2c00';
      setFont(ctx, 23, 900);
      ctx.fillText('C', 46, -43);
    }
  } else {
    ctx.fillStyle = '#ffd60a';
    setFont(ctx, 50, 700);
    ctx.fillText('+', 0, 0);
  }

  const name = fit(ctx, player ? shortName(player.displayName) : 'Open', 158, { size: 26, min: 22, weight: 800 });
  const nameWidth = ctx.measureText(name).width + 22;
  fillBox(ctx, -nameWidth / 2, 48, nameWidth, 36, 8, plate);
  ctx.fillStyle = player ? '#ffffff' : '#ffd60a';
  ctx.fillText(name, 0, 67);
  ctx.restore();
}

function drawText(ctx, { game, team, shape, logo, link }) {
  const { top, goalLine } = shape;
  const width = WIDTH - MARGIN * 2;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  ctx.drawImage(logo, MARGIN, top + 34, 50, 50);
  setFont(ctx, 34, 900);
  let x = MARGIN + 64;
  for (const [word, color] of [['Box ', '#ffffff'], ['2', GOLD], [' Box', '#ffffff']]) {
    ctx.fillStyle = color;
    ctx.fillText(word, x, top + 71);
    x += ctx.measureText(word).width;
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Team ${team} · ${game.formations[team]}`, WIDTH - MARGIN, top + 71);

  ctx.textAlign = 'left';
  const { text, recruiting } = headline(game, team);
  ctx.fillStyle = recruiting ? '#ffd60a' : '#ffffff';
  ctx.fillText(fit(ctx, text.toUpperCase(), width, { size: 104, min: 60, weight: 900 }), MARGIN - 4, top + 180);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillText(fit(ctx, game.title, width, { size: 32, min: 28, weight: 600 }), MARGIN, top + 226);

  // Kickoff on the left; format, and what it costs to play, on the right.
  const facts = game.isWager ? `${game.format} · ${money(game.wager.entryFeeCents)} entry` : game.format;
  ctx.fillStyle = '#ffffff';
  setFont(ctx, 40, 900);
  ctx.fillText(kickoffLabel(game.startsAt), MARGIN, goalLine + 60);
  ctx.textAlign = 'right';
  setFont(ctx, 34, 800);
  ctx.fillText(facts, WIDTH - MARGIN, goalLine + 60);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  let venueWidth = width;
  if (link) {
    setFont(ctx, 28, 700);
    ctx.fillText(link, WIDTH - MARGIN, goalLine + 106);
    venueWidth -= ctx.measureText(link).width + 30;
  }
  ctx.textAlign = 'left';
  ctx.fillText(fit(ctx, game.venueName, venueWidth, { size: 32, min: 26, weight: 600 }), MARGIN, goalLine + 106);
}

async function loadLogo() {
  const logo = new Image();
  logo.src = '/icon.svg';
  await logo.decode();
  return logo;
}

// The address to join at, once the app is on a real website. Someone testing on
// their own computer has no address that would work for anybody else.
function joinLink(game) {
  return window.location.protocol === 'https:' ? `${window.location.host}/#/game/${game.id}` : null;
}

export async function lineupImage(game, team, shapeName, link = joinLink(game)) {
  const shape = SHAPES[shapeName];
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = shape.height;
  const ctx = canvas.getContext('2d');
  const logo = await loadLogo();

  drawPitch(ctx, shape);
  const players = new Map(game.teams[team].map((player) => [player.slot, player]));
  formationSpots(game, team).forEach((spot, index) =>
    drawSpot(ctx, { spot, player: players.get(index), kit: KITS[team], scale: SHIRT_SCALE[game.format], shape }),
  );
  drawText(ctx, { game, team, shape, logo, link });

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error("Couldn't make the picture. Please try again.");
  return new File([blob], `box-2-box-team-${team.toLowerCase()}-${shapeName}.png`, { type: 'image/png' });
}

export async function openLineupImage(game, team) {
  // Both shapes are made up front: phones only open the share menu straight
  // after a tap, with no waiting in between.
  const names = Object.keys(SHAPES);
  const files = await Promise.all(names.map((name) => lineupImage(game, team, name)));
  const pictures = new Map(names.map((name, i) => [name, { file: files[i], url: URL.createObjectURL(files[i]) }]));
  let current = pictures.get('post');

  const preview = h('img', { class: 'share-preview', alt: `Team ${team} lineup picture` });
  const save = h('a', { class: 'btn btn-light btn-block' }, 'Save image');
  const tabs = names.map((name) => h('button', { type: 'button', onClick: () => show(name) }, SHAPES[name].label));

  function show(name) {
    current = pictures.get(name);
    preview.src = current.url;
    save.href = current.url;
    save.download = current.file.name;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(names[i] === name)));
  }

  const canShare = Boolean(navigator.canShare && navigator.canShare({ files: [current.file] }));
  if (!canShare) save.className = 'btn btn-primary btn-block';
  // Shown inside the dialog: the page's own messages would be hidden behind it.
  const problem = h('p', { class: 'form-error', role: 'alert', hidden: true }, "Couldn't open the share menu. Save the image instead.");
  const share = async () => {
    problem.hidden = true;
    try {
      await navigator.share({ files: [current.file] });
    } catch (err) {
      // AbortError means they closed the share menu themselves.
      problem.hidden = err.name === 'AbortError';
    }
  };

  const dialog = h(
    'dialog',
    { class: 'share-dialog', 'aria-label': 'Share lineup' },
    h(
      'div',
      { class: 'share-head' },
      h('h2', {}, 'Share lineup'),
      h('button', { type: 'button', class: 'btn btn-light', onClick: () => dialog.close() }, 'Close'),
    ),
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Picture shape' }, tabs),
    preview,
    canShare ? h('button', { type: 'button', class: 'btn btn-primary btn-block', onClick: share }, 'Share image') : null,
    problem,
    save,
  );
  const close = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', close);
    dialog.remove();
    for (const { url } of pictures.values()) URL.revokeObjectURL(url);
  });
  window.addEventListener('hashchange', close);

  show('post');
  document.body.append(dialog);
  dialog.showModal();
}
