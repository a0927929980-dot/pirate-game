/* The navigation table: world units are fathoms; positive y is north. */
(() => {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const turn = (old, goal, limit) => wrap(old + clamp(wrap(goal - old), -limit, limit));
  const has = (keys, a, b) => keys.has(a) || keys.has(b);
  const BOUNDS = { left: -1040, right: 1580, top: 1050, bottom: -850 };
  const BOARDING = 98, SAFE_WATER = 102, CANNON_REACH = 484;

  function hull(id, type, name, x, y, heading, maxHp) {
    return { id, type, name, x, y, heading, speed: 0, hp: maxHp, maxHp,
      mode: 'cruising', reload: 5, disabled: false, dead: false, cargo: 0,
      tell: 0, lock: null, cargoValue: 16, wake: 0, recoil: 0 };
  }

  function create() {
    const player = Object.assign(hull('keel', 'player', 'The Little Knell', 0, 0, 0.06, 100),
      { speed: 17, cargo: 0, coins: 12, score: 0, sail: 2, capacity: 6 });
    const gold = Object.assign(hull('tithe', 'merchant', 'Gilt Tern', 403, 159, 0.13, 68),
      { cargo: 6, cruise: 12, speed: 8 });
    const escort = hull('picket', 'raider', 'Red Warden', 662, 278, -2.5, 75);
    const landmarks = [
      { id: 'harbor', kind: 'port', name: 'Knellhaven', x: -512, y: 38 },
      { id: 'timber', kind: 'wreck', name: 'Ribcage Shoal', x: 172, y: -260, spent: false },
      { id: 'bell', kind: 'shrine', name: 'Hushbell Rock', x: 810, y: 440, spent: false }
    ];
    return { phase: 'title', time: 0, player, ships: [gold, escort], landmarks,
      wind: { angle: 0.32, strength: 0.8 }, region: 0, shots: [], effects: [], events: [],
      aim: { x: gold.x, y: gold.y }, crew: 'sail', reload: 0, reloadMax: 2.65,
      helmRoll: 0, objective: 'Disable the Gilt Tern. Bring 3 crates back to Knellhaven.',
      notice: 'Intercept the striped merchant. Aim ahead of its bow.', noticeUntil: 5,
      action: '', transferDelay: 0, trimDelay: 0, alert: 0, kills: 0, delivered: 0,
      hunting: false, holdLimit: 6, goalCargo: 3, bounds: { ...BOUNDS },
      damageTaken: 0, lastEdge: -20, finishReason: '', range: CANNON_REACH };
  }

  function logbook(f, text, lifetime = 3) {
    f.notice = text;
    f.noticeUntil = f.time + lifetime;
  }

  function puff(f, kind, x, y, duration) {
    f.effects.push({ kind, x, y, age: 0, duration, seed: (f.time * 17 + x * 5 + y * 7) % 101 });
  }

  function trim(f, delta) {
    if (f.phase !== 'sailing' || !delta) return;
    const now = clamp(f.player.sail + Math.sign(delta), 0, 3);
    if (now !== f.player.sail) {
      f.player.sail = now;
      f.events.push('sail');
      logbook(f, ['Canvas furled. Holding station.', 'Storm canvas set.', 'Working sail set.', 'Full canvas set.'][now], 1.5);
    }
  }

  function crew(f) {
    if (f.phase !== 'sailing') return;
    const watches = ['sail', 'guns', 'hands'];
    f.crew = watches[(watches.indexOf(f.crew) + 1) % watches.length];
    f.reloadMax = f.crew === 'guns' ? 1.85 : 2.65;
    f.reload = Math.min(f.reloadMax, f.reload);
    logbook(f, { sail: 'Crew on sheets: faster under sail.', guns: 'Crew on guns: faster reload.', hands: 'Crew on tackle: haul two crates at once.' }[f.crew]);
    f.events.push('crew');
  }

  function weather(f) {
    const p = f.player;
    f.wind.angle = 0.32 + Math.sin(f.time / 39) * 1.05 + Math.sin(f.time / 13 + p.y / 950) * 0.20;
    f.wind.strength = clamp(0.79 + 0.13 * Math.sin(f.time / 22 + p.x / 1250), 0.55, 1);
    f.region = p.y > 330 ? 2 : p.y < -150 ? 1 : 0;
  }

  function navigate(f, dt, keys) {
    const p = f.player;
    const rudder = (has(keys, 'a', 'arrowleft') ? 1 : 0) - (has(keys, 'd', 'arrowright') ? 1 : 0);
    const sheets = (has(keys, 'w', 'arrowup') ? 1 : 0) - (has(keys, 's', 'arrowdown') ? 1 : 0);
    if (sheets && f.trimDelay <= 0) { trim(f, sheets); f.trimDelay = 0.48; }
    if (!sheets) f.trimDelay = 0;
    p.heading = wrap(p.heading + rudder * dt * (1.26 - p.cargo * 0.042));
    f.helmRoll += (rudder - f.helmRoll) * Math.min(1, 5 * dt);
    const windDrive = 0.72 + 0.28 * Math.cos(f.wind.angle - p.heading);
    const thrust = [0, 15, 31, 46][p.sail] * (0.9 + f.wind.strength * 0.2) * windDrive;
    const burden = 1 / (1 + 0.066 * p.cargo);
    const speedGoal = thrust * burden * (f.crew === 'sail' ? 1.18 : 1);
    p.speed += (speedGoal - p.speed) * (1 - Math.exp(-(p.sail ? 1.45 : 2.8) * dt));
    move(p, dt);
    if ((p.x <= BOUNDS.left || p.x >= BOUNDS.right || p.y <= BOUNDS.bottom || p.y >= BOUNDS.top) && f.time - f.lastEdge > 7) {
      f.lastEdge = f.time;
      logbook(f, 'Chart edge: come about into marked waters.');
    }
  }

  function move(v, dt) {
    v.x = clamp(v.x + Math.cos(v.heading) * v.speed * dt, BOUNDS.left, BOUNDS.right);
    v.y = clamp(v.y + Math.sin(v.heading) * v.speed * dt, BOUNDS.bottom, BOUNDS.top);
    v.wake += dt * v.speed; v.recoil = Math.max(0, v.recoil - dt);
  }

  function target(f) {
    const p = f.player, aim = f.aim;
    const dx = aim.x - p.x, dy = aim.y - p.y;
    const scale = Math.min(1, CANNON_REACH / (Math.hypot(dx, dy) || 1));
    return { x: p.x + dx * scale, y: p.y + dy * scale };
  }

  function salvo(f, from, end, team) {
    const d = dist(from, end), duration = 0.32 + d / 430;
    from.recoil = 0.42;
    f.shots.push({ x0: from.x, y0: from.y, x1: end.x, y1: end.y, elapsed: 0, duration, team });
    puff(f, 'smoke', from.x, from.y, 0.75);
    f.events.push(team === 'player' ? 'fire' : 'enemyFire');
  }

  function fire(f) {
    if (f.phase !== 'sailing' || f.reload > 0) return false;
    salvo(f, f.player, target(f), 'player');
    f.reload = f.reloadMax;
    return true;
  }

  function broadsideAI(f, r, dt) {
    const p = f.player, d = dist(r, p), bearing = angle(r, p);
    r.reload = Math.max(0, r.reload - dt);
    if (r.tell > 0) {
      r.mode = 'aiming'; r.speed *= Math.exp(-dt * 1.9);
      r.heading = turn(r.heading, bearing + PI / 2, dt * 1.5);
      r.tell = Math.max(0, r.tell - dt);
      if (r.tell <= 0) {
        salvo(f, r, r.lock, 'enemy');
        r.lock = null; r.reload = f.hunting ? 5.9 : 7.4;
        r.mode = 'broadside';
      }
    } else {
      const stalking = d > 285;
      r.mode = stalking ? 'intercept' : 'flank';
      const flank = r.id === 'picket' ? 1 : -1;
      const course = stalking
        ? Math.atan2(p.y + Math.sin(p.heading) * p.speed * 1.8 - r.y, p.x + Math.cos(p.heading) * p.speed * 1.8 - r.x)
        : bearing + flank * (d < 155 ? 2.35 : 1.25);
      r.heading = turn(r.heading, course, 0.88 * dt);
      const chaseSpeed = stalking ? (f.hunting ? 30 : 24) : 18;
      r.speed += (chaseSpeed - r.speed) * (1 - Math.exp(-dt));
      if (!r.reload && d < 390) {
        r.tell = 1.6;
        // Commit to a lead once. A turn during the warning genuinely spoils the shot.
        const lead = 1.6 + 0.32 + d / 430 - 0.18;
        r.lock = {
          x: clamp(p.x + Math.cos(p.heading) * p.speed * lead, BOUNDS.left, BOUNDS.right),
          y: clamp(p.y + Math.sin(p.heading) * p.speed * lead, BOUNDS.bottom, BOUNDS.top)
        };
        f.events.push('warning');
      }
    }
    move(r, dt);
  }

  function merchantAI(f, ship, dt) {
    if (ship.disabled) { ship.speed *= Math.exp(-dt * 2.5); move(ship, dt); return; }
    const threat = dist(ship, f.player) < 440 || ship.hp < ship.maxHp;
    const corner = ship.x > BOUNDS.right - 190 || ship.y > BOUNDS.top - 150 || ship.y < BOUNDS.bottom + 150;
    const course = corner ? Math.atan2(-ship.y, 400 - ship.x) :
      threat ? angle(f.player, ship) + 0.21 * Math.sin(f.time / 8) : 0.15 + 0.32 * Math.sin(f.time / 17);
    ship.mode = threat ? 'fleeing' : 'cruising';
    ship.heading = turn(ship.heading, course, 0.52 * dt);
    ship.speed += ((threat ? 16 : ship.cruise) * (0.5 + 0.5 * ship.hp / ship.maxHp) - ship.speed) * Math.min(dt, 1);
    move(ship, dt);
  }

  function hit(f, vessel, damage) {
    vessel.hp = Math.max(0, vessel.hp - damage);
    puff(f, 'hit', vessel.x, vessel.y, 0.95);
    if (vessel.type === 'player') {
      f.damageTaken += damage;
      f.events.push('hurt');
      if (vessel.hp <= 0) {
        f.phase = 'lost'; f.finishReason = 'Hull breached before the cargo reached home.';
        f.events.push('lost');
      }
      return;
    }
    f.player.score += 20; f.events.push('hit');
    if (vessel.hp > 0) return;
    if (vessel.type === 'merchant') {
      vessel.disabled = true; vessel.mode = 'struck';
      f.player.score += 80;
      logbook(f, 'Merchant struck its colours! Close to 98 fathoms and press E.', 6);
    } else {
      vessel.dead = true; f.kills++; f.player.score += 120; f.player.coins += 8;
      puff(f, 'sink', vessel.x, vessel.y, 1.45);
      logbook(f, 'Escort sunk. Salvage paid: 8 gold.');
    }
  }

  function resolveShots(f, dt) {
    for (const s of f.shots) {
      s.elapsed += dt;
      if (s.elapsed < s.duration || f.phase !== 'sailing') continue;
      const at = { x: s.x1, y: s.y1 };
      const vessels = s.team === 'enemy' ? [f.player] : f.ships.filter(v => !v.dead && !v.disabled);
      let closest = s.team === 'enemy' ? 29 : 42, victim = null;
      for (const v of vessels) {
        const delta = dist(v, at);
        if (delta <= closest) { victim = v; closest = delta; }
      }
      if (victim) hit(f, victim, s.team === 'player' ? 27 : 14);
      else { puff(f, 'splash', at.x, at.y, 0.72); f.events.push('splash'); }
    }
    f.shots = f.shots.filter(s => s.elapsed < s.duration);
    f.ships = f.ships.filter(s => !s.dead);
  }

  function startBlockade(f) {
    if (f.hunting) return;
    f.hunting = true;
    const p = f.player;
    const cutter = hull('blockade', 'raider', 'The Tollknife', clamp(p.x - 380, -830, 900), p.y + 210, -0.8, 62);
    cutter.reload = 7;
    f.ships.push(cutter);
  }

  function landCargo(f) {
    const p = f.player;
    if (p.cargo < f.goalCargo || f.phase !== 'sailing') return false;
    f.delivered = p.cargo; f.phase = 'won';
    const bounty = p.cargo * 18;
    p.coins += bounty; p.score += p.cargo * 100 + Math.round(p.hp * 2);
    f.finishReason = f.delivered + ' crates landed. The harbour paid ' + bounty + ' gold.';
    f.objective = 'Cargo delivered'; f.notice = f.finishReason; f.events.push('won');
    return true;
  }

  function stationNear(f) {
    let best = null, radius = BOARDING;
    for (const s of f.ships) {
      const d = dist(f.player, s);
      if (s.type === 'merchant' && s.disabled && s.cargo && d <= radius) { best = s; radius = d; }
    }
    if (best) return best;
    return f.landmarks.find(l => !l.spent && dist(l, f.player) <= SAFE_WATER);
  }

  function interact(f) {
    if (f.phase !== 'sailing' || f.transferDelay > 0) return false;
    const p = f.player, at = stationNear(f);
    if (!at) return false;
    f.transferDelay = 0.72;
    if (at.type === 'merchant') {
      if (p.cargo >= p.capacity) { logbook(f, 'Hold full. Run west to Knellhaven.'); return false; }
      const taken = Math.min(at.cargo, p.capacity - p.cargo, f.crew === 'hands' ? 2 : 1);
      p.cargo += taken; at.cargo -= taken; p.coins += 3 * taken; p.score += 45 * taken;
      puff(f, 'gold', p.x, p.y, 0.8); f.events.push('cargo'); startBlockade(f);
      logbook(f, 'Haul aboard: ' + p.cargo + '/6 crates. ' + (p.cargo >= f.goalCargo ? 'Exit west to Knellhaven!' : 'Keep E held to load.'), 3);
    } else if (at.kind === 'port') {
      if (!landCargo(f)) logbook(f, 'The buyer needs 3 crates. Look east for the Gilt Tern.');
    } else {
      at.spent = true;
      if (at.kind === 'wreck') {
        p.hp = Math.min(p.maxHp, p.hp + 32); p.coins += 9; p.score += 50;
        logbook(f, 'Wreck salvaged: hull patched +32, loose gold +9.');
      } else {
        for (const s of f.ships) if (s.type === 'raider') { s.reload = 18; s.tell = 0; s.lock = null; }
        p.score += 60; logbook(f, 'Fog bell sounded. Enemy guns lose their range for 18 seconds.');
      }
      f.events.push('cargo');
    }
    return true;
  }

  function orders(f) {
    const p = f.player, merchant = f.ships.find(s => s.type === 'merchant');
    f.objective = p.cargo >= f.goalCargo ? 'Run west. Land your cargo at Knellhaven.' :
      merchant && merchant.disabled ? 'Board the Gilt Tern. Take at least 3 crates.' : 'Disable the Gilt Tern. Bring 3 crates back to Knellhaven.';
    const at = stationNear(f);
    f.action = !at ? '' : at.type === 'merchant' ? (p.cargo >= p.capacity ? 'Hold full' : 'HOLD E · Haul cargo') :
      at.kind === 'wreck' ? 'E · Salvage and repair' : at.kind === 'shrine' ? 'E · Sound the fog bell' :
        p.cargo >= f.goalCargo ? 'Land cargo' : 'Port · Needs 3 crates';
    f.alert = Math.max(0, ...f.ships.filter(s => s.type === 'raider').map(s => s.tell));
    if (f.time > f.noticeUntil) f.notice = '';
  }

  function step(f, dt, keys = new Set()) {
    if (f.phase !== 'sailing') return;
    dt = clamp(Number(dt) || 0, 0, 0.09); f.time += dt;
    f.reload = Math.max(0, f.reload - dt); f.transferDelay = Math.max(0, f.transferDelay - dt);
    f.trimDelay = Math.max(0, f.trimDelay - dt);
    weather(f); navigate(f, dt, keys);
    for (const s of f.ships) {
      if (s.type === 'merchant') merchantAI(f, s, dt); else broadsideAI(f, s, dt);
    }
    for (const fx of f.effects) fx.age += dt;
    f.effects = f.effects.filter(fx => fx.age < fx.duration);
    resolveShots(f, dt);
    if (f.phase !== 'sailing') return;
    if (keys.has('e')) interact(f);
    if (f.phase !== 'sailing') return;
    if (dist(f.player, f.landmarks[0]) <= SAFE_WATER && landCargo(f)) return;
    orders(f);
  }

  window.Voyage = { create, step, fire, interact, trim, crew, target };
})();
