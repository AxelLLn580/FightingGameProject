"use strict";

const WIDTH = 960;
const STAGE_WIDTH = 1800;
const STAGE_EDGE = 100;
const MAX_FIGHTER_DISTANCE = 500;
const FLOOR = 407;
const CAMERA_FLOOR = 421;
const CAMERA_EDGE_PADDING = 18;
const CAMERA_VIEW_WIDTH = MAX_FIGHTER_DISTANCE + CAMERA_EDGE_PADDING * 2;
const CAMERA_ZOOM = WIDTH / CAMERA_VIEW_WIDTH;
const MAX_HEALTH = 300;
const CANCEL_STOCK = 100;
const CANCEL_CAPACITY = 3 * CANCEL_STOCK;
const CANCEL_HIT_TAKEN = 20;
const CANCEL_HIT_GIVEN = 15;
const CANCEL_BLOCK = 8;
const CANCEL_WINDOW = 8;
const CANCEL_TIME_SCALE = 0.45;
const BLOCKSTUN = 10;
const KNOCKDOWN_ADVANTAGE = 8;
const KNOCKDOWN_FALL_FRAMES = 15;
const MOTION_WINDOW = 36;
const SPECIAL_BUFFER_FRAMES = 14;
const EX_CHORD_FRAMES = 3;
const REV_MAX = 10000;
const REV_COOL_DELAY = 120;
const REV_DRAIN = 20;
const OVERHEAT_DRAIN = 18;
const OVERHEAT_SPEED = 0.75;
const OVERHEAT_CHIP = 0.1;
const VERSUS_COUNTDOWN_MS = 3000;
const ROUND_BREAK_MS = 1500;
const ROUNDS_TO_WIN = 2;
const THROW_TECH_FRAMES = 6;
const THROW_TECH_SPACING = 116;
const CPU_DIFFICULTIES = {
  easy: { label: "Easy", reaction: 25, guardChance: 0.2, attackChance: 0.56, chainChance: 0 },
  medium: { label: "Medium", reaction: 13, guardChance: 0.52, attackChance: 0.76, chainChance: 0.45 },
  hard: { label: "Hard", reaction: 6, guardChance: 0.82, attackChance: 0.92, chainChance: 0.9 },
};
const GRAVITY = 0.62;
const moves = {
  lightPunch: { startup: 5, active: 4, total: 17, range: 80, damage: 14, stun: 19, rank: 1, height: "high" },
  lightKick: { startup: 7, active: 4, total: 21, range: 93, damage: 17, stun: 21, rank: 2, height: "mid", crouchHeight: "low", kick: true },
  heavyPunch: { startup: 9, active: 5, total: 28, range: 95, damage: 25, stun: 24, rank: 3, height: "mid" },
  heavyKick: { startup: 12, active: 5, total: 34, range: 112, damage: 28, stun: 27, rank: 4, height: "mid", crouchHeight: "low", kick: true },
};
const forwardThrow = { name: "forwardThrow", startup: 4, active: 2, total: 29, range: 61,
  damage: 24, stun: 28, rank: 0, height: "throw", grab: true, knockdown: true };
const backThrow = { ...forwardThrow, name: "backThrow", swapSides: true };
const projectiles = {
  lightPunch: { name: "lightProjectile", startup: 10, total: 32, speed: 5, damage: 12, stun: 18, rank: 5, height: "mid" },
  heavyPunch: { name: "heavyProjectile", startup: 20, total: 46, speed: 11, damage: 24, stun: 25, rank: 5, height: "mid" },
  ex: { name: "exProjectile", startup: 8, total: 32, speed: 14, damage: 34, stun: 29, rank: 5, height: "mid", enhanced: true, revCost: 15 },
};
const dragonPunches = {
  lightPunch: { name: "lightDragonPunch", startup: 6, active: 5, total: 35, range: 78, damage: 19, stun: 20, rank: 5, height: "mid", rise: 8, knockdown: true },
  heavyPunch: { name: "heavyDragonPunch", startup: 11, active: 6, total: 49, range: 91, damage: 31, stun: 26, rank: 5, height: "mid", rise: 11, knockdown: true },
  ex: { name: "exDragonPunch", startup: 5, active: 7, total: 50, range: 101, damage: 42, stun: 44, rank: 5, height: "mid", launch: 12, enhanced: true, revCost: 20 },
};
const diveKicks = {
  ground: {
    lightKick: { name: "lightGroundDiveKick", startup: 8, active: 6, total: 29, range: 75, damage: 16, stun: 20, rank: 5, height: "low", kick: true, slideDistance: 50, knockdown: true },
    heavyKick: { name: "heavyGroundDiveKick", startup: 13, active: 9, total: 41, range: 87, damage: 25, stun: 25, rank: 5, height: "mid", kick: true, slideDistance: 125, knockdown: true },
    ex: { name: "exGroundDiveKick", startup: 6, active: 24, total: 44, range: 74, damage: 32, stun: 30, rank: 5, height: "mid", kick: true, slideDistance: 576, stopOnContact: true, knockdown: true, enhanced: true, revCost: 18 },
  },
  air: {
    lightKick: { name: "lightAirDiveKick", startup: 5, active: 26, total: 39, range: 72, damage: 18, stun: 21, rank: 5, height: "mid", kick: true, travel: 4, descent: 8, knockdown: true },
    heavyKick: { name: "heavyAirDiveKick", startup: 7, active: 32, total: 49, range: 81, damage: 27, stun: 25, rank: 5, height: "mid", kick: true, travel: 9, descent: 6, knockdown: true },
    ex: { name: "exAirDiveKick", startup: 5, active: 32, total: 49, range: 83, damage: 13, stun: 25, rank: 5, height: "mid", kick: true, travel: 10, descent: 7, hitLimit: 3, hitInterval: 4, launch: 10, enhanced: true, revCost: 20 },
  },
};
const bindings = [
  { left: "KeyA", right: "KeyD", jump: "KeyW", down: "KeyS", lightPunch: "KeyJ", heavyPunch: "KeyI", lightKick: "KeyK", heavyKick: "KeyL", spc: "KeyO" },
  { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", down: "ArrowDown", lightPunch: "Numpad4", heavyPunch: "Numpad8", lightKick: "Numpad5", heavyKick: "Numpad6", spc: "Numpad7" },
];
const BINDABLE_KEY = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Left|Right|Up|Down)|Space|BracketLeft|BracketRight|Comma|Period|Semicolon|Quote|Slash|Backslash|Minus|Equal)$/;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const grounded = (fighter) => fighter.y === FLOOR;

function findMove(query) {
  const moveSets = { ...moves, ...Object.fromEntries([
    ...Object.values(projectiles), ...Object.values(dragonPunches), ...Object.values(diveKicks.ground),
    ...Object.values(diveKicks.air), forwardThrow, backThrow,
  ].map((move) => [move.name, move])) };
  const normalName = query.toLowerCase().replace(/[\s-]+/g, "");
  const key = Object.keys(moveSets).find((name) => name.toLowerCase() === normalName);
  if (!key) return null;
  const { startup, damage, height } = moveSets[key];
  const name = key.replace(/([A-Z])/g, " $1").replace(/^ex\b/i, "EX").replace(/^./, (letter) => letter.toUpperCase());
  return { name, startup, damage, height };
}

function inputCode(event) {
  if (event.location !== 3 || event.code.startsWith("Numpad")) return event.code;
  const navigationDigits = { ArrowLeft: "4", Clear: "5", ArrowRight: "6", Home: "7", ArrowUp: "8" };
  const digit = navigationDigits[event.key] ?? event.key;
  return /^[4-8]$/.test(digit) ? `Numpad${digit}` : event.code;
}

function cameraCenter([one, two]) {
  const halfView = CAMERA_VIEW_WIDTH / 2;
  const stageInset = STAGE_EDGE - CAMERA_EDGE_PADDING;
  return clamp((one.x + two.x) / 2, stageInset + halfView, STAGE_WIDTH - stageInset - halfView);
}

function fighter(x, color, facing) {
  return { x, y: FLOOR, vy: 0, color, facing, health: MAX_HEALTH, cancelCharge: 0,
    cancelWindow: 0, cancelSlow: false, slowProgress: 0, delayedPresses: new Set(),
    grabbed: null, grabInput: false, techFlash: 0,
    revHeat: 0, revDelay: 0, overheated: false,
    stun: 0, blockstun: false, knockedDown: false, downFrames: 0, downDirection: 0,
    uppercutFall: false, forwardFall: false, thrownFromX: null,
    attack: null, lastMove: null, crouching: false, combo: 0, buffer: null, cancelFlash: 0,
    idlePhase: 0, walkPhase: 0, walkBlend: 0, walkDirection: 1, impact: null,
    motionFrames: 0, motionDirection: null, motionSpecial: null, motionFacing: facing, projectiles: [] };
}

function updateFighter(player, opponent, controls, held, pressed) {
  if (player.revDelay > 0) {
    player.revDelay--;
  } else if (player.revHeat > 0) {
    player.revHeat = Math.max(0, player.revHeat - (player.overheated ? OVERHEAT_DRAIN : REV_DRAIN));
    if (!player.revHeat) player.overheated = false;
  }
  const waitingForLanding = player.knockedDown && !grounded(player);
  player.stun = Math.max(waitingForLanding ? 1 : 0, player.stun - 1);
  if (player.knockedDown) player.downFrames++;
  if (!player.stun) {
    player.blockstun = false;
    player.knockedDown = false;
    player.thrownFromX = null;
  }
  player.crouching = grounded(player) && held.has(controls.down);
  player.cancelFlash = Math.max(0, player.cancelFlash - 1);
  player.techFlash = Math.max(0, player.techFlash - 1);
  player.cancelWindow = Math.max(0, player.cancelWindow - 1);
  if (player.impact && --player.impact.frames === 0) player.impact = null;

  if (player.attack) {
    player.attack.age++;
    if (player.attack.move.rise && player.attack.age === player.attack.move.startup) {
      player.vy = -player.attack.move.rise;
    }
    if (player.attack.age >= player.attack.move.total) player.attack = null;
  }
  if (!player.attack && grounded(player) && !player.stun && opponent.x !== player.x) {
    player.facing = Math.sign(opponent.x - player.x);
  }
  const wantsCancel = pressed.has(controls.spc);
  const forward = player.facing === 1 ? controls.right : controls.left;
  const back = player.facing === 1 ? controls.left : controls.right;
  const lightPunch = pressed.has(controls.lightPunch);
  const lightKick = pressed.has(controls.lightKick);
  const earlyLight = player.attack?.age <= 2 && (
    (player.attack.name === "lightPunch" && lightKick) || (player.attack.name === "lightKick" && lightPunch));
  player.grabInput = (lightPunch && (lightKick || held.has(controls.lightKick)))
    || (lightKick && held.has(controls.lightPunch)) || earlyLight;
  if (player.grabbed) return;
  player.motionFrames = Math.max(0, player.motionFrames - 1);
  if (!player.motionFrames || player.motionFacing !== player.facing) {
    player.motionDirection = null;
    player.motionSpecial = null;
  }
  for (const code of pressed) {
    if (code !== controls.down && code !== forward && code !== back) continue;
    const direction = code === forward ? "forward" : code === back ? "back" : "down";
    if (player.motionDirection && direction !== player.motionDirection) {
      player.motionSpecial = player.motionDirection === "down"
        ? (direction === "back" ? diveKicks : projectiles)
        : direction === "down" && player.motionDirection === "forward" ? dragonPunches : null;
    } else if (!player.motionDirection && direction !== "down" && held.has(controls.down)) {
      player.motionSpecial = direction === "back" ? diveKicks : projectiles;
    }
    player.motionDirection = direction;
    player.motionFacing = player.facing;
    player.motionFrames = MOTION_WINDOW;
  }
  // Rolling from down-forward to forward completes the projectile motion.
  if (player.motionDirection === "down" && !held.has(controls.down)
    && held.has(forward) && !held.has(back)) {
    player.motionDirection = "forward";
    player.motionSpecial = projectiles;
  }
  const pending = player.buffer;
  if (player.grabInput && grounded(player)) {
    if (earlyLight) player.attack = null;
    player.buffer = { name: "lightPunch", special: held.has(back) || pressed.has(back) ? backThrow : forwardThrow, frames: 9 };
    player.motionFrames = 0;
    player.motionDirection = null;
    player.motionSpecial = null;
  } else if (pending?.chordFrames && pressed.has(pending.otherButton)) {
    pending.special = pending.enhanced;
    pending.chordFrames = 0;
  } else {
    if (pending?.chordFrames) pending.chordFrames--;
    for (const name of Object.keys(moves)) {
      if (!pressed.has(controls[name])) continue;
      const family = player.motionSpecial === diveKicks
        ? diveKicks[grounded(player) ? "ground" : "air"]
        : grounded(player) && player.motionSpecial;
      const special = family?.[name];
      player.buffer = { name, special, frames: special ? SPECIAL_BUFFER_FRAMES : 9 };
      if (special) {
        if (family.ex) {
          const otherAction = special.kick
            ? (name === "lightKick" ? "heavyKick" : "lightKick")
            : (name === "lightPunch" ? "heavyPunch" : "lightPunch");
          const otherButton = controls[otherAction];
          if (pressed.has(otherButton)) {
            player.buffer.special = family.ex;
          } else {
            Object.assign(player.buffer, { otherButton, enhanced: family.ex, chordFrames: EX_CHORD_FRAMES });
          }
        }
        player.motionFrames = 0;
        player.motionDirection = null;
        player.motionSpecial = null;
        break;
      }
    }
  }
  if (player.buffer && --player.buffer.frames <= 0) player.buffer = null;
  if (player.overheated && player.buffer?.special?.revCost) player.buffer = null;
  if (player.stun) return;

  if (!player.overheated && wantsCancel && player.cancelWindow && player.cancelCharge >= CANCEL_STOCK) {
    player.cancelCharge -= CANCEL_STOCK;
    player.attack = null;
    player.cancelWindow = 0;
    player.cancelSlow = true;
    player.cancelFlash = 13;
  }

  if (player.buffer?.chordFrames) return;
  if (player.buffer) {
    const { name, special } = player.buffer;
    const normal = moves[name];
    const move = special || (player.crouching && normal.crouchHeight ? { ...normal, height: normal.crouchHeight } : normal);
    const current = player.attack;
    const launchFollowUp = current?.move.launch && !special
      && (current.move.hitLimit ? current.spent : current.age >= current.move.startup + current.move.active);
    const chain = current?.hit && (move.rank > current.move.rank || launchFollowUp);
    if ((!player.attack || chain) && (!special || grounded(player) !== Boolean(special.descent))) {
      const record = { name: special ? move.name : name, move, contactAge: move.startup, damage: move.damage };
      player.attack = { name: record.name, move, record, age: 0, hit: false, spent: false, hits: 0, nextHitAge: 0 };
      player.lastMove = record;
      player.buffer = null;
      if (move.revCost) {
        player.revHeat = Math.min(REV_MAX, player.revHeat + move.revCost * REV_MAX / 100);
        player.revDelay = REV_COOL_DELAY;
        player.overheated = player.revHeat === REV_MAX;
      }
    }
  }
  const launchAttack = player.attack?.move.launch && !player.attack.move.descent;
  const dive = player.attack?.move;
  const diveStopped = player.attack?.spent && (dive?.stopOnContact || dive?.hitLimit);
  if ((dive?.slideDistance || dive?.travel) && !diveStopped
    && active(player.attack) && grounded(player) !== Boolean(dive.descent)) {
    const speed = dive.slideDistance ? dive.slideDistance / dive.active : dive.travel;
    player.x += player.facing * speed;
    if (dive.descent) player.vy = dive.hitLimit && player.attack.hits ? 1.25 : dive.descent;
  }
  if (launchAttack && grounded(player) && pressed.has(controls.jump)) {
    player.vy = -12;
  }
  const steeringJump = launchAttack && (!grounded(player) || player.vy < 0);
  if (!steeringJump && (player.attack || player.crouching)) return;

  const direction = Number(held.has(controls.right)) - Number(held.has(controls.left));
  const walkSpeed = direction === -player.facing ? 2.88 : 3.84;
  const speed = grounded(player) && !steeringJump ? walkSpeed : 3.5;
  player.x += direction * speed * (player.overheated ? OVERHEAT_SPEED : 1);
  if (grounded(player) && pressed.has(controls.jump)) player.vy = -12;
  return direction;
}

function active(attack) {
  return attack && attack.age >= attack.move.startup && attack.age < attack.move.startup + attack.move.active;
}

function hitStun(move, contactAge) {
  return move.knockdown ? Math.max(move.stun, move.total - contactAge + KNOCKDOWN_ADVANTAGE) : move.stun;
}

function contact(from, to, controls, held, autoBlock = false) {
  const attack = from.attack;
  if (!active(attack) || attack.move.grab || attack.spent || attack.age < attack.nextHitAge || to.knockedDown) return null;
  if (attack.move.descent && grounded(from)) return null;
  const distance = (to.x - from.x) * from.facing;
  if (distance < -12 || distance > attack.move.range || Math.abs(to.y - from.y) > 57) return null;
  const hit = makeHit(from, to, attack, attack.age, from.facing, controls, held, autoBlock);
  attack.hits++;
  attack.spent = hit.blocked || attack.hits >= (attack.move.hitLimit ?? 1);
  attack.nextHitAge = attack.age + (attack.move.hitInterval ?? 0);
  return hit;
}

function makeHit(from, to, attack, age, direction, controls, held, autoBlock) {
  const back = direction === 1 ? controls.right : controls.left;
  const forward = back === controls.right ? controls.left : controls.right;
  const blocked = autoBlock || (grounded(to) && !to.attack && !to.grabbed && (!to.stun || to.blockstun)
    && held.has(back) && !held.has(forward)
    && (attack.move.height === "mid" || to.crouching === (attack.move.height === "low")));
  return { from, to, attack, age, direction, blocked };
}

function projectileHits(from, to, controls, held, autoBlock, advanced) {
  const attack = from.attack;
  if (advanced && attack?.move.speed && attack.age === attack.move.startup) {
    from.projectiles.push({ attack, x: from.x + from.facing * 24, y: from.y - 56,
      direction: from.facing, age: attack.age });
  }
  const hits = [];
  from.projectiles = from.projectiles.filter((shot) => {
    if (shot.age === shot.attack.move.startup) {
      shot.age++;
      return true;
    }
    const previousX = shot.x;
    shot.x += shot.direction * shot.attack.move.speed;
    const near = to.x >= Math.min(previousX, shot.x) - 22 && to.x <= Math.max(previousX, shot.x) + 22;
    if (near && !to.knockedDown && shot.y >= to.y - (to.crouching ? 85 : 110) && shot.y <= to.y) {
      hits.push(makeHit(from, to, shot.attack, shot.age, shot.direction, controls, held, autoBlock));
      return false;
    }
    shot.age++;
    return shot.x >= 0 && shot.x <= STAGE_WIDTH;
  });
  return hits;
}

function resolveHit({ from, to, attack, age, direction, blocked }) {
  const { move, record } = attack;
  record.contactAge = age;
  to.impact = { frames: 12, x: to.x - direction * 15,
    y: to.y - (move.height === "low" ? 28 : to.crouching ? 44 : 58), direction, rank: move.rank, blocked };
  const pushDirection = Math.sign(to.x - from.x) || direction;
  const uppercutFall = Boolean(move.knockdown && move.rise);
  const pushback = blocked ? 20 : move.grab ? 33 : uppercutFall ? 26 : 6;
  to.x = clamp(to.x + pushDirection * pushback,
    Math.max(STAGE_EDGE, from.x - MAX_FIGHTER_DISTANCE),
    Math.min(STAGE_WIDTH - STAGE_EDGE, from.x + MAX_FIGHTER_DISTANCE));
  const corner = pushDirection === 1 ? STAGE_WIDTH - STAGE_EDGE : STAGE_EDGE;
  if (to.x === corner) {
    from.x = clamp(from.x - pushDirection * (blocked ? 8 : 12),
      Math.max(STAGE_EDGE, to.x - MAX_FIGHTER_DISTANCE),
      Math.min(STAGE_WIDTH - STAGE_EDGE, to.x + MAX_FIGHTER_DISTANCE));
  }
  if (blocked) {
    from.combo = 0;
    to.cancelCharge = Math.min(CANCEL_CAPACITY, to.cancelCharge + CANCEL_BLOCK);
    if (to.overheated) {
      const chip = Math.max(1, Math.floor(move.damage * OVERHEAT_CHIP));
      to.health = Math.max(0, to.health - chip);
    }
    to.stun = BLOCKSTUN;
    to.blockstun = true;
    return;
  }

  attack.hit = true;
  from.combo++;
  from.cancelCharge = Math.min(CANCEL_CAPACITY, from.cancelCharge + CANCEL_HIT_GIVEN);
  to.cancelCharge = Math.min(CANCEL_CAPACITY, to.cancelCharge + CANCEL_HIT_TAKEN);
  from.cancelWindow = CANCEL_WINDOW + 1;
  from.cancelSlow = false;
  const damage = Math.min(to.health, Math.ceil(move.damage * Math.max(0.35, 1 - (from.combo - 1) * 0.12)));
  record.damage = move.hitLimit && attack.hits > 1 ? record.damage + damage : damage;
  to.health -= damage;
  to.grabbed = null;
  to.attack = null;
  to.blockstun = false;
  to.knockedDown = Boolean(move.knockdown);
  to.downFrames = 0;
  to.downDirection = pushDirection;
  to.uppercutFall = uppercutFall;
  to.forwardFall = Boolean(move.slideDistance);
  to.stun = hitStun(move, age);
  if (move.hitLimit && !attack.spent) {
    from.y = Math.min(from.y, FLOOR - 12);
    from.vy = 0;
  } else if (move.launch) {
    to.vy = -move.launch;
  } else if (!to.knockedDown && !grounded(to)) {
    to.vy = Math.min(to.vy, -3);
  }
}

function techThrow(one, two) {
  const left = one.x <= two.x ? one : two;
  const right = left === one ? two : one;
  left.x = clamp((left.x + right.x - THROW_TECH_SPACING) / 2,
    STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE - THROW_TECH_SPACING);
  right.x = left.x + THROW_TECH_SPACING;
  for (const player of [one, two]) {
    player.attack = null;
    player.buffer = null;
    player.grabbed = null;
    player.techFlash = 18;
    player.stun = 10;
  }
}

function updateThrows(players, advances) {
  players.forEach((defender, index) => {
    if (!advances[index] || !defender.grabbed) return;
    const { attacker, attack } = defender.grabbed;
    if (defender.grabInput && attacker.attack === attack) {
      techThrow(attacker, defender);
      return;
    }
    if (attacker.attack !== attack || !attacker.health || !defender.health) {
      defender.grabbed = null;
      return;
    }
    if (--defender.grabbed.frames > 0) return;
    const releaseX = attacker.x + attacker.facing * 30;
    defender.grabbed = null;
    attack.releaseAge = attack.age;
    attack.releaseX = attacker.x;
    let direction = attacker.facing;
    if (attack.move.swapSides) {
      [attacker.x, defender.x] = [defender.x, attacker.x];
      direction *= -1;
      attacker.facing = direction;
      defender.facing = -direction;
    }
    resolveHit({ from: attacker, to: defender, attack, age: attack.age, direction, blocked: false });
    defender.thrownFromX = releaseX;
  });
  players.forEach((attacker, index) => {
    const defender = players[1 - index];
    const attack = attacker.attack;
    if (!advances[index] || !active(attack) || !attack.move.grab || attack.spent
      || !grounded(attacker) || !grounded(defender) || defender.stun || defender.grabbed
      || !attacker.health || !defender.health) return;
    const distance = (defender.x - attacker.x) * attacker.facing;
    if (distance < 0 || distance > attack.move.range) return;
    attack.spent = true;
    if (defender.attack?.move.grab && defender.attack.age <= defender.attack.move.startup) {
      techThrow(attacker, defender);
    } else {
      defender.attack = null;
      defender.buffer = null;
      defender.grabbed = { attacker, attack, frames: THROW_TECH_FRAMES };
      attack.grabTarget = defender;
    }
  });
}

function cpuInput(cpu, player, opponent) {
  const held = cpu.held;
  const pressed = new Set();
  if (cpu.wait > 0) {
    cpu.wait--;
    return pressed;
  }
  const { reaction, guardChance, attackChance, chainChance } = cpu.difficulty;
  cpu.wait = reaction - 1;
  held.clear();
  if (player.knockedDown || (player.stun > 1 && !player.blockstun)) return pressed;

  const controls = bindings[1];
  const distance = Math.abs(opponent.x - player.x);
  const toward = opponent.x >= player.x ? controls.right : controls.left;
  const away = toward === controls.right ? controls.left : controls.right;
  if (player.attack) {
    if (player.attack.hit && Math.random() < chainChance) {
      const next = Object.entries(moves).find(([, move]) => move.rank > player.attack.move.rank && move.range >= distance);
      if (next) pressed.add(controls[next[0]]);
    }
    return pressed;
  }

  const incomingShot = opponent.projectiles.find((shot) =>
    (player.x - shot.x) * shot.direction >= 0 && Math.abs(player.x - shot.x) < 105);
  const approachingStrike = opponent.attack && !opponent.attack.spent && !opponent.attack.move.speed
    && distance <= opponent.attack.move.range + 16 && Math.abs(player.y - opponent.y) <= 65;
  if (grounded(player) && (approachingStrike || incomingShot) && Math.random() < guardChance) {
    held.add(incomingShot ? (incomingShot.direction === 1 ? controls.right : controls.left) : away);
    if (!incomingShot && opponent.attack.move.height === "low") held.add(controls.down);
  } else if (distance <= 95 && Math.abs(player.y - opponent.y) <= 52 && Math.random() < attackChance) {
    const choices = Object.entries(moves).filter(([, move]) => move.range >= distance);
    const [name] = choices[Math.floor(Math.random() * choices.length)];
    if (name.endsWith("Kick") && grounded(player) && Math.random() < chainChance) held.add(controls.down);
    pressed.add(controls[name]);
  } else if (distance > 58) {
    held.add(toward);
  }
  return pressed;
}

function step(players, held, pressed, training, dummyBlocks = false, cpu = null) {
  const [one, two] = players;
  const startingX = players.map((player) => player.x);
  const playerTwoHeld = training ? new Set() : cpu ? cpu.held : held;
  const advances = players.map((player, index) => {
    if (!players[1 - index].cancelSlow) {
      player.slowProgress = 0;
      return true;
    }
    player.slowProgress += CANCEL_TIME_SCALE;
    if (player.slowProgress + 1e-9 < 1) return false;
    player.slowProgress = Math.max(0, player.slowProgress - 1);
    return true;
  });
  const playerTwoPressed = training ? playerTwoHeld : cpu
    ? (advances[1] ? cpuInput(cpu, two, one) : new Set()) : pressed;
  const movement = players.map((player, index) => {
    for (const code of (index === 0 ? pressed : playerTwoPressed)) player.delayedPresses.add(code);
    if (!advances[index]) return undefined;
    const direction = updateFighter(player, players[1 - index], bindings[index],
      index === 0 ? held : playerTwoHeld, player.delayedPresses);
    player.delayedPresses.clear();
    return direction;
  });
  if (!two.stun) one.combo = 0;
  if (!one.stun) two.combo = 0;

  players.forEach((player, index) => {
    if (!advances[index]) return;
    player.y = Math.min(FLOOR, player.y + player.vy);
    player.vy = grounded(player) ? 0 : player.vy + GRAVITY;
    player.x = clamp(player.x, STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE);
  });

  const leftIndex = one.x <= two.x ? 0 : 1;
  const left = players[leftIndex];
  const right = players[1 - leftIndex];
  const separation = right.x - left.x;
  if (separation > MAX_FIGHTER_DISTANCE) {
    // Share the correction between fighters according to how far each moved outward.
    const leftRetreat = Math.max(0, startingX[leftIndex] - left.x);
    const rightRetreat = Math.max(0, right.x - startingX[1 - leftIndex]);
    left.x += (separation - MAX_FIGHTER_DISTANCE) * leftRetreat / (leftRetreat + rightRetreat);
    right.x = left.x + MAX_FIGHTER_DISTANCE;
  }

  if (Math.abs(one.y - two.y) < 65 && Math.abs(one.x - two.x) < 46) {
    left.x = clamp((left.x + right.x) / 2 - 23, STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE - 46);
    right.x = left.x + 46;
  }

  players.forEach((player, index) => {
    if (!advances[index]) return;
    const travel = player.x - startingX[index];
    const walking = grounded(player) && travel * movement[index] > 0.25;
    player.idlePhase += 0.075;
    if (walking) {
      player.walkDirection = Math.sign(travel) * player.facing;
      player.walkPhase += Math.abs(travel) * 0.047;
    }
    player.walkBlend = clamp(player.walkBlend + (walking ? 0.2 : -0.2), 0, 1);
  });

  // Capture both contacts before applying stun so simultaneous strikes can trade.
  const hits = [
    advances[0] ? contact(one, two, bindings[1], playerTwoHeld, training && dummyBlocks) : null,
    advances[1] ? contact(two, one, bindings[0], held) : null,
    ...projectileHits(one, two, bindings[1], playerTwoHeld, training && dummyBlocks, advances[0]),
    ...projectileHits(two, one, bindings[0], held, false, advances[1]),
  ];
  for (const hit of hits) {
    if (hit) resolveHit(hit);
  }
  updateThrows(players, advances);
  for (const player of players) player.x = clamp(player.x, STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE);
  if (training && two.health === 0) two.health = MAX_HEALTH;
}

function boot() {
  const canvas = document.querySelector("#arena");
  const arenaContext = canvas.getContext("2d");
  let ctx = arenaContext;
  const titleScreen = document.querySelector("#title-screen");
  const gameScreen = document.querySelector("#game-screen");
  const titleCanvas = document.querySelector("#title-scene");
  const titleContext = titleCanvas.getContext("2d");
  const titleOptions = document.querySelector("#title-options");
  const accountDialog = document.querySelector("#account-dialog");
  const accountForm = document.querySelector("#account-form");
  const accountStatus = document.querySelector("#account-status");
  const accountPassword = document.querySelector("#account-password");
  const skipAccount = document.querySelector("#skip-account");
  const onlineDialog = document.querySelector("#online-dialog");
  const onlineStatus = document.querySelector("#online-status");
  const leaderboardScreen = document.querySelector("#leaderboard-screen");
  const leaderboardButton = document.querySelector("#open-leaderboard");
  let account = null;
  let accountsAvailable = false;
  let matchmakingAvailable = false;
  let online = null;
  let onlineVersion = 0;
  let onlineLeave = Promise.resolve();
  let layoutSave = Promise.resolve();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bindingRows = document.querySelector("#binding-rows");
  const bindingStatus = document.querySelector("#binding-status");
  const controlGuide = document.querySelector("#control-guide");
  const bindingActions = {
    left: "Move left", right: "Move right", jump: "Jump", down: "Crouch",
    lightPunch: "Light punch", lightKick: "Light kick",
    heavyPunch: "Heavy punch", heavyKick: "Heavy kick", spc: "SPC",
  };
  const defaultBindings = bindings.map((player) => ({ ...player }));
  const storageKey = "fighting-verse-keyboard";
  const bindable = BINDABLE_KEY;
  let pendingBinding = null;
  const trainingButton = document.querySelector("#open-training");
  const titleFighters = [fighter(0, "#72b9ff", 1), fighter(0, "#ffab67", -1)];
  const pointer = { x: 0, y: 0 };
  const menuCamera = { x: 0, y: 0 };
  let flameTime = 0;
  const tutorialScreen = document.querySelector("#tutorial-screen");
  const tutorialButton = document.querySelector("#open-tutorial");
  const moveList = document.querySelector("#move-list");
  const demoDialog = document.querySelector("#move-demo");
  const demoCanvas = document.querySelector("#demo-arena");
  const demoContext = demoCanvas.getContext("2d");
  const demoTitle = document.querySelector("#demo-title");
  const demoInput = document.querySelector("#demo-input");
  const demoDescription = document.querySelector("#demo-description");
  let demo = null;
  const mode = document.querySelector("#mode");
  const mainMenu = document.querySelector("#main-menu");
  const versusButton = document.querySelector("#open-versus");
  const versusSetup = document.querySelector("#versus-setup");
  const difficultyMenu = document.querySelector("#cpu-difficulty");
  const cpuButton = document.querySelector("#start-cpu");
  const difficultyButtons = difficultyMenu.querySelectorAll("[data-difficulty]");
  const resetButton = document.querySelector("#reset");
  const practiceMenu = document.querySelector("#practice-menu");
  const showFrameData = document.querySelector("#show-frame-data");
  const showDistanceRuler = document.querySelector("#show-distance-ruler");
  const dummyBlocks = document.querySelector("#dummy-blocks");
  const frameData = document.querySelector("#frame-data");
  const frameValues = Array.from(frameData.querySelectorAll("dd"));
  const practiceHint = document.querySelector("#practice-hint");
  const held = new Set();
  const pressed = new Set();
  const keys = new Set(bindings.flatMap(Object.values));
  let training = true;
  let players;
  let accumulator = 0;
  let previous;
  let countdown = 0;
  let cpuDifficulty = null;
  let cpu = null;
  let wins = [0, 0];
  let roundResult = null;
  let roundBreak = 0;

  function keyName(code) {
    const symbols = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓",
      BracketLeft: "[", BracketRight: "]", Comma: ",", Period: ".", Semicolon: ";",
      Quote: "'", Slash: "/", Backslash: "\\", Minus: "-", Equal: "=" };
    return symbols[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Numpad ");
  }
  function applyBindings(layout) {
    keys.clear();
    bindings.forEach((player, index) => {
      Object.assign(player, layout[index]);
      Object.values(player).forEach((code) => keys.add(code));
    });
    held.clear();
    pressed.clear();
  }
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length === bindings.length) {
      const actions = Object.keys(bindingActions);
      const layout = saved.map((player) => Object.fromEntries(actions.map((action) => [action, player?.[action]])));
      const codes = layout.flatMap(Object.values);
      if (codes.every((code) => typeof code === "string" && bindable.test(code))
        && new Set(codes).size === codes.length) applyBindings(layout);
    }
  } catch {
    // Storage may be unavailable for local files or private sessions.
  }

  function refreshBindings() {
    for (const button of bindingRows.querySelectorAll("button")) {
      const { player, action } = button.dataset;
      button.textContent = keyName(bindings[Number(player)][action]);
      button.setAttribute("aria-label", `Player ${Number(player) + 1} ${bindingActions[action]}, ${button.textContent}`);
    }
    controlGuide.replaceChildren(...bindings.map((player, index) => {
      const group = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `Player ${index + 1}`;
      group.append(title);
      const summary = document.createElement("p");
      summary.textContent = Object.entries(bindingActions)
        .map(([action, label]) => `${keyName(player[action])} ${label}`).join(" · ");
      group.append(summary);
      return group;
    }));
  }
  function saveBindings(message) {
    refreshBindings();
    if (account) {
      const layout = bindings.map((player) => ({ ...player }));
      bindingStatus.textContent = message;
      layoutSave = layoutSave.catch(() => {}).then(() => api("/api/layout", { layout }))
        .catch(() => { bindingStatus.textContent = "Controls changed for this session. Account save failed."; });
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(bindings));
      bindingStatus.textContent = message;
    } catch {
      bindingStatus.textContent = `${message} Available for this session.`;
    }
  }

  async function api(route, body) {
    if (window.location.protocol === "file:") throw new Error("Open the game through its server to use this feature.");
    const options = body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    };
    const response = await fetch(route, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }

  async function checkAccounts() {
    accountStatus.textContent = "Checking account availability…";
    try {
      const capabilities = await api("/api/capabilities");
      accountsAvailable = capabilities.accounts === true;
      matchmakingAvailable = capabilities.online === true;
    } catch {
      accountsAvailable = false;
      matchmakingAvailable = false;
    }
    accountForm.hidden = !accountsAvailable;
    accountStatus.textContent = accountsAvailable ? ""
      : "Accounts and Online Play are unavailable on this build. Continue as guest to play.";
  }
  const lookupForm = document.querySelector("#move-lookup");
  lookupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = document.querySelector("#lookup-result");
    const button = lookupForm.querySelector("button");
    button.disabled = true;
    result.textContent = "Looking up move…";
    try {
      const move = await api("/api/move-lookup", { move: document.querySelector("#lookup-name").value });
      result.textContent = `${move.name} · ${move.startup} startup frames · ${move.damage} damage · ${move.height}`;
    } catch (error) {
      result.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  accountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const action = event.submitter?.value === "register" ? "register" : "login";
    const buttons = accountForm.querySelectorAll("button");
    buttons.forEach((button) => { button.disabled = true; });
    skipAccount.disabled = true;
    accountStatus.textContent = "";
    try {
      account = await api(`/api/${action}`, {
        name: document.querySelector("#account-name").value, password: accountPassword.value,
      });
      if (account.layout) {
        const layout = account.layout.map((player) => Object.fromEntries(
          Object.keys(bindingActions).map((key) => [key, player?.[key]])));
        const codes = layout.flatMap(Object.values);
        if (codes.length === keys.size && codes.every((code) => typeof code === "string" && bindable.test(code))
          && new Set(codes).size === codes.length) applyBindings(layout);
      } else {
        saveBindings("Controls saved.");
      }
      refreshBindings();
      accountPassword.value = "";
      accountDialog.close();
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
      skipAccount.disabled = false;
    }
  });
  accountDialog.addEventListener("cancel", (event) => event.preventDefault());
  skipAccount.addEventListener("click", () => {
    accountPassword.value = "";
    accountDialog.close();
    if (accountsAvailable) api("/api/logout", {}).catch(() => {});
  });
  leaderboardButton.addEventListener("click", async () => {
    titleScreen.hidden = true;
    leaderboardScreen.hidden = false;
    document.querySelector("#leaderboard-back").focus();
    const status = document.querySelector("#leaderboard-status");
    const rows = document.querySelector("#leaderboard-rows");
    rows.replaceChildren();
    status.textContent = "Loading leaderboard…";
    try {
      const data = await api("/api/leaderboard");
      status.textContent = data.length ? "" : "No accounts yet.";
      for (const player of data) {
        const row = rows.insertRow();
        for (const value of [player.name, player.matches, player.wins, player.losses]) {
          row.insertCell().textContent = String(value);
        }
      }
    } catch (error) {
      status.textContent = error.message;
    }
  });
  document.querySelector("#leaderboard-back").addEventListener("click", () => {
    leaderboardScreen.hidden = true;
    titleScreen.hidden = false;
    leaderboardButton.focus();
  });
  for (const [action, label] of Object.entries(bindingActions)) {
    const row = bindingRows.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = label;
    row.append(heading);
    bindings.forEach((player, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.player = index;
      button.dataset.action = action;
      button.addEventListener("click", () => {
        pendingBinding = { index, action };
        bindingStatus.textContent = `Press a key for Player ${index + 1} · ${label}. Esc cancels.`;
      });
      row.insertCell().append(button);
    });
  }
  refreshBindings();
  const tutorialMoves = {
    Normals: [
      { title: "Light Punch", buttons: ["lightPunch"], input: "Light Punch" },
      { title: "Heavy Punch", buttons: ["heavyPunch"], input: "Heavy Punch" },
      { title: "Light Kick", buttons: ["lightKick"], input: "Light Kick" },
      { title: "Heavy Kick", buttons: ["heavyKick"], input: "Heavy Kick" },
      { title: "Crouching Light Kick", buttons: ["lightKick"], input: "Hold Down + Light Kick", crouch: true },
      { title: "Crouching Heavy Kick", buttons: ["heavyKick"], input: "Hold Down + Heavy Kick", crouch: true },
    ],
    Projectiles: [
      { title: "Light Projectile", buttons: ["lightPunch"], input: "Down → Forward + Light Punch",
        description: "Quick startup and a slow-moving shot.", motion: ["down", "right"], distance: 160 },
      { title: "Heavy Projectile", buttons: ["heavyPunch"], input: "Down → Forward + Heavy Punch",
        description: "A longer wind-up releases a faster, harder-hitting shot.", motion: ["down", "right"], distance: 160 },
      { title: "EX Projectile", buttons: ["lightPunch", "heavyPunch"], input: "Down → Forward + both punches",
        description: "A fast release fires the strongest and fastest projectile.", motion: ["down", "right"], distance: 160 },
    ],
    "Dragon Punches": [
      { title: "Light Dragon Punch", buttons: ["lightPunch"], input: "Forward → Down + Light Punch",
        description: "A quick rising uppercut that knocks the opponent down.", motion: ["right", "down"] },
      { title: "Heavy Dragon Punch", buttons: ["heavyPunch"], input: "Forward → Down + Heavy Punch",
        description: "A slower uppercut that rises higher and hits harder.", motion: ["right", "down"] },
      { title: "EX Dragon Punch", buttons: ["lightPunch", "heavyPunch"], input: "Forward → Down + both punches",
        description: "Launches the opponent for a juggle while the attacker stays grounded.", motion: ["right", "down"] },
    ],
    "Dive Kicks": [
      { title: "Light Ground Dive Kick", buttons: ["lightKick"], input: "Down → Back + Light Kick",
        description: "Slides 50 units and hits low, knocking the opponent down.", motion: ["down", "left"], distance: 100 },
      { title: "Heavy Ground Dive Kick", buttons: ["heavyKick"], input: "Down → Back + Heavy Kick",
        description: "Slides 125 units and hits mid, knocking the opponent down.", motion: ["down", "left"], distance: 150 },
      { title: "Light Air Dive Kick", buttons: ["lightKick"], input: "In air: Down → Back + Light Kick",
        description: "Dives slowly at a steep angle and knocks the opponent down.", motion: ["down", "left"], air: true, distance: 105 },
      { title: "Heavy Air Dive Kick", buttons: ["heavyKick"], input: "In air: Down → Back + Heavy Kick",
        description: "Dives faster at a shallower angle and knocks the opponent down.", motion: ["down", "left"], air: true, distance: 150 },
      { title: "EX Ground Dive Kick", buttons: ["lightKick", "heavyKick"], input: "Down → Back + both kicks",
        description: "Rushes across the screen, stopping on contact. A clean hit knocks the opponent down.", motion: ["down", "left"], distance: 280 },
      { title: "EX Air Dive Kick", buttons: ["lightKick", "heavyKick"], input: "In air: Down → Back + both kicks",
        description: "Hits up to three times. The final hit launches the opponent for a follow-up.", motion: ["down", "left"], air: true, distance: 150 },
    ],
    Throws: [
      { title: "Forward Throw", buttons: ["lightPunch", "lightKick"], input: "Light Punch + Light Kick",
        description: "Grab a nearby grounded opponent through their guard and throw them forward." },
      { title: "Back Throw", buttons: ["lightPunch", "lightKick"], input: "Hold Back + Light Punch + Light Kick",
        description: "Grab a nearby grounded opponent and switch sides before throwing them.", backThrow: true },
      { title: "Throw Tech", buttons: ["lightPunch", "lightKick"], input: "Light Punch + Light Kick after being grabbed",
        description: "Break the throw within six frames to push both fighters apart.", tech: true },
    ],
    "SPC Cancel": [
      { title: "SPC Cancel", buttons: ["lightPunch"], input: "On hit: SPC",
        description: "Spend one Cancel Bar to end your move early. Your opponent slows down until you land another hit.", cancel: true },
    ],
  };
  for (const [category, entries] of Object.entries(tutorialMoves)) {
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = category;
    section.append(heading);
    for (const entry of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = entry.title;
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", () => {
        demo = { entry, ticks: 0, elapsed: 0, fighters: [] };
        demoTitle.textContent = entry.title;
        demoInput.textContent = entry.input;
        demoDescription.textContent = entry.description ?? "";
        demoDescription.hidden = !entry.description;
        demoDialog.showModal();
      });
      section.append(button);
    }
    moveList.append(section);
  }
  tutorialButton.addEventListener("click", () => {
    titleScreen.hidden = true;
    tutorialScreen.hidden = false;
    document.querySelector("#tutorial-home").focus();
  });
  document.querySelector("#tutorial-home").addEventListener("click", () => {
    tutorialScreen.hidden = true;
    titleScreen.hidden = false;
    tutorialButton.focus();
  });
  demoDialog.addEventListener("close", () => { demo = null; });
  document.querySelector("#reset-bindings").addEventListener("click", () => {
    pendingBinding = null;
    applyBindings(defaultBindings);
    saveBindings("Default bindings restored.");
  });
  titleOptions.addEventListener("close", () => {
    pendingBinding = null;
    bindingStatus.textContent = "Select a binding to change it.";
  });

  function reset(keepCharge = false) {
    const halfSpacing = training ? 23 : 75;
    const charge = keepCharge ? players.map((player) => player.cancelCharge) : [0, 0];
    players = [fighter(STAGE_WIDTH / 2 - halfSpacing, "#72b9ff", 1),
      fighter(STAGE_WIDTH / 2 + halfSpacing, "#ffab67", -1)];
    players.forEach((player, index) => { player.cancelCharge = charge[index]; });
    cpu = cpuDifficulty ? { difficulty: cpuDifficulty, wait: 0, held: new Set() } : null;
    held.clear();
    pressed.clear();
    accumulator = 0;
    previous = undefined;
    countdown = training ? 0 : VERSUS_COUNTDOWN_MS;
    roundResult = null;
    roundBreak = 0;
    resetButton.textContent = "Reset round";
  }
  function startGame(practice, difficulty = null) {
    training = practice;
    cpuDifficulty = difficulty;
    wins = [0, 0];
    titleScreen.hidden = true;
    mainMenu.hidden = false;
    versusSetup.hidden = true;
    difficultyMenu.hidden = true;
    gameScreen.hidden = false;
    delete gameScreen.dataset.online;
    mode.hidden = false;
    resetButton.hidden = false;
    mode.textContent = training ? "Switch to local versus" : "Switch to practice";
    practiceHint.hidden = !training;
    reset();
    canvas.focus();
  }
  function leaveOnline() {
    if (!online) return;
    const request = online.request;
    onlineVersion++;
    online = null;
    onlineLeave = Promise.resolve(request).catch(() => {})
      .then(() => api("/api/online", { leave: true })).catch(() => {});
  }
  document.querySelector("#open-online").addEventListener("click", () => {
    if (!matchmakingAvailable) {
      onlineStatus.textContent = "Online Play requires a connected game server. Training Room and Local Versus are available here.";
      onlineDialog.showModal();
      return;
    }
    if (!account) {
      accountStatus.textContent = "Log in or create an account to play online.";
      accountDialog.showModal();
      return;
    }
    online = { version: ++onlineVersion, pending: false, at: 0, match: null };
    onlineStatus.textContent = "Looking for an opponent…";
    onlineDialog.showModal();
  });
  function leaveQueue() {
    leaveOnline();
    onlineDialog.close();
  }
  document.querySelector("#leave-queue").addEventListener("click", leaveQueue);
  onlineDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    leaveQueue();
  });
  async function pollOnline(time) {
    if (!online || online.pending || time < online.at || online.match?.finished) return;
    const session = online;
    session.pending = true;
    session.at = time + 40;
    const actionsFor = (inputs) => Object.keys(bindings[0]).filter((name) => inputs.has(bindings[0][name]));
    const input = { held: actionsFor(held), pressed: actionsFor(pressed) };
    pressed.clear();
    try {
      await onlineLeave;
      if (session.version !== onlineVersion) return;
      session.request = api("/api/online", input);
      const data = await session.request;
      if (session.version !== onlineVersion) return;
      if (data.waiting) return;
      if (!session.match) {
        onlineDialog.close();
        startGame(false);
        mode.hidden = true;
        resetButton.hidden = true;
        gameScreen.dataset.online = "true";
      }
      session.match = data;
      players = data.players;
      players.forEach((player, index) => {
        player.delayedPresses = new Set();
        if (player.grabbed) {
          const attacker = players[1 - index];
          Object.assign(player.grabbed, { attacker, attack: attacker.attack });
          if (attacker.attack) attacker.attack.grabTarget = player;
        }
      });
      countdown = data.countdown;
      roundResult = data.result;
      wins = data.wins;
    } catch (error) {
      if (session.version !== onlineVersion) return;
      leaveOnline();
      gameScreen.hidden = true;
      titleScreen.hidden = false;
      onlineStatus.textContent = error.message;
      if (!onlineDialog.open) onlineDialog.showModal();
    } finally {
      session.pending = false;
    }
  }
  trainingButton.addEventListener("click", () => startGame(true));
  const openVersusSetup = () => {
    held.clear();
    pressed.clear();
    players.forEach((player) => player.delayedPresses.clear());
    gameScreen.hidden = true;
    titleScreen.hidden = false;
    mainMenu.hidden = true;
    versusSetup.hidden = false;
    difficultyMenu.hidden = true;
    document.querySelector("#start-pvp").focus();
  };
  versusButton.addEventListener("click", openVersusSetup);
  document.querySelector("#versus-back").addEventListener("click", () => {
    versusSetup.hidden = true;
    mainMenu.hidden = false;
    versusButton.focus();
  });
  document.querySelector("#start-pvp").addEventListener("click", () => {
    startGame(false);
  });
  cpuButton.addEventListener("click", () => {
    versusSetup.hidden = true;
    difficultyMenu.hidden = false;
    difficultyButtons[0].focus();
  });
  document.querySelector("#difficulty-back").addEventListener("click", () => {
    difficultyMenu.hidden = true;
    versusSetup.hidden = false;
    cpuButton.focus();
  });
  difficultyButtons.forEach((button) => {
    button.addEventListener("click", () => startGame(false, CPU_DIFFICULTIES[button.dataset.difficulty]));
  });
  document.querySelector("#open-options").addEventListener("click", () => titleOptions.showModal());
  titleScreen.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || titleOptions.open) return;
    const bounds = titleScreen.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    pointer.y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
  });
  titleScreen.addEventListener("pointerleave", () => {
    pointer.x = 0;
    pointer.y = 0;
  });
  document.querySelector("#home").addEventListener("click", () => {
    leaveOnline();
    gameScreen.hidden = true;
    titleScreen.hidden = false;
    held.clear();
    pressed.clear();
    trainingButton.focus();
  });
  mode.addEventListener("click", () => {
    if (training) openVersusSetup();
    else startGame(true);
  });
  practiceMenu.addEventListener("close", () => {
    accumulator = 0;
    previous = undefined;
    canvas.focus();
  });
  resetButton.addEventListener("click", () => {
    const keepCharge = !training && !wins.includes(ROUNDS_TO_WIN);
    if (!keepCharge) wins = [0, 0];
    reset(keepCharge);
  });
  window.addEventListener("keydown", (event) => {
    if (titleOptions.open && pendingBinding) {
      if (event.code === "Tab") return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === "Escape") {
        pendingBinding = null;
        bindingStatus.textContent = "Select a binding to change it.";
        return;
      }
      const { index, action } = pendingBinding;
      const code = inputCode(event);
      if (!bindable.test(code) || event.ctrlKey || event.altKey || event.metaKey) {
        bindingStatus.textContent = "Choose a letter, number, arrow, space, or punctuation key.";
      } else if (code !== bindings[index][action] && keys.has(code)) {
        bindingStatus.textContent = `${keyName(code)} is already assigned. Choose another key.`;
      } else {
        const layout = bindings.map((player) => ({ ...player }));
        layout[index][action] = code;
        pendingBinding = null;
        applyBindings(layout);
        saveBindings(`Player ${index + 1} · ${bindingActions[action]} set to ${keyName(code)}.`);
      }
      return;
    }
    if (gameScreen.hidden) return;
    if (event.code === "Escape" && training) {
      event.preventDefault();
      if (event.repeat) return;
      if (practiceMenu.open) {
        practiceMenu.close();
      } else {
        held.clear();
        pressed.clear();
        players.forEach((player) => player.delayedPresses.clear());
        practiceMenu.showModal();
      }
      return;
    }
    if (practiceMenu.open) return;
    const code = inputCode(event);
    if (!keys.has(code)) return;
    event.preventDefault();
    if (countdown > 0 || roundResult) return;
    if (!event.repeat) pressed.add(code);
    held.add(code);
  });

  function updateFrameData() {
    frameData.hidden = !training || !showFrameData.checked;
    if (frameData.hidden) return;

    const last = players[0].lastMove;
    const values = ["—", "—", "—", "—", "—", "—"];
    if (last) {
      const recovery = Math.max(0, last.move.total - last.contactAge);
      const signed = (frames) => frames >= 0 ? `+${frames}` : String(frames);
      values[0] = last.name.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^ex /, "EX ");
      values[1] = last.move.height[0].toUpperCase() + last.move.height.slice(1);
      values[2] = String(last.move.startup);
      values[3] = signed(hitStun(last.move, last.contactAge) - recovery);
      values[4] = signed(BLOCKSTUN - recovery);
      values[5] = String(last.damage);
    }
    frameValues.forEach((field, index) => {
      if (field.textContent !== values[index]) field.textContent = values[index];
    });
  }
  window.addEventListener("keyup", (event) => held.delete(inputCode(event)));
  window.addEventListener("blur", () => {
    held.clear();
    pressed.clear();
    players.forEach((player) => player.delayedPresses.clear());
  });

  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function label(value, x, y, size, color = "#eef0e8", align = "left") {
    ctx.fillStyle = color;
    ctx.font = `italic 800 ${size}px system-ui`;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }
  function bar(x, y, width, height, fraction, color, reverse) {
    box(x, y, width, height, "#384455");
    box(reverse ? x + width * (1 - fraction) : x, y, width * fraction, height, color);
  }
  function drawRevGauge(center, color, reverse, heat, overheated, charge) {
    const base = -34;
    const radius = 53;
    const start = Math.PI * 1.1;
    const end = Math.PI * 1.9;
    const fraction = heat / REV_MAX;
    const percent = heat === REV_MAX ? 100 : Math.min(99, Math.ceil(heat / (REV_MAX / 100)));
    const revColor = overheated ? "#ff925c" : color;
    ctx.save();
    ctx.translate(center, 485);
    ctx.scale(0.72, 0.72);
    for (const [width, paint] of [[17, "#111827"], [13, "#566681"], [9, "#222d44"]]) {
      ctx.strokeStyle = paint;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, base, radius, start, end);
      ctx.stroke();
    }
    if (fraction > 0) {
      const origin = reverse ? end : start;
      const sweep = (end - start) * fraction * (reverse ? -1 : 1);
      ctx.strokeStyle = revColor;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, base, radius, origin, origin + sweep, reverse);
      ctx.stroke();
    }
    for (let mark = 0; mark <= 4; mark++) {
      const angle = start + (end - start) * mark / 4;
      const point = (r) => [Math.cos(angle) * r, base + Math.sin(angle) * r];
      strokePath([point(49), point(57)], revColor, mark === 2 ? 2 : 1);
    }
    label(overheated ? "OVERHEAT" : "REV", 0, -63, 12, revColor, "center");
    label(`${percent}%`, 0, -37, 25, "#f5f7ff", "center");

    box(-78, -26, 156, 26, "#111827");
    box(-76, -24, 152, 22, color);
    const stocks = Math.floor(charge / CANCEL_STOCK);
    const nextStock = charge === CANCEL_CAPACITY ? 1 : (charge % CANCEL_STOCK) / CANCEL_STOCK;
    bar(-73, -21, 146, 16, nextStock, color, reverse);
    box(-25, -20, 50, 14, "#111827");
    label("CANCEL", 0, -9, 11, "#f5f7ff", "center");
    label(String(stocks), reverse ? -89 : 89, -3, 32, "#f5f7ff", reverse ? "right" : "left");
    ctx.restore();
  }
  function strokePath(points, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }
  function inkPath(points, color, width) {
    strokePath(points, "#141b2b", width + 5);
    strokePath(points, color, width);
  }
  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }
  function drawFighter(player) {
    const { x, y, color, facing, attack, stun, blockstun, crouching, cancelFlash, idlePhase, walkPhase, walkBlend, walkDirection } = player;
    const grab = player.grabbed;
    const grasping = attack && attack.grabTarget?.grabbed?.attack === attack;
    const throwing = attack?.releaseAge !== undefined ? clamp(1 - (attack.age - attack.releaseAge) / 9, 0, 1) : 0;
    const airborne = !grounded(player);
    const moving = attack || crouching || stun || airborne ? 0 : walkBlend;
    const breath = Math.sin(idlePhase);
    const stride = Math.sin(walkPhase);
    const anticipation = attack && attack.age < attack.move.startup ? attack.age / attack.move.startup : 0;
    const release = attack && attack.age >= attack.move.startup
      ? Math.max(0, 1 - (attack.age - attack.move.startup) / ((attack.move.active ?? 0) + 7)) : 0;
    const hip = [crouching ? -4 : 0, (crouching ? -24 : -43) + breath * (1 - moving) - Math.abs(stride) * 4 * moving + anticipation * 8];
    const lean = grab || (stun && !blockstun)
      ? -14 : grasping ? 13 : 4 + 6 * moving * walkDirection - anticipation * 15 + release * 16 + throwing * 14;
    const shoulder = [lean, hip[1] - 31 + breath * 1.5 * (1 - moving)];
    const head = [shoulder[0] + 3, shoulder[1] - 16];
    const fall = clamp(player.downFrames / KNOCKDOWN_FALL_FRAMES, 0, 1);
    const throwFlight = player.knockedDown && player.thrownFromX !== null;
    const pull = grab ? (1 - grab.frames / THROW_TECH_FRAMES) : 0;
    let drawX = x;
    if (grab) {
      const gripX = grab.attacker.x + grab.attacker.facing * 30;
      drawX += (gripX - x) * pull;
    } else if (throwFlight) {
      drawX += (player.thrownFromX - x) * (1 - fall);
    } else if (throwing) {
      drawX += (attack.releaseX - x) * throwing;
    }
    const away = player.downDirection * facing;
    const arch = player.knockedDown && player.uppercutFall ? Math.sin(Math.PI * fall) : 0;
    const chest = [(hip[0] + shoulder[0]) / 2 - away * 15 * arch, (hip[1] + shoulder[1]) / 2];
    shoulder[0] += away * 7 * arch;
    head[0] += away * 18 * arch;
    head[1] += 3 * arch;
    const sliding = !airborne && attack?.move.slideDistance;
    let slideProgress = 0;
    if (sliding) {
      const slideEnd = attack.move.stopOnContact && attack.spent
        ? attack.record.contactAge : attack.move.startup + attack.move.active;
      slideProgress = clamp(Math.min(attack.age / attack.move.startup, (slideEnd + 8 - attack.age) / 8), 0, 1);
    }
    const slideBlend = slideProgress * slideProgress * (3 - 2 * slideProgress);
    const diving = airborne && Boolean(attack?.move.descent);
    const diveBlend = diving ? clamp(attack.age / attack.move.startup, 0, 1) : 0;
    const poseBlend = sliding ? slideBlend : diveBlend;
    function blendPose(point, targetX, targetY) {
      point[0] += (targetX - point[0]) * poseBlend;
      point[1] += (targetY - point[1]) * poseBlend;
    }
    if (sliding) {
      blendPose(hip, -8, -12);
      blendPose(shoulder, -30, -24);
      blendPose(head, -42, -34);
    } else if (diving) {
      blendPose(hip, 7, -31);
      blendPose(shoulder, -11, -54);
      blendPose(head, -30, -76);
    }

    ctx.save();
    ctx.translate(drawX, y - 6 * (throwFlight ? 1 - fall : pull));
    ctx.scale(facing, 1);
    if (player.knockedDown) {
      const turn = fall * fall * (3 - 2 * fall);
      const down = turn * (airborne ? 1 : clamp(stun / 5, 0, 1));
      const hop = airborne ? 0 : Math.sin(Math.PI * fall) * (throwFlight ? 60 : 47);
      const fallDirection = player.forwardFall ? -away : away;
      ctx.translate(-fallDirection * 38 * down, -15 * down - hop);
      ctx.rotate(fallDirection * down * Math.PI / 2);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (cancelFlash) {
      ctx.strokeStyle = "#f9efb1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -46, 55 + (13 - cancelFlash) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    const kick = attack?.move.kick;
    const lightKickSide = color === "#72b9ff" ? 1 : -1;
    const lightKick = kick && attack.name.startsWith("light");
    const kickSide = lightKick ? lightKickSide : -lightKickSide;
    const risingPunch = !kick && (attack?.move.rise || attack?.move.launch);
    const punchSide = attack?.name === "lightPunch" || attack?.name === "lightDragonPunch" ? -1 : 1;
    if (sliding && active(attack) && !(attack.move.stopOnContact && attack.spent)) {
      ctx.globalAlpha = 0.45;
      strokePath([[-56, -3], [-21, -3]], attack.move.enhanced ? "#ffd36b" : color, 2);
      strokePath([[-46, -8], [-31, -8]], "#eef0e8", 1);
      ctx.globalAlpha = 1;
    } else if (!sliding && release > 0.45 && !attack.move.speed && !attack.move.grab) {
      const reach = attack.move.rank < 3 ? 56 : 76;
      const height = risingPunch ? -41 : attack.move.height === "low" ? 47 : kick ? 31 : 2;
      const origin = shoulder[1] + (kick ? 28 : 0);
      ctx.globalAlpha = release * 0.55;
      polygon([[15, origin + 14], [reach, shoulder[1] + height], [reach + 13, shoulder[1] + height - 12], [36, origin - 5]],
        attack.move.enhanced ? "#ffd36b" : color);
      ctx.globalAlpha = 1;
    }
    const shadow = color === "#72b9ff" ? "#4674aa" : "#ba6445";
    let rightArm;
    let foregroundLeg;
    for (const side of [-1, 1]) {
      const phase = walkPhase + (side === 1 ? Math.PI : 0);
      const swing = Math.sin(phase) * walkDirection * moving;
      const lift = Math.max(0, Math.cos(phase)) * 15 * moving;
      const rear = side !== lightKickSide;
      const foot = [(rear ? -17 : 15) * (1 - moving) + swing * 24,
        -4 - (rear ? 4 * (1 - moving) : 0) - lift - (airborne ? (rear ? 13 : 6) : 0)];
      const knee = [foot[0] * 0.55 + (crouching ? 14 : 5) + lift * 0.3, (hip[1] + foot[1]) / 2 - lift * 0.18];
      knee[0] -= away * (side === 1 ? 7 : 3) * arch;
      foot[0] -= away * (side === 1 ? 10 : 18) * arch;
      foot[1] -= (side === 1 ? 7 : 13) * arch;
      if (sliding) {
        const extended = side === kickSide;
        blendPose(knee, extended ? 19 : 4, extended ? -9 : -22);
        blendPose(foot, extended ? 48 : -25, extended ? -5 : -6);
      } else if (diving) {
        if (side === kickSide) {
          blendPose(knee, lightKick ? 22 : 28, -16);
          blendPose(foot, lightKick ? 36 : 48, -2);
        } else {
          blendPose(knee, 12, -49);
          blendPose(foot, 29, -39);
        }
      } else if (kick && side === kickSide) {
        const heavy = !lightKick;
        foot[0] += ((heavy ? 60 : 47) - foot[0]) * release - 11 * anticipation;
        const liftHeight = attack.move.descent ? -18 : attack.move.height === "low" ? 18 : heavy ? 48 : 29;
        foot[1] = Math.min(airborne ? 24 : -4, foot[1] - liftHeight * release - 18 * anticipation);
        knee[0] += 20 * release + 9 * anticipation;
        knee[1] -= (heavy ? 21 : 10) * release + 14 * anticipation;
      }
      const leg = [hip, knee, foot, [foot[0] + 5, foot[1]]];
      const legColor = side === 1 ? shadow : color;
      if (side === 1) inkPath(leg, legColor, 7);
      else foregroundLeg = { points: leg, color: legColor };

      const right = side === 1;
      const armRoot = [shoulder[0] + (right ? -10 : 10), shoulder[1] + 2];
      let elbow = [armRoot[0] + (right ? -5 : 7) - swing * 11, shoulder[1] + 16];
      let hand = [shoulder[0] + (right ? 7 : 26) - swing * 21,
        shoulder[1] + (right ? -2 : 6) + moving * 18 + breath * 1.5];
      elbow[0] -= away * 11 * arch;
      hand[0] -= away * 17 * arch;
      hand[1] += 9 * arch;
      if (sliding) {
        blendPose(elbow, right ? -42 : -17, right ? -11 : -18);
        blendPose(hand, right ? -48 : -6, right ? -5 : -25);
      } else if (diving) {
        blendPose(elbow, right ? -9 : -36, right ? -74 : -51);
        blendPose(hand, right ? 4 : -28, right ? -67 : -38);
      } else if (attack?.move.grab) {
        const reach = grasping ? 1 : Math.max(release, throwing);
        elbow[0] += 20 * reach;
        hand[0] += (right ? 30 : 19) * reach;
        hand[1] -= (right ? 10 : 4) * reach + 12 * throwing;
      } else if (grab) {
        elbow[0] -= 8 * pull;
        hand[0] += 6 * pull;
        hand[1] -= 15 * pull;
      } else if (attack?.move.speed) {
        elbow[0] += 14 * release - 8 * anticipation;
        hand[0] += 23 * release - 19 * anticipation;
      } else if (attack && !kick && side === punchSide) {
        elbow = [elbow[0] - 18 * anticipation + 26 * release, elbow[1] - 12 * release];
        hand = [hand[0] - 29 * anticipation + (punchSide === -1 ? 40 : 38) * release,
          hand[1] + 10 * anticipation - (risingPunch ? 38 : 4) * release];
      }
      const arm = [armRoot, elbow, hand];
      if (right) rightArm = arm;
      else inkPath(arm, shadow, 7);
    }
    inkPath(arch > 0.001 ? [hip, chest, shoulder, head] : [hip, shoulder, head], color, 9);
    inkPath(foregroundLeg.points, foregroundLeg.color, 7);
    inkPath(rightArm, color, 7);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#141b2b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(...head, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  function drawProjectile({ x, y, attack }, color) {
    const radius = attack.move.enhanced ? 18 : attack.move.speed > 5 ? 14 : 10;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = attack.move.enhanced ? "#ffd36b" : color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#172237";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = "#f5f7ff";
    ctx.fill();
  }
  function drawImpact({ x, y, direction, rank, frames, blocked }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction, 1);
    ctx.rotate(-0.18);
    ctx.globalAlpha = frames / 12;
    const size = 17 + (12 - frames) * 3 + (rank < 3 ? 0 : 9);
    const points = [[-1, 0], [-size, -size * 0.4], [-size * 0.18, -size * 0.18],
      [size * 0.6, -size], [size * 0.38, -size * 0.18], [size * 1.4, 0],
      [size * 0.28, size * 0.18], [size * 0.7, size * 0.85], [-size * 0.2, size * 0.24], [-size * 0.65, size * 0.55]];
    polygon(points, blocked ? "#55caff" : "#ff995e");
    ctx.scale(0.55, 0.55);
    polygon(points, "#fff7d5");
    ctx.restore();
  }
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, "#243754");
  sky.addColorStop(0.65, "#825e78");
  sky.addColorStop(1, "#ec9e7f");

  function drawDistanceRuler([one, two], centerX) {
    const distance = Math.abs(one.x - two.x);
    const left = WIDTH / 2 + (Math.min(one.x, two.x) - centerX) * CAMERA_ZOOM;
    const right = left + distance * CAMERA_ZOOM;
    const y = 177;
    const color = "#deeafd";
    strokePath([[left, y], [right, y]], color, 1);
    for (let offset = 50; offset < distance; offset += 50) {
      const x = left + offset * CAMERA_ZOOM;
      strokePath([[x, y], [x, y + (offset % 100 === 0 ? 7 : 4)]], color, 1);
    }
    for (const x of [left, right]) {
      strokePath([[x, y - 5], [x, y + 7]], color, 2);
    }
    const center = (left + right) / 2;
    box(center - 58, y - 28, 116, 22, "#111827");
    label(`${distance.toFixed(1)} units`, center, y - 12, 14, color, "center");
  }

  function draw() {
    const centerX = cameraCenter(players);
    ctx.save();
    ctx.translate(WIDTH / 2, CAMERA_FLOOR);
    ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
    ctx.translate(-centerX, -FLOOR);
    box(0, -500, STAGE_WIDTH, FLOOR + 500, sky);
    for (let x = 0; x < STAGE_WIDTH; x += 67) {
      const roof = 305 - (x % 9) * 9;
      box(x, roof, 55, FLOOR - roof, "#42435d");
      for (let y = roof + 12; y < 340; y += 18) box(x + 12, y, 19, 4, "#c78e80");
    }
    for (let x = -30; x < STAGE_WIDTH; x += 180) {
      polygon([[x, 190], [x + 18, 190], [x + 112, FLOOR], [x + 96, FLOOR]], "#282b43");
      box(x, 185, 98, 10, "#353951");
      box(x + 54, 195, 29, 4, "#f4be96");
    }
    box(0, 371, STAGE_WIDTH, 5, "#303048");
    box(0, FLOOR, STAGE_WIDTH, 170, "#262d45");
    box(0, FLOOR, STAGE_WIDTH, 4, "#e0a188");
    for (let x = -24; x < STAGE_WIDTH; x += 78) {
      polygon([[x, 431], [x + 38, 431], [x + 54, 440], [x + 14, 440]], "#795d6a");
    }
    box(0, 458, STAGE_WIDTH, 4, "#151d32");
    for (const player of players) {
      ctx.fillStyle = "#171c30";
      ctx.beginPath();
      ctx.ellipse(player.x, FLOOR + 4, 25, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    players.forEach(drawFighter);
    for (const player of players) {
      for (const shot of player.projectiles) drawProjectile(shot, player.color);
      if (player.impact) drawImpact(player.impact);
    }
    ctx.restore();
    if (training && showDistanceRuler.checked) drawDistanceRuler(players, centerX);
    players.forEach((player, index) => {
      const right = index === 1;
      const x = right ? 590 : 40;
      const name = online?.match?.names[index] ?? (right ? (training ? "DUMMY" : cpu ? "CPU" : "PLAYER 2") : "PLAYER 1");
      label(name, right ? 920 : 40, 42, 17, player.color, right ? "right" : "left");
      bar(x, 51, 330, 19, player.health / MAX_HEALTH, player.color, right);
      drawRevGauge(right ? WIDTH - 84 : 84, player.color, right, player.revHeat, player.overheated, player.cancelCharge);
      if (player.combo > 1) label(`${player.combo} HIT COMBO`, right ? 920 : 40, 141, 23, player.color, right ? "right" : "left");
    });
    label(online?.match ? `ONLINE · ${online.match.seconds}` : training ? "PRACTICE" : cpu ? `CPU · ${cpuDifficulty.label.toUpperCase()}` : "LOCAL VERSUS",
      WIDTH / 2, 51, 17, "#eef0e8", "center");
    if (!training) label(`${wins[0]}  –  ${wins[1]}`, WIDTH / 2, 77, 17, "#eef0e8", "center");
    if (players.some((player) => player.cancelSlow)) {
      label("SPC CANCEL", WIDTH / 2, 119, 18, "#ffd36b", "center");
    }
    if (players.some((player) => player.techFlash)) {
      label("THROW TECH", WIDTH / 2, 142, 18, "#9aefda", "center");
    }
    if (countdown > 0) {
      box(WIDTH / 2 - 48, 195, 96, 86, "#11151d");
      label(String(Math.ceil(countdown / 1000)), WIDTH / 2, 260, 64, "#eef0e8", "center");
    }
    if (roundResult) {
      box(245, 182, 470, 98, "#11151d");
      label(roundResult, WIDTH / 2, 226, 29, "#eef0e8", "center");
      const next = online?.match?.finished ? "Return to the main menu"
        : wins.includes(ROUNDS_TO_WIN) ? "Reset match to play again" : "Next round starting";
      label(next, WIDTH / 2, 254, 16, "#eef0e8", "center");
    }
  }
  function drawTitleFire(width, height) {
    const flameSize = Math.min(height * 0.67, width * 0.64);
    const base = height + 12;
    const warmth = (clamp(reduceMotion ? pointer.x : menuCamera.x / 24, -1, 1) + 1) / 2;
    const hue = 220 + warmth * 166;
    const accent = warmth * 2 - 1;
    const brightness = -menuCamera.y * 0.45;
    ctx.save();
    ctx.translate(-menuCamera.x * 0.4, -menuCamera.y * 0.35);
    for (const side of [0.15, 0.85]) {
      const center = width * side;
      const glow = ctx.createRadialGradient(center, height, 0, center, height, flameSize);
      glow.addColorStop(0, `hsl(${hue} 85% ${41 + brightness}%)`);
      glow.addColorStop(0.58, `hsl(${hue + 3} 85% 18%)`);
      glow.addColorStop(1, "#0000");
      ctx.fillStyle = glow;
      ctx.fillRect(center - flameSize, height - flameSize, 2 * flameSize, flameSize + 16);

      for (let layer = 0; layer < 3; layer++) {
        const layerHeight = flameSize * (1 - layer * 0.19);
        const heat = ctx.createLinearGradient(0, base, 0, base - layerHeight);
        heat.addColorStop(0, `hsl(${hue + layer * 12 * accent} 91% ${[36, 55, 76][layer] + brightness}%)`);
        heat.addColorStop(0.46, `hsl(${hue + layer * 5 * accent} 82% ${[26, 42, 59][layer] + brightness}%)`);
        heat.addColorStop(1, `hsl(${hue} 85% 25% / 0)`);
        ctx.fillStyle = heat;
        for (let plume = 0; plume < 6; plume++) {
          const phase = flameTime * (2 + layer * 0.43) + plume * 1.87 + side * 8 + layer;
          const x = center + (plume - 2.5) * flameSize * 0.13;
          const reach = layerHeight * (0.61 + 0.22 * Math.sin(phase) + 0.1 * Math.cos(phase * 1.8));
          const bend = flameSize * 0.11 * Math.sin(phase * 0.78);
          const spread = flameSize * (0.13 - layer * 0.029);
          ctx.beginPath();
          ctx.moveTo(x - spread, base);
          ctx.bezierCurveTo(x - spread * 0.3, base - reach * 0.4,
            x + bend - spread * 0.55, base - reach * 0.63, x + bend, base - reach);
          ctx.bezierCurveTo(x + bend + spread * 0.2, base - reach * 0.62,
            x + spread, base - reach * 0.33, x + spread, base);
          ctx.closePath();
          ctx.fill();
        }
      }
      for (let ember = 0; ember < 14; ember++) {
        const progress = (flameTime * (0.23 + (ember % 4) * 0.03) + ember * 0.173) % 1;
        const x = center + Math.sin(ember * 2.4 + progress * 2) * flameSize * 0.36;
        ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.64;
        box(x, base - flameSize * progress, 2 + ember % 3, 2 + ember % 3, `hsl(${hue + 22 * accent} 100% 78%)`);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawTitle(elapsed) {
    const width = titleCanvas.clientWidth;
    const height = titleCanvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (titleCanvas.width !== pixelWidth || titleCanvas.height !== pixelHeight) {
      titleCanvas.width = pixelWidth;
      titleCanvas.height = pixelHeight;
    }
    const targetX = reduceMotion ? 0 : clamp(pointer.x, -1, 1) * 24;
    const targetY = reduceMotion ? 0 : clamp(pointer.y, -1, 1) * 14;
    const easing = 1 - Math.exp(-elapsed / 130);
    menuCamera.x += (targetX - menuCamera.x) * easing;
    menuCamera.y += (targetY - menuCamera.y) * easing;

    ctx = titleContext;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    box(0, 0, width, height, "#000");
    if (!reduceMotion) flameTime += elapsed / 1000;
    drawTitleFire(width, height);
    const scale = Math.min(width / 290, height / 135, 5.25);
    // Keep the waist below the viewport even when the camera pans upward.
    const fighterGround = height + 14 + 44 * scale;
    ctx.save();
    ctx.translate(-menuCamera.x, -menuCamera.y);
    ctx.scale(scale, scale);
    titleFighters.forEach((player, index) => {
      player.x = width * (index === 0 ? 0.18 : 0.82) / scale;
      if (!reduceMotion) player.idlePhase += elapsed * 0.004;
      ctx.save();
      ctx.translate(0, fighterGround / scale - FLOOR);
      drawFighter(player);
      ctx.restore();
    });
    ctx.restore();
    ctx = arenaContext;
  }

  function drawMoveDemo(elapsed) {
    const { entry } = demo;
    const controls = bindings[0];
    const interval = 1000 / 60;
    demo.elapsed += elapsed;
    if (!demo.fighters.length || demo.ticks >= 155) {
      demo.ticks = 0;
      demo.fighters = [fighter(810, "#72b9ff", 1), fighter(810 + (entry.distance ?? 54), "#ffab67", -1)];
      if (entry.cancel) demo.fighters[0].cancelCharge = CANCEL_STOCK;
    }
    while (demo.elapsed >= interval) {
      const held = new Set();
      const pressed = new Set();
      if (entry.air && demo.ticks === 14) pressed.add(controls.jump);
      if (entry.motion && demo.ticks === 23) pressed.add(controls[entry.motion[0]]);
      if (demo.ticks === 24) {
        if (entry.crouch) held.add(controls.down);
        if (entry.backThrow) held.add(controls.left);
        if (entry.motion) pressed.add(controls[entry.motion[1]]);
        for (const action of entry.buttons) pressed.add(controls[action]);
      }
      if (entry.cancel && demo.ticks === 31) {
        pressed.add(controls.spc);
      }
      if (entry.cancel && demo.ticks === 36) pressed.add(controls.heavyPunch);
      if (entry.tech && demo.ticks === 30) {
        pressed.add(bindings[1].lightPunch);
        pressed.add(bindings[1].lightKick);
      }
      step(demo.fighters, held, pressed, !entry.tech);
      demo.ticks++;
      demo.elapsed -= interval;
    }

    ctx = demoContext;
    const floor = 245;
    const scale = 1.05;
    box(0, 0, demoCanvas.width, demoCanvas.height, "#141e30");
    box(0, floor, demoCanvas.width, demoCanvas.height - floor, "#27364c");
    box(0, floor, demoCanvas.width, 2, "#637392");
    ctx.save();
    ctx.translate(demoCanvas.width / 2, floor);
    ctx.scale(scale, scale);
    ctx.translate(-cameraCenter(demo.fighters), -FLOOR);
    demo.fighters.forEach(drawFighter);
    for (const player of demo.fighters) {
      for (const shot of player.projectiles) drawProjectile(shot, player.color);
      if (player.impact) drawImpact(player.impact);
    }
    ctx.restore();
    if (demo.fighters.some((player) => player.techFlash)) {
      label("THROW TECH", demoCanvas.width / 2, 33, 18, "#9aefda", "center");
    }
    ctx = arenaContext;
  }

  function frame(time) {
    const interval = 1000 / 60;
    const elapsed = time - (previous ?? time);
    if (online) pollOnline(time);
    if (gameScreen.hidden) {
      previous = time;
      if (!titleScreen.hidden) drawTitle(Math.min(100, elapsed));
      if (demoDialog.open && demo) drawMoveDemo(Math.min(100, elapsed));
      requestAnimationFrame(frame);
      return;
    }
    if (online?.match) {
      previous = time;
      draw();
      requestAnimationFrame(frame);
      return;
    }
    if (roundResult) {
      if (!wins.includes(ROUNDS_TO_WIN)) {
        roundBreak -= elapsed;
        if (roundBreak <= 0) reset(true);
      }
    } else if (countdown > 0) {
      countdown = Math.max(0, countdown - elapsed);
    } else if (!practiceMenu.open) {
      accumulator += Math.min(100, elapsed);
    }
    previous = time;
    while (!roundResult && !practiceMenu.open && accumulator >= interval) {
      if (players.every((player) => player.health > 0)) step(players, held, pressed, training, dummyBlocks.checked, cpu);
      pressed.clear();
      accumulator -= interval;
      if (!training && players.some((player) => player.health === 0)) {
        const winner = players.findIndex((player) => player.health > 0);
        if (winner < 0) {
          roundResult = "ROUND DRAW";
        } else {
          wins[winner]++;
          const matchWon = wins[winner] === ROUNDS_TO_WIN;
          const winnerName = winner === 1 && cpu ? "CPU" : `PLAYER ${winner + 1}`;
          roundResult = `${winnerName} WINS THE ${matchWon ? "MATCH" : "ROUND"}`;
          if (matchWon) resetButton.textContent = "Reset match";
        }
        roundBreak = ROUND_BREAK_MS;
        accumulator = 0;
      }
    }
    draw();
    updateFrameData();
    requestAnimationFrame(frame);
  }
  reset();
  accountDialog.showModal();
  checkAccounts();
  requestAnimationFrame(frame);
}

if (typeof document !== "undefined") boot();
if (typeof module !== "undefined") module.exports = { fighter, step, bindings, BINDABLE_KEY, findMove };
