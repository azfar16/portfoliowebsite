export const floor = 476;
export const lanes = [94, 223, 351, 480, 609, 738, 866];
export const powers = [
  { name: "Lightning", sprite: "lightningpowerup.png", color: "#ffcb64" },
  { name: "Shield", sprite: "shieldpowerup.png", color: "#88f79d" },
  { name: "Time Slow", sprite: "slowpowerup.png", color: "#d4aaff" }
];
export const weatherNames = { snow: "Blizzard", thunder: "Thunderstorm", rainbow: "Rainbow", ghosts: "Ghost weather" };

const fallbackWords = [
  "RUN", "FLY", "HOP", "JAB", "ZAP", "CAT", "DOG", "MIST", "STAR", "BOLT",
  "PINE", "FLAME", "BLADE", "STORM", "GHOST", "SPARK", "RIVER", "FROZEN",
  "CASTLE", "SHIELD", "FOREST", "THUNDER", "LIGHTNING"
];

export function createGame(words = fallbackWords, random = Math.random) {
  const roll = (min, max) => min + random() * (max - min);
  const pick = items => items[Math.floor(random() * items.length)];
  const wordBank = words.length ? words : fallbackWords;
  const state = {
    time: 0, health: 5, score: 0, streak: 0, outcome: "", message: "Type an enemy word and press Enter.",
    enemies: [], slots: [null, null, null], weather: null, nextWeather: roll(15, 30),
    nextPower: roll(15, 30), nextEnemy: 1.2, shield: 0, slow: 0, locked: 0, flash: 0,
    bossArrived: false
  };

  function nextWord(length = 0) {
    const available = wordBank.filter(word => (length ? word.length >= length : true)
      && !state.enemies.some(enemy => enemy.word === word));
    return pick(available.length ? available : wordBank);
  }

  function spawnEnemy(boss = false) {
    const available = lanes.filter(lane => !state.enemies.some(enemy => enemy.x === lane && enemy.y < 92));
    if (!boss && !available.length) return;
    state.enemies.push({
      x: boss ? 480 : pick(available), y: -20, word: nextWord(boss ? 5 : 0),
      speed: boss ? 27 : roll(36, 54) + Math.min(state.time / 5, 15),
      boss, hits: boss ? 5 : state.time > 24 && random() < .22 ? 2 : 1, lunge: 0
    });
  }

  function dropPower() {
    const free = [0, 1, 2].filter(slot => !state.slots[slot]);
    if (free.length) {
      const slot = pick(free);
      state.slots[slot] = { type: Math.floor(random() * powers.length), x: pick(lanes), y: 40, speed: roll(57, 84) };
    }
  }

  function endWeather() {
    state.weather = null;
    state.nextWeather = state.time + roll(15, 30);
  }

  function startWeather() {
    const kind = pick(Object.keys(weatherNames));
    state.weather = { kind, elapsed: 0, heat: 0, nextEffect: kind === "thunder" ? roll(2, 4) : 5, ghosts: [] };
    if (kind === "ghosts") {
      const digits = [5, 6, 7, 8, 9];
      for (let index = 0; index < 5; index++) {
        const [digit] = digits.splice(Math.floor(random() * digits.length), 1);
        state.weather.ghosts.push({ digit, x: roll(110, 850), y: 108 + index * 51, speed: roll(35, 75) * (index % 2 ? 1 : -1) });
      }
    }
    state.message = weatherNames[kind] + " incoming.";
  }

  function updateWeather(dt) {
    const weather = state.weather;
    if (!weather) {
      if (state.time >= state.nextWeather) startWeather();
      return;
    }
    weather.elapsed += dt;
    if (weather.kind === "rainbow") {
      if (weather.elapsed >= weather.nextEffect) {
        dropPower();
        weather.nextEffect += 5;
      }
      if (weather.elapsed >= 10) endWeather();
    }
    if (weather.kind === "thunder") {
      if (weather.elapsed >= weather.nextEffect) {
        state.locked = .5;
        state.flash = .3;
        state.message = "Thunder strike. Typing briefly stunned.";
        const enemy = pick(state.enemies);
        if (enemy) enemy.lunge = 1.2;
        weather.nextEffect += roll(4, 6);
      }
      if (weather.elapsed >= 20) endWeather();
    }
    if (weather.kind === "ghosts") {
      if (weather.elapsed >= 13 || weather.elapsed >= 3 && !weather.ghosts.length) {
        if (weather.ghosts.length) {
          state.locked = 3;
          state.message = "Ghosts escaped. Typing is locked for three seconds.";
        }
        endWeather();
        return;
      }
      if (weather.elapsed >= 3) {
        for (const ghost of weather.ghosts) {
          ghost.x += ghost.speed * dt;
          if (ghost.x < 80 || ghost.x > 880) ghost.speed *= -1;
          ghost.x = Math.max(80, Math.min(880, ghost.x));
        }
      }
    }
  }

  function step(dt) {
    if (state.outcome) return;
    state.time += dt;
    state.shield = Math.max(0, state.shield - dt);
    state.slow = Math.max(0, state.slow - dt);
    state.locked = Math.max(0, state.locked - dt);
    state.flash = Math.max(0, state.flash - dt);

    if (!state.bossArrived && state.time >= 60) {
      state.bossArrived = true;
      spawnEnemy(true);
      state.message = "Boss incoming. Type each of its five words to win.";
    }
    if (state.time >= state.nextEnemy) {
      spawnEnemy();
      state.nextEnemy = state.time + Math.max(.9, 2.5 - state.time * .024);
    }
    if (state.time >= state.nextPower) {
      dropPower();
      state.nextPower = state.time + roll(15, 30);
    }

    updateWeather(dt);

    const timeScale = state.slow > 0 ? .6 : 1;
    for (const enemy of state.enemies) {
      enemy.y += enemy.speed * timeScale * dt * (enemy.lunge > 0 ? 3 : 1);
      enemy.lunge = Math.max(0, enemy.lunge - dt);
      if (enemy.y < floor) continue;
      if (enemy.boss) {
        state.health = 0;
        state.message = "The boss reached the ground.";
      } else if (state.shield <= 0) {
        state.health = Math.max(0, state.health - 1);
        state.streak = 0;
        state.message = "An enemy reached the ground.";
      }
    }
    state.enemies = state.enemies.filter(enemy => enemy.y < floor);
    for (const [index, slot] of state.slots.entries()) {
      if (!slot) continue;
      slot.y += slot.speed * dt;
      if (slot.y >= floor) state.slots[index] = null;
    }
    if (!state.health) state.outcome = "lost";
  }

  function submit(raw) {
    if (state.outcome) return;
    if (state.locked > 0 || state.weather?.kind === "snow" && state.weather.elapsed >= 3) {
      state.message = "Typing is locked. Follow the weather prompt.";
      return;
    }
    const typed = raw.trim().toUpperCase();
    if (!typed) return;
    const enemy = state.enemies.find(target => target.word === typed);
    if (!enemy) {
      state.streak = 0;
      state.message = "No match for " + typed + ".";
      return;
    }
    state.streak++;
    state.score += typed.length * 10 + Math.min(state.streak, 10) * 5;
    enemy.hits--;
    if (enemy.hits > 0) {
      enemy.word = nextWord(enemy.boss ? 5 : 0);
      state.message = enemy.boss ? "Boss hit. " + enemy.hits + " words remaining." : "Shield broken. Type its next word.";
    } else {
      state.enemies = state.enemies.filter(target => target !== enemy);
      state.message = typed + " cleared.";
      if (enemy.boss) {
        state.score += 300;
        state.outcome = "won";
      }
    }
  }

  function activate(slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot || state.outcome) return;
    state.slots[slotIndex] = null;
    if (slot.type === 0) {
      const cleared = state.enemies.filter(enemy => !enemy.boss).length;
      state.enemies = state.enemies.filter(enemy => enemy.boss);
      state.score += cleared * 25;
      state.flash = .3;
      state.message = "Lightning cleared " + cleared + (cleared === 1 ? " enemy." : " enemies.");
    }
    if (slot.type === 1) {
      state.shield = 10;
      state.message = "Shield active for 10 seconds.";
    }
    if (slot.type === 2) {
      state.slow = 5;
      state.message = "Time Slow active for five seconds.";
    }
  }

  function warm() {
    const weather = state.weather;
    if (weather?.kind !== "snow" || weather.elapsed < 3 || state.outcome) return;
    if (++weather.heat >= 20) {
      state.message = "You broke free of the blizzard.";
      endWeather();
    }
  }

  function clearGhost(digit) {
    const weather = state.weather;
    if (weather?.kind !== "ghosts" || weather.elapsed < 3 || state.outcome) return;
    if (!weather.ghosts.some(ghost => ghost.digit === digit)) return;
    weather.ghosts = weather.ghosts.filter(ghost => ghost.digit !== digit);
    state.score += 20;
    state.message = weather.ghosts.length ? "Ghost cleared." : "All ghosts cleared.";
    if (!weather.ghosts.length) endWeather();
  }

  return { state, step, submit, activate, warm, clearGhost };
}
