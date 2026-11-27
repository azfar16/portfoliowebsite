import { createGame, floor, powers, weatherNames } from "./game-state.js";

const id = name => document.getElementById(name);
const canvas = id("arena");
const context = canvas.getContext("2d");
const input = id("word");
const start = id("start");
const pause = id("pause");
const slots = [...document.querySelectorAll("[data-slot]")];
const ghostButtons = [...document.querySelectorAll("[data-ghost]")];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const W = canvas.width;
const H = canvas.height;

const assetNames = [
  "layer1.png", "layer2.png", "layer3.png", "floorground2.png",
  "3letterEnemy.png", "bossEnemy.png", "ghost.png", ...powers.map(power => power.sprite)
];
const images = Object.fromEntries(assetNames.map(name => {
  const picture = new Image();
  picture.src = "assets/" + name;
  picture.addEventListener("load", () => { if (!playing) render(); });
  return [name, picture];
}));
let bank = [];
Promise.all([3, 4, 5, 6].map(async length => {
  const reply = await fetch("assets/" + length + "letterWords.txt");
  if (!reply.ok) throw new Error("Word list unavailable");
  return (await reply.text()).toUpperCase().match(/\b[A-Z]{3,8}\b/g) ?? [];
})).then(lists => { bank = [...new Set(lists.flat())]; }).catch(() => {});

let game = createGame();
let playing = false;
let started = false;
let frame = 0;
let last = 0;

function image(name, ...args) {
  const asset = images[name];
  if (!asset?.complete || !asset.naturalWidth) return false;
  context.drawImage(asset, ...args);
  return true;
}

function sprite(name, columns, rows, index, x, y, size) {
  const asset = images[name];
  if (!asset?.complete || !asset.naturalWidth) return false;
  const sw = asset.naturalWidth / columns;
  const sh = asset.naturalHeight / rows;
  return image(name, (index % columns) * sw, 0, sw, sh, x - size / 2, y - size / 2, size, size);
}

function label(value, x, y, { color = "#fff7ec", size = 22 } = {}) {
  context.font = "700 " + size + "px ui-monospace, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 5;
  context.strokeStyle = "#171014";
  context.fillStyle = color;
  context.strokeText(value, x, y);
  context.fillText(value, x, y);
}

function backdrop(weather, time) {
  const sky = context.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#25333e");
  sky.addColorStop(.8, "#895841");
  sky.addColorStop(1, "#2d221d");
  context.fillStyle = sky;
  context.fillRect(0, 0, W, H);
  for (const name of ["layer3.png", "layer2.png", "layer1.png", "floorground2.png"]) {
    image(name, 0, 0, W, H);
  }
  context.fillStyle = "#17121d53";
  context.fillRect(0, 0, W, H);
  context.fillStyle = "#201713b0";
  context.fillRect(0, floor + 9, W, H - floor);
  context.fillStyle = "#ffc698";
  context.fillRect(0, floor + 8, W, 2);
  if (!weather) return;

  if (weather.kind === "snow" || weather.kind === "thunder") {
    const snow = weather.kind === "snow";
    context.fillStyle = snow ? "#b7ddff25" : "#16143182";
    context.fillRect(0, 0, W, H);
    context.fillStyle = snow ? "#f2fbffe0" : "#b1c7f69c";
    const offset = reduceMotion.matches ? 0 : time;
    for (let index = 0; index < 72; index++) {
      const x = (index * 137 + offset * (snow ? 21 : 44)) % W;
      const y = (index * 73 + offset * (snow ? 70 : 282)) % H;
      context.fillRect(x, y, snow ? 3 : 2, snow ? 3 : 13);
    }
  }
  if (weather.kind === "rainbow") {
    context.globalAlpha = .63;
    context.lineWidth = 7;
    for (const [index, color] of ["#ff8073", "#ffe479", "#8be59f", "#7ccdf0", "#c6a8ff"].entries()) {
      context.strokeStyle = color;
      context.beginPath();
      context.ellipse(W / 2, 290, 345 - index * 7, 207 - index * 7, 0, Math.PI, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }
}

function drawEnemy(enemy, typed, time) {
  const scale = enemy.boss ? 108 : 66;
  const imageName = enemy.boss ? "bossEnemy.png" : "3letterEnemy.png";
  const cycle = reduceMotion.matches ? 0 : Math.floor(time * 8);
  if (!sprite(imageName, enemy.boss ? 3 : 6, enemy.boss ? 1 : 2, cycle, enemy.x, enemy.y, scale)) {
    context.fillStyle = enemy.boss ? "#ff7657" : "#e6ac72";
    context.fillRect(enemy.x - scale / 4, enemy.y - scale / 4, scale / 2, scale / 2);
  }
  if (!enemy.boss && enemy.hits > 1) {
    context.strokeStyle = "#b7ddff";
    context.lineWidth = 3;
    context.strokeRect(enemy.x - 24, enemy.y - 22, 48, 45);
  }
  const y = Math.max(23, enemy.y - (enemy.boss ? 50 : 33));
  const textSize = enemy.boss ? 24 : 21;
  const matches = enemy.word.startsWith(typed);
  label(enemy.word, enemy.x, y, { size: textSize });
  if (typed && matches) {
    context.font = "700 " + textSize + "px ui-monospace, monospace";
    const wordWidth = context.measureText(enemy.word).width;
    const prefixWidth = context.measureText(typed).width;
    label(typed, enemy.x + (prefixWidth - wordWidth) / 2, y, { color: "#a7ff8e", size: textSize });
  }
  if (enemy.boss) label("BOSS · " + enemy.hits, enemy.x, y + 20, { color: "#ffab73", size: 14 });
}

function render() {
  const state = game.state;
  context.imageSmoothingEnabled = false;
  backdrop(state.weather, state.time);
  const typed = input.value.trim().toUpperCase();
  for (const enemy of state.enemies) drawEnemy(enemy, typed, state.time);

  for (const [index, slot] of state.slots.entries()) {
    if (!slot) continue;
    const power = powers[slot.type];
    if (!image(power.sprite, slot.x - 22, slot.y - 22, 44, 44)) label("◆", slot.x, slot.y, { color: power.color });
    label(String(index + 1), slot.x, slot.y - 25, { color: power.color, size: 19 });
  }
  if (state.weather?.kind === "ghosts" && state.weather.elapsed >= 3) {
    for (const ghost of state.weather.ghosts) {
      sprite("ghost.png", 16, 1, reduceMotion.matches ? 0 : Math.floor(state.time * 8), ghost.x, ghost.y, 62);
      label(String(ghost.digit), ghost.x, ghost.y - 26, { color: "#ffe7a1", size: 22 });
    }
  }
  if (state.shield > 0 || state.slow > 0) {
    context.strokeStyle = state.shield > 0 ? "#88f79d" : "#d4aaff";
    context.lineWidth = 5;
    context.strokeRect(3, 3, W - 6, H - 6);
  }
  if (state.flash > 0 && !reduceMotion.matches) {
    context.fillStyle = "#fff0ad21";
    context.fillRect(0, 0, W, H);
  }
}

function setText(element, text) {
  if (element.textContent !== String(text)) element.textContent = text;
}

function reflect() {
  const state = game.state;
  const weather = state.weather;
  const frozen = weather?.kind === "snow" && weather.elapsed >= 3;
  const ghostsVisible = weather?.kind === "ghosts" && weather.elapsed >= 3;
  setText(id("score"), state.score);
  setText(id("health"), state.health);
  setText(id("streak"), state.streak);
  setText(id("time"), Math.floor(state.time / 60) + ":" + String(Math.floor(state.time % 60)).padStart(2, "0"));
  setText(id("feedback"), state.message);
  setText(id("weather-name"), state.locked > 0 ? "Typing locked" : weatherNames[weather?.kind] ?? "Clear skies");
  setText(id("weather-message"), state.locked > 0 ? "Typing resumes in " + Math.ceil(state.locked) + " s."
    : frozen ? "Press Space or tap Warm up. " + weather.heat + "/20."
    : weather?.kind === "snow" ? "A blizzard is building. Get ready to warm up."
    : weather?.kind === "rainbow" ? "Extra power-up drops during the rainbow."
    : weather?.kind === "thunder" ? weather.nextEffect - weather.elapsed <= 1 ? "Brace for a thunder strike." : "Thunder can stun you and speed up an enemy."
    : weather?.kind === "ghosts" ? ghostsVisible ? "Press the digits above ghosts or tap the matching buttons." : "Ghosts are coming. Get ready to press 5–9."
    : "Watch for random weather events as you play.");
  id("warm").hidden = !frozen;
  id("warm").disabled = !playing;
  id("ghost-buttons").hidden = !ghostsVisible;
  for (const button of ghostButtons) {
    button.disabled = !playing || !ghostsVisible || !weather.ghosts.some(ghost => ghost.digit === Number(button.dataset.ghost));
  }
  setText(id("effects"), [
    state.shield > 0 && "Shield " + Math.ceil(state.shield) + " s",
    state.slow > 0 && "Time Slow " + Math.ceil(state.slow) + " s"
  ].filter(Boolean).join(" · ") || "No effects active.");
  for (const [index, button] of slots.entries()) {
    const slot = state.slots[index];
    setText(button.querySelector("span"), slot ? powers[slot.type].name : "Empty");
    button.disabled = !playing || !slot;
  }
  setText(id("word-list"), state.enemies.length ? "Active words: " + state.enemies.map(enemy => enemy.word).join(", ") : "No active words.");
}

function stop(title, message, buttonLabel) {
  playing = false;
  cancelAnimationFrame(frame);
  id("overlay").hidden = false;
  setText(id("overlay-title"), title);
  setText(id("overlay-message"), message);
  setText(start, buttonLabel);
  pause.disabled = true;
  input.disabled = true;
  id("submit").disabled = true;
  reflect();
  start.focus({ preventScroll: true });
}

function tick(now) {
  if (!playing) return;
  game.step(Math.min((now - last) / 1000, .1));
  last = now;
  render();
  reflect();
  if (game.state.outcome) {
    const victory = game.state.outcome === "won";
    stop(victory ? "Boss defeated" : "Run ended", "Final score: " + game.state.score + ".", "Play again");
  } else {
    frame = requestAnimationFrame(tick);
  }
}

start.addEventListener("click", () => {
  if (!started || game.state.outcome) {
    game = createGame(bank);
    input.value = "";
  }
  started = true;
  playing = true;
  last = performance.now();
  id("overlay").hidden = true;
  pause.disabled = false;
  input.disabled = false;
  id("submit").disabled = false;
  input.focus({ preventScroll: true });
  reflect();
  frame = requestAnimationFrame(tick);
});

function pauseGame() {
  if (playing) stop("Paused", "Resume when you’re ready.", "Resume game");
}
pause.addEventListener("click", pauseGame);
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseGame(); });
id("typing").addEventListener("submit", event => {
  event.preventDefault();
  if (!playing) return;
  game.submit(input.value);
  input.value = "";
  input.focus({ preventScroll: true });
  reflect();
});
function useSlot(index) {
  if (!playing) return;
  game.activate(index);
  input.focus({ preventScroll: true });
  reflect();
}
for (const button of slots) button.addEventListener("click", () => useSlot(Number(button.dataset.slot)));
id("warm").addEventListener("click", () => {
  if (!playing) return;
  game.warm();
  if (!game.state.weather) input.focus({ preventScroll: true });
  reflect();
});
for (const button of ghostButtons) button.addEventListener("click", () => {
  if (!playing) return;
  game.clearGhost(Number(button.dataset.ghost));
  input.focus({ preventScroll: true });
  reflect();
});
document.addEventListener("keydown", event => {
  if (!playing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") pauseGame();
  if (/^[1-3]$/.test(event.key)) {
    event.preventDefault();
    useSlot(Number(event.key) - 1);
  }
  if (/^[5-9]$/.test(event.key) && game.state.weather?.kind === "ghosts") {
    event.preventDefault();
    game.clearGhost(Number(event.key));
    reflect();
  }
  if (event.code === "Space" && game.state.weather?.kind === "snow" && game.state.weather.elapsed >= 3) {
    event.preventDefault();
    game.warm();
    reflect();
  }
});

render();
