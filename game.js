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
const CANCEL_COST = 50;
const GRAVITY = 0.62;
const moves = {
  lightPunch: { startup: 5, active: 4, total: 17, range: 80, damage: 14, stun: 19, rank: 1, height: "high" },
  lightKick: { startup: 7, active: 4, total: 21, range: 93, damage: 17, stun: 21, rank: 2, height: "low", kick: true },
  heavyPunch: { startup: 9, active: 5, total: 28, range: 95, damage: 25, stun: 24, rank: 3, height: "mid" },
  heavyKick: { startup: 12, active: 5, total: 34, range: 112, damage: 28, stun: 27, rank: 4, height: "mid", kick: true },
};
const bindings = [
  { left: "KeyA", right: "KeyD", jump: "KeyW", down: "KeyS", lightPunch: "KeyJ", heavyPunch: "KeyI", lightKick: "KeyK", heavyKick: "KeyL", spc: "KeyO" },
  { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", down: "ArrowDown", lightPunch: "Numpad7", heavyPunch: "Numpad8", lightKick: "Numpad4", heavyKick: "Numpad5", spc: "Numpad6" },
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const grounded = (fighter) => fighter.y === FLOOR;

function cameraCenter([one, two]) {
  const halfView = CAMERA_VIEW_WIDTH / 2;
  const stageInset = STAGE_EDGE - CAMERA_EDGE_PADDING;
  return clamp((one.x + two.x) / 2, stageInset + halfView, STAGE_WIDTH - stageInset - halfView);
}

function fighter(x, color, facing) {
  return { x, y: FLOOR, vy: 0, color, facing, health: MAX_HEALTH, meter: 50,
    stun: 0, blockstun: false, attack: null, crouching: false, combo: 0, buffer: null, cancelFlash: 0,
    idlePhase: 0, walkPhase: 0, walkBlend: 0, walkDirection: 1, impact: null };
}

function updateFighter(player, opponent, controls, held, pressed) {
  player.stun = Math.max(0, player.stun - 1);
  if (!player.stun) player.blockstun = false;
  player.crouching = grounded(player) && held.has(controls.down);
  player.cancelFlash = Math.max(0, player.cancelFlash - 1);
  if (player.impact && --player.impact.frames === 0) player.impact = null;

  if (player.attack) {
    player.attack.age++;
    if (player.attack.age >= player.attack.move.total) player.attack = null;
  }
  if (!player.attack && grounded(player) && !player.stun && opponent.x !== player.x) {
    player.facing = Math.sign(opponent.x - player.x);
  }
  const wantsCancel = pressed.has(controls.spc) && held.has(controls.down);
  for (const name of Object.keys(moves)) {
    if (pressed.has(controls[name])) player.buffer = { name, frames: 9 };
  }
  if (player.buffer && --player.buffer.frames <= 0) player.buffer = null;
  if (player.stun) return;

  if (wantsCancel && player.attack?.hit && player.meter >= CANCEL_COST) {
    player.meter -= CANCEL_COST;
    player.attack = null;
    player.cancelFlash = 13;
  }

  if (player.buffer) {
    const { name } = player.buffer;
    const move = moves[name];
    const chain = player.attack?.hit && move.rank > player.attack.move.rank;
    if (!player.attack || chain) {
      player.attack = { name, move, age: 0, hit: false, spent: false };
      player.buffer = null;
    }
  }
  if (player.attack || player.crouching) return;

  const direction = Number(held.has(controls.right)) - Number(held.has(controls.left));
  const walkSpeed = direction === -player.facing ? 2.88 : 3.84;
  player.x += direction * (grounded(player) ? walkSpeed : 3.5);
  if (grounded(player) && pressed.has(controls.jump)) player.vy = -12;
  return direction;
}

function active(attack) {
  return attack && attack.age >= attack.move.startup && attack.age < attack.move.startup + attack.move.active;
}

function contact(from, to, controls, held) {
  const attack = from.attack;
  if (!active(attack) || attack.spent) return null;
  const distance = (to.x - from.x) * from.facing;
  if (distance < -12 || distance > attack.move.range || Math.abs(to.y - from.y) > 57) return null;
  attack.spent = true;
  const back = to.x >= from.x ? controls.right : controls.left;
  const forward = back === controls.right ? controls.left : controls.right;
  const blocked = grounded(to) && !to.attack && (!to.stun || to.blockstun)
    && held.has(back) && !held.has(forward) && to.crouching === (attack.move.height === "low");
  return { from, to, attack, blocked };
}

function resolveHit({ from, to, attack, blocked }) {
  const { move, name } = attack;
  to.impact = { frames: 12, x: to.x - from.facing * 15,
    y: to.y - (move.height === "low" ? 28 : to.crouching ? 44 : 58), direction: from.facing, name, blocked };
  if (blocked) {
    from.combo = 0;
    to.stun = 10;
    to.blockstun = true;
    to.x += from.facing * 20;
    return;
  }

  attack.hit = true;
  from.combo++;
  from.meter = Math.min(100, from.meter + 9);
  to.meter = Math.min(100, to.meter + 5);
  to.health = Math.max(0, to.health - Math.ceil(move.damage * Math.max(0.35, 1 - (from.combo - 1) * 0.12)));
  to.attack = null;
  to.blockstun = false;
  to.stun = move.stun;
  to.x += from.facing * 6;
  if (!grounded(to)) {
    to.vy = Math.min(to.vy, -3);
  }
}

function step(players, held, pressed, training) {
  const [one, two] = players;
  const startingX = players.map((player) => player.x);
  const playerTwoHeld = training ? new Set() : held;
  const movement = [
    updateFighter(one, two, bindings[0], held, pressed),
    updateFighter(two, one, bindings[1], playerTwoHeld, training ? playerTwoHeld : pressed),
  ];
  if (!two.stun) one.combo = 0;
  if (!one.stun) two.combo = 0;

  for (const player of players) {
    player.y = Math.min(FLOOR, player.y + player.vy);
    player.vy = grounded(player) ? 0 : player.vy + GRAVITY;
    player.x = clamp(player.x, STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE);
  }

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
  const hits = [contact(one, two, bindings[1], playerTwoHeld), contact(two, one, bindings[0], held)];
  for (const hit of hits) {
    if (hit) resolveHit(hit);
  }
  for (const player of players) player.x = clamp(player.x, STAGE_EDGE, STAGE_WIDTH - STAGE_EDGE);
  if (training && two.health === 0) two.health = MAX_HEALTH;
}

function boot() {
  const canvas = document.querySelector("#arena");
  const ctx = canvas.getContext("2d");
  const mode = document.querySelector("#mode");
  const held = new Set();
  const pressed = new Set();
  const keys = new Set(bindings.flatMap(Object.values));
  let training = true;
  let players;
  let accumulator = 0;
  let previous;

  function reset() {
    players = [fighter(STAGE_WIDTH / 2 - 23, "#72b9ff", 1), fighter(STAGE_WIDTH / 2 + 23, "#ffab67", -1)];
    held.clear();
    pressed.clear();
    accumulator = 0;
  }
  mode.addEventListener("click", () => {
    training = !training;
    mode.textContent = training ? "Switch to local versus" : "Switch to practice";
    reset();
  });
  document.querySelector("#reset").addEventListener("click", reset);
  window.addEventListener("keydown", (event) => {
    if (!keys.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener("keyup", (event) => held.delete(event.code));
  window.addEventListener("blur", () => {
    held.clear();
    pressed.clear();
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
  function drawRevGauge(center, color, reverse, percent, value) {
    const base = -34;
    const radius = 53;
    const start = Math.PI * 1.1;
    const end = Math.PI * 1.9;
    const fraction = percent / 100;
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
      ctx.strokeStyle = color;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, base, radius, origin, origin + sweep, reverse);
      ctx.stroke();
    }
    for (let mark = 0; mark <= 4; mark++) {
      const angle = start + (end - start) * mark / 4;
      const point = (r) => [Math.cos(angle) * r, base + Math.sin(angle) * r];
      strokePath([point(49), point(57)], color, mark === 2 ? 2 : 1);
    }
    label("REV", 0, -63, 12, color, "center");
    label(`${percent}%`, 0, -37, 25, "#f5f7ff", "center");

    box(-78, -26, 156, 26, "#111827");
    box(-76, -24, 152, 22, color);
    bar(-73, -21, 146, 16, value / 100, color, reverse);
    label(String(value), reverse ? -89 : 89, -3, 32, "#f5f7ff", reverse ? "right" : "left");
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
  function easePose(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function drawFighter(player) {
    const { x, y, color, facing, attack, stun, blockstun, crouching, cancelFlash, idlePhase, walkPhase, walkBlend, walkDirection } = player;
    const airborne = !grounded(player);
    const moving = attack || crouching || stun || airborne ? 0 : walkBlend;
    const breath = Math.sin(idlePhase);
    const stride = Math.sin(walkPhase);
    const anticipation = attack && attack.age < attack.move.startup ? attack.age / attack.move.startup : 0;
    const release = attack && attack.age >= attack.move.startup
      ? Math.max(0, 1 - (attack.age - attack.move.startup) / (attack.move.active + 7)) : 0;
    const kick = attack?.move.kick;
    let weightShift = 0;
    let extension = 0;
    if (kick) {
      const { age, move } = attack;
      const liftEnd = move.startup * 0.55;
      const retract = move.startup + move.active - 1;
      const land = move.total - 1;
      weightShift = easePose(age / liftEnd) * (1 - easePose((age - retract) / (land - retract)));
      extension = easePose((age - liftEnd) / (move.startup - liftEnd))
        * (1 - easePose((age - retract) / ((land - retract) * 0.65)));
    }
    const hip = [(crouching ? -4 : 0) - (airborne ? 4 : 12) * weightShift,
      (crouching ? -24 : -43) + breath * (1 - moving) - Math.abs(stride) * 4 * moving
      + (kick ? 3 * weightShift : anticipation * 8)];
    const lean = stun && !blockstun ? -14 : 4 + 6 * moving * walkDirection
      + (kick ? -16 * weightShift - 4 * extension : -anticipation * 15 + release * 16);
    const shoulder = [lean, hip[1] - 31 + breath * 1.5 * (1 - moving)];
    const head = [shoulder[0] + 3, shoulder[1] - 16];

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (cancelFlash) {
      ctx.strokeStyle = "#f9efb1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -46, 55 + (13 - cancelFlash) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    const punchSide = attack?.name === "lightPunch" ? -1 : 1;
    if (release > 0.45) {
      const reach = attack.move.rank < 3 ? 56 : 76;
      const height = attack.move.height === "low" ? 47 : kick ? 31 : 2;
      const origin = shoulder[1] + (kick ? 28 : 0);
      ctx.globalAlpha = release * 0.55;
      polygon([[15, origin + 14], [reach, shoulder[1] + height], [reach + 13, shoulder[1] + height - 12], [36, origin - 5]], color);
      ctx.globalAlpha = 1;
    }
    const shadow = color === "#72b9ff" ? "#4674aa" : "#ba6445";
    let rightArm;
    let rightLeg;
    for (const side of [-1, 1]) {
      const phase = walkPhase + (side === 1 ? Math.PI : 0);
      const swing = Math.sin(phase) * walkDirection * moving;
      const lift = Math.max(0, Math.cos(phase)) * 15 * moving;
      const foot = [side * 12 * (1 - moving) + swing * 24, -4 - lift - (airborne ? (side === 1 ? 13 : 6) : 0)];
      const knee = [foot[0] * 0.55 + (crouching ? 14 : 5) + lift * 0.3, (hip[1] + foot[1]) / 2 - lift * 0.18];
      if (kick && side === 1) {
        const heavy = attack.name === "heavyKick";
        const chamber = weightShift * (1 - extension);
        foot[0] += (heavy ? 48 : 35) * extension - 14 * chamber;
        foot[1] -= (heavy ? 48 : 29) * extension + 19 * chamber;
        knee[0] += (heavy ? 23 : 15) * extension + 12 * chamber;
        knee[1] -= (heavy ? 25 : 15) * extension + 20 * chamber;
      } else if (kick && !airborne) {
        knee[0] -= 5 * weightShift;
      }
      const limb = side === -1 ? shadow : color;
      const leg = [hip, knee, foot, [foot[0] + 7, foot[1]]];
      if (side === 1) rightLeg = leg;
      else inkPath(leg, limb, 7);

      const rightArmOffset = side === 1 ? 6 : 0;
      let elbow = [shoulder[0] + side * 8 + rightArmOffset - swing * 11, shoulder[1] + 16];
      let hand = [shoulder[0] + 12 + side * 7 + rightArmOffset - swing * 21, shoulder[1] + 6 + moving * 18 + breath * 1.5];
      if (kick) {
        elbow[0] -= (side === 1 ? 7 : 11) * weightShift;
        hand[0] -= (side === 1 ? 8 : 16) * weightShift;
        hand[1] -= 4 * weightShift;
      }
      if (attack && !kick && side === punchSide) {
        elbow = [elbow[0] - 18 * anticipation + 26 * release, elbow[1] - 12 * release];
        hand = [hand[0] - 29 * anticipation + (punchSide === -1 ? 40 : 38) * release,
          hand[1] + 10 * anticipation - 4 * release];
      }
      const arm = [shoulder, elbow, hand];
      if (side === 1) rightArm = arm;
      else inkPath(arm, limb, 7);
    }
    inkPath([hip, shoulder, head], color, 9);
    inkPath(rightLeg, color, 7);
    inkPath(rightArm, color, 7);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#141b2b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(...head, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    polygon([[head[0] - 9, head[1] + 2], [head[0] + 9, head[1] + 5], [head[0] + 2, head[1] + 10], [head[0] - 6, head[1] + 8]], shadow);
    strokePath([[head[0] + 2, head[1] - 4], [head[0] + 8, head[1] - 2]], "#141b2b", 2.5);
    ctx.restore();
  }
  function drawImpact({ x, y, direction, name, frames, blocked }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction, 1);
    ctx.rotate(-0.18);
    ctx.globalAlpha = frames / 12;
    const size = 17 + (12 - frames) * 3 + (moves[name].rank < 3 ? 0 : 9);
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
      if (player.impact) drawImpact(player.impact);
    }
    ctx.restore();
    drawDistanceRuler(players, centerX);
    players.forEach((player, index) => {
      const right = index === 1;
      const x = right ? 590 : 40;
      label(right ? (training ? "DUMMY" : "PLAYER 2") : "PLAYER 1", right ? 920 : 40, 42, 17, player.color, right ? "right" : "left");
      bar(x, 51, 330, 19, player.health / MAX_HEALTH, player.color, right);
      drawRevGauge(right ? WIDTH - 84 : 84, player.color, right, 0, 0);
      if (player.combo > 1) label(`${player.combo} HIT COMBO`, right ? 920 : 40, 141, 23, player.color, right ? "right" : "left");
    });
    label(training ? "PRACTICE" : "LOCAL VERSUS", WIDTH / 2, 51, 17, "#eef0e8", "center");
    const defeated = players.filter((player) => player.health === 0);
    if (defeated.length) {
      box(245, 182, 470, 98, "#11151d");
      const result = defeated.length === 2 ? "DRAW" : defeated[0] === players[0] ? "PLAYER 2 WINS" : "PLAYER 1 WINS";
      label(result, WIDTH / 2, 226, 32, "#eef0e8", "center");
      label("Reset round to play again", WIDTH / 2, 254, 16, "#eef0e8", "center");
    }
  }
  function frame(time) {
    const interval = 1000 / 60;
    const elapsed = Math.min(100, time - (previous ?? time));
    accumulator += elapsed;
    previous = time;
    while (accumulator >= interval) {
      if (players.every((player) => player.health > 0)) step(players, held, pressed, training);
      pressed.clear();
      accumulator -= interval;
    }
    draw();
    requestAnimationFrame(frame);
  }
  reset();
  requestAnimationFrame(frame);
}

if (typeof document !== "undefined") boot();
