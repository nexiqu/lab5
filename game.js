/* DEMON PROTOCOL — Parte 3: sistema de combate de práctica.
   Incluye disparo hitscan, objetivos estáticos, munición, recarga,
   salud del jugador y zonas ambientales peligrosas.
   El oponente con decisiones adaptativas se implementará en la Parte 4. */

"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const menuScreen = $("menu-screen");
  const gameScreen = $("game-screen");
  const startButton = $("start-button");
  const canvas = $("game-canvas");
  const xReadout = $("player-x");
  const yReadout = $("player-y");
  const angleReadout = $("player-angle");
  const healthValue = $("health-value");
  const healthMeter = $("health-meter");
  const ammoValue = $("ammo-value");
  const reserveValue = $("reserve-value");
  const targetsValue = $("targets-value");
  const reloadState = $("reload-state");
  const combatToast = $("combat-toast");
  const gameOver = $("game-over");
  const gameOverTitle = $("game-over-title");
  const gameOverCaption = $("game-over-caption");
  const aiMode = $("ai-mode");
  const aiAction = $("ai-action");
  const aiDistance = $("ai-distance");
  const aiHealthValue = $("ai-health");
  const aiHealthMeter = $("ai-health-meter");
  const aiReason = $("ai-reason");
  const aiLog = $("ai-log");

  if (![menuScreen, gameScreen, startButton, canvas].every(Boolean)) {
    console.error("DEMON PROTOCOL: faltan elementos necesarios de la interfaz.");
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    console.error("DEMON PROTOCOL: no se pudo inicializar Canvas 2D.");
    return;
  }

  const WORLD_MAP = [
    "1111111111111111",
    "1000000000000001",
    "1011100111011101",
    "1000100000010001",
    "1000101111010001",
    "1000001000010001",
    "1110101001011101",
    "1000100001000001",
    "1000101111011101",
    "1000001000000001",
    "1011101011100101",
    "1000001000100001",
    "1011100010101101",
    "1000000000000001",
    "1000000000000001",
    "1111111111111111"
  ];

  const FOV = Math.PI / 3;
  const PLAYER_RADIUS = 0.19;
  const MOVE_SPEED = 2.65;
  const TURN_SPEED = 1.9;
  const MAGAZINE_SIZE = 8;
  const RELOAD_DURATION = 1050;
  const FIRE_INTERVAL = 260;
  const MAX_HEALTH = 100;

  const INITIAL_TARGETS = [
    { x: 13.5, y: 1.5, health: 3, maxHealth: 3, active: true },
    { x: 5.5, y: 5.5, health: 3, maxHealth: 3, active: true },
    { x: 12.5, y: 13.5, health: 3, maxHealth: 3, active: true }
  ];

  const HAZARDS = [
    { x: 4.5, y: 5.5, radius: 0.43 },
    { x: 12.5, y: 5.5, radius: 0.43 }
  ];

  const player = { x: 1.5, y: 1.5, angle: 0, health: MAX_HEALTH };
  const combat = {
    ammo: MAGAZINE_SIZE,
    reserve: 32,
    reloading: false,
    reloadTimer: null,
    lastShot: 0,
    muzzleFlash: 0,
    hazardDamageClock: 0,
    defeated: false,
    victory: false,
    destroyedTargets: 0,
    messageTimer: 0
  };

  let targets = cloneTargets();

  const enemy = {
    x: 10.5, y: 1.5, health: 60, maxHealth: 60, active: true,
    mode: "patrol", angle: Math.PI, visionRange: 8.5, attackRange: 3.15,
    attackCooldown: 0, defenseCooldown: 0, defenseTimer: 0,
    defenseGoal: null, pathTimer: 0, pathStep: null, patrolIndex: 0,
    decision: "PATRULLANDO",
    reason: "El enemigo vigila el pasillo y espera detectar al jugador."
  };
  const aiHistory = ["El enemigo está esperando al jugador."];
  let renderedHistory = "";
  const PATROL_POINTS = [
    { x: 10.5, y: 1.5 }, { x: 13.5, y: 1.5 },
    { x: 13.5, y: 3.5 }, { x: 10.5, y: 3.5 }
  ];

  const pressedKeys = new Set();
  let animationFrame = null;
  let previousFrameTime = 0;
  let zBuffer = [];
  let rayCount = 0;

  const gameState = { screen: "menu", running: false };

  function cloneTargets() {
    return INITIAL_TARGETS.map((target) => ({ ...target }));
  }

  function getCell(x, y) {
    const mapX = Math.floor(x);
    const mapY = Math.floor(y);
    if (mapY < 0 || mapY >= WORLD_MAP.length || mapX < 0 || mapX >= WORLD_MAP[0].length) return "1";
    return WORLD_MAP[mapY][mapX];
  }

  function isSolid(x, y) {
    return getCell(x, y) === "1";
  }

  function canOccupy(x, y) {
    const r = PLAYER_RADIUS;
    return !isSolid(x - r, y - r) && !isSolid(x + r, y - r) &&
      !isSolid(x - r, y + r) && !isSolid(x + r, y + r);
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(bounds.width * pixelRatio));
    canvas.height = Math.max(1, Math.floor(bounds.height * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    renderScene();
  }

  function castRay(rayDirX, rayDirY) {
    let mapX = Math.floor(player.x);
    let mapY = Math.floor(player.y);
    const deltaDistX = rayDirX === 0 ? Infinity : Math.abs(1 / rayDirX);
    const deltaDistY = rayDirY === 0 ? Infinity : Math.abs(1 / rayDirY);
    let stepX;
    let stepY;
    let sideDistX;
    let sideDistY;

    if (rayDirX < 0) {
      stepX = -1;
      sideDistX = (player.x - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1 - player.x) * deltaDistX;
    }
    if (rayDirY < 0) {
      stepY = -1;
      sideDistY = (player.y - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1 - player.y) * deltaDistY;
    }

    let hit = false;
    let side = 0;
    let steps = 0;
    while (!hit && steps < 64) {
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }
      if (getCell(mapX + 0.5, mapY + 0.5) !== "0") hit = true;
      steps += 1;
    }

    let distance = side === 0
      ? (mapX - player.x + (1 - stepX) / 2) / (rayDirX || 0.000001)
      : (mapY - player.y + (1 - stepY) / 2) / (rayDirY || 0.000001);
    distance = Math.max(0.001, distance);
    let wallX = side === 0 ? player.y + distance * rayDirY : player.x + distance * rayDirX;
    wallX -= Math.floor(wallX);
    return { distance, side, wallX, mapX, mapY };
  }

  function drawBackdrop(width, height) {
    const horizon = height * 0.5;
    const ceiling = context.createLinearGradient(0, 0, 0, horizon);
    ceiling.addColorStop(0, "#111720");
    ceiling.addColorStop(1, "#30272a");
    context.fillStyle = ceiling;
    context.fillRect(0, 0, width, horizon);

    const floor = context.createLinearGradient(0, horizon, 0, height);
    floor.addColorStop(0, "#29242a");
    floor.addColorStop(1, "#080b10");
    context.fillStyle = floor;
    context.fillRect(0, horizon, width, height - horizon);

    context.strokeStyle = "rgba(214, 91, 72, 0.11)";
    context.lineWidth = 1;
    context.beginPath();
    for (let i = -8; i <= 8; i += 1) {
      context.moveTo(width / 2, horizon);
      context.lineTo(width / 2 + i * width * 0.105, height);
    }
    for (let i = 1; i <= 12; i += 1) {
      const t = i / 12;
      const y = horizon + (height - horizon) * t * t;
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();
  }

  function wallColor(distance, side, wallX, mapX, mapY) {
    const base = (mapX + mapY) % 3 === 0 ? [116, 57, 50] : [91, 91, 101];
    const brightness = Math.max(0.22, 1 - distance / 13) * (side === 1 ? 0.72 : 1);
    const textureShade = Math.floor(wallX * 8) % 2 === 0 ? 1 : 0.88;
    return base.map((value) => Math.max(0, Math.min(255, Math.floor(value * brightness * textureShade))));
  }

  function createTargetSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 80;
    const g = sprite.getContext("2d");
    g.imageSmoothingEnabled = false;

    g.fillStyle = "rgba(0,0,0,.42)";
    g.beginPath();
    g.ellipse(32, 74, 21, 4, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#5b292c";
    g.fillRect(13, 31, 38, 29);
    g.fillStyle = "#a4433b";
    g.fillRect(17, 27, 30, 31);
    g.fillStyle = "#d05a47";
    g.fillRect(21, 23, 22, 10);
    g.fillStyle = "#753035";
    g.fillRect(9, 35, 8, 22);
    g.fillRect(47, 35, 8, 22);
    g.fillStyle = "#292b34";
    g.fillRect(20, 53, 8, 16);
    g.fillRect(36, 53, 8, 16);
    g.fillStyle = "#d4a18a";
    g.fillRect(23, 7, 18, 20);
    g.fillStyle = "#8f3838";
    g.fillRect(19, 12, 26, 10);
    g.fillStyle = "#d7c1a5";
    g.fillRect(22, 2, 6, 13);
    g.fillRect(36, 2, 6, 13);
    g.fillStyle = "#ffb34f";
    g.fillRect(23, 15, 5, 3);
    g.fillRect(36, 15, 5, 3);
    g.fillStyle = "#2b171b";
    g.fillRect(29, 22, 7, 3);
    g.fillStyle = "rgba(255,117,87,.5)";
    g.fillRect(28, 35, 8, 10);
    g.fillStyle = "#e5b49a";
    g.fillRect(10, 39, 5, 9);
    g.fillRect(49, 39, 5, 9);
    return sprite;
  }

  const targetSprite = createTargetSprite();

  function createDemonSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 80; sprite.height = 96;
    const g = sprite.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.fillStyle = "rgba(0,0,0,.48)";
    g.beginPath(); g.ellipse(40,89,27,5,0,0,Math.PI*2); g.fill();
    g.fillStyle = "#4a2029"; g.fillRect(16,18,10,23); g.fillRect(54,18,10,23);
    g.fillStyle = "#b64a3e";
    g.beginPath(); g.moveTo(18,27); g.lineTo(7,2); g.lineTo(31,18); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(62,27); g.lineTo(73,2); g.lineTo(49,18); g.closePath(); g.fill();
    g.fillStyle = "#6f2831"; g.fillRect(19,23,42,28);
    g.fillStyle = "#a63d39"; g.fillRect(24,19,32,27);
    g.fillStyle = "#d15a43"; g.fillRect(29,24,22,12);
    g.fillStyle = "#ffbd54"; g.fillRect(27,29,8,4); g.fillRect(45,29,8,4);
    g.fillStyle = "#30171e"; g.fillRect(35,37,10,4);
    g.fillStyle = "#70252d"; g.fillRect(13,48,54,27);
    g.fillStyle = "#a33b35"; g.fillRect(20,46,40,29);
    g.fillStyle = "#d05a43"; g.fillRect(30,51,20,14);
    g.fillStyle = "#3e2028"; g.fillRect(5,49,13,27); g.fillRect(62,49,13,27);
    g.fillStyle = "#9d3835"; g.fillRect(9,70,14,8); g.fillRect(57,70,14,8);
    g.fillStyle = "#26212a"; g.fillRect(24,72,12,16); g.fillRect(44,72,12,16);
    g.fillStyle = "#d5b08d"; g.fillRect(23,84,15,5); g.fillRect(42,84,15,5);
    g.fillStyle = "rgba(255,92,61,.25)"; g.fillRect(34,49,12,21);
    return sprite;
  }
  const demonSprite = createDemonSprite();

  function projectObject(x, y) {
    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    const planeX = -dirY * Math.tan(FOV / 2);
    const planeY = dirX * Math.tan(FOV / 2);
    const relativeX = x - player.x;
    const relativeY = y - player.y;
    const determinant = planeX * dirY - dirX * planeY;
    const inverseDeterminant = 1 / determinant;
    const transformX = inverseDeterminant * (dirY * relativeX - dirX * relativeY);
    const transformY = inverseDeterminant * (-planeY * relativeX + planeX * relativeY);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const focalLength = width / (2 * Math.tan(FOV / 2));
    return {
      depth: transformY,
      screenX: width / 2 * (1 + transformX / transformY),
      focalLength,
      screenHeight: Math.abs(focalLength / transformY),
      screenY: height / 2
    };
  }

  function hasLineOfSight(x, y) {
    const dx = x - player.x;
    const dy = y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.01) return true;
    const ray = castRay(dx / distance, dy / distance);
    return distance < ray.distance - 0.12;
  }

  function renderTargets(width, height) {
    const visibleTargets = targets
      .filter((target) => target.active)
      .map((target) => ({ target, projection: projectObject(target.x, target.y) }))
      .filter((item) => item.projection.depth > 0.15)
      .sort((a, b) => b.projection.depth - a.projection.depth);

    for (const item of visibleTargets) {
      const { target, projection } = item;
      const spriteHeight = Math.min(height * 1.7, projection.screenHeight * 0.72);
      const spriteWidth = spriteHeight * (targetSprite.width / targetSprite.height) * 1.15;
      const left = projection.screenX - spriteWidth / 2;
      const top = height / 2 - spriteHeight / 2;
      const right = left + spriteWidth;

      const startColumn = Math.max(0, Math.floor(left / width * rayCount));
      const endColumn = Math.min(rayCount - 1, Math.floor(right / width * rayCount));

      for (let column = startColumn; column <= endColumn; column += 1) {
        if (projection.depth >= zBuffer[column]) continue;
        const screenLeft = column / rayCount * width;
        const screenRight = (column + 1) / rayCount * width;
        const sliceLeft = Math.max(screenLeft, left);
        const sliceRight = Math.min(screenRight, right);
        if (sliceRight <= sliceLeft) continue;

        const sourceLeft = (sliceLeft - left) / spriteWidth * targetSprite.width;
        const sourceWidth = (sliceRight - sliceLeft) / spriteWidth * targetSprite.width;
        context.drawImage(
          targetSprite,
          sourceLeft, 0, Math.max(1, sourceWidth), targetSprite.height,
          sliceLeft, top, sliceRight - sliceLeft + 1, spriteHeight
        );
      }

      // Barra de resistencia visible por encima del objetivo.
      if (projection.screenX > 0 && projection.screenX < width && hasLineOfSight(target.x, target.y)) {
        const barWidth = Math.min(54, spriteWidth * 0.8);
        const barX = projection.screenX - barWidth / 2;
        const barY = top - 8;
        context.fillStyle = "rgba(5,7,10,.8)";
        context.fillRect(barX, barY, barWidth, 4);
        context.fillStyle = "#ef594a";
        context.fillRect(barX, barY, barWidth * (target.health / target.maxHealth), 4);
      }
    }
  }

  function renderEnemy(width, height) {
    if (!enemy.active) return;
    const projection = projectObject(enemy.x, enemy.y);
    if (projection.depth <= 0.15) return;
    const spriteHeight = Math.min(height * 1.55, projection.screenHeight * 1.12);
    const spriteWidth = spriteHeight * (demonSprite.width / demonSprite.height);
    const left = projection.screenX - spriteWidth / 2;
    const top = height / 2 - spriteHeight / 2;
    const right = left + spriteWidth;
    const startColumn = Math.max(0, Math.floor(left / width * rayCount));
    const endColumn = Math.min(rayCount - 1, Math.floor(right / width * rayCount));

    for (let column = startColumn; column <= endColumn; column += 1) {
      if (projection.depth >= zBuffer[column]) continue;
      const screenLeft = column / rayCount * width;
      const screenRight = (column + 1) / rayCount * width;
      const sliceLeft = Math.max(screenLeft, left);
      const sliceRight = Math.min(screenRight, right);
      if (sliceRight <= sliceLeft) continue;
      const sourceLeft = (sliceLeft - left) / spriteWidth * demonSprite.width;
      const sourceWidth = (sliceRight - sliceLeft) / spriteWidth * demonSprite.width;
      context.drawImage(demonSprite, sourceLeft, 0, Math.max(1, sourceWidth), demonSprite.height,
        sliceLeft, top, sliceRight - sliceLeft + 1, spriteHeight);
    }

    if (projection.screenX > 0 && projection.screenX < width && hasLineOfSight(enemy.x, enemy.y)) {
      const barWidth = Math.min(76, spriteWidth * 0.9);
      const barX = projection.screenX - barWidth / 2;
      const barY = top - 11;
      context.fillStyle = "rgba(5,7,10,.88)";
      context.fillRect(barX, barY, barWidth, 5);
      context.fillStyle = "#f04b3e";
      context.fillRect(barX, barY, barWidth * (enemy.health / enemy.maxHealth), 5);
      context.fillStyle = "#f3d7d0";
      context.font = "8px Consolas, monospace";
      context.textAlign = "center";
      context.fillText("DEMON", projection.screenX, barY - 4);
    }
  }

  function renderHazards(width, height) {
    const focalLength = width / (2 * Math.tan(FOV / 2));
    for (const hazard of HAZARDS) {
      const dx = hazard.x - player.x;
      const dy = hazard.y - player.y;
      const distance = Math.hypot(dx, dy);
      const relativeAngle = Math.atan2(dy, dx) - player.angle;
      const normalizedAngle = Math.atan2(Math.sin(relativeAngle), Math.cos(relativeAngle));
      if (Math.abs(normalizedAngle) > FOV * 0.72 || distance < 0.25 || !hasLineOfSight(hazard.x, hazard.y)) continue;

      const projected = projectObject(hazard.x, hazard.y);
      const screenY = height / 2 + focalLength * 0.34 / projected.depth;
      const size = Math.max(5, Math.min(76, focalLength * 0.55 / projected.depth));
      const glow = context.createRadialGradient(projected.screenX, screenY, 1, projected.screenX, screenY, size);
      glow.addColorStop(0, "rgba(255,66,47,.55)");
      glow.addColorStop(1, "rgba(255,66,47,0)");
      context.fillStyle = glow;
      context.fillRect(projected.screenX - size, screenY - size * 0.4, size * 2, size * 0.8);
      context.fillStyle = "rgba(255,100,75,.5)";
      context.fillRect(projected.screenX - size * 0.34, screenY - 1, size * 0.68, 2);
    }
  }

  function drawWeapon(width, height) {
    const baseY = height + 5;
    const centerX = width / 2;
    const recoil = combat.muzzleFlash > 0 ? 9 : 0;

    context.save();
    context.translate(centerX, baseY + recoil);

    // Silueta geométrica del arma; se sustituirá o ampliará con arte propio más adelante.
    context.fillStyle = "#10141b";
    context.beginPath();
    context.moveTo(-72, 12);
    context.lineTo(-55, -48);
    context.lineTo(-28, -66);
    context.lineTo(28, -66);
    context.lineTo(55, -48);
    context.lineTo(72, 12);
    context.closePath();
    context.fill();

    context.fillStyle = "#343b47";
    context.fillRect(-28, -76, 56, 43);
    context.fillStyle = "#596271";
    context.fillRect(-20, -82, 40, 12);
    context.fillStyle = "#1a2029";
    context.fillRect(-13, -101, 26, 29);
    context.fillStyle = "#7d8794";
    context.fillRect(-9, -99, 18, 18);
    context.fillStyle = "#232a34";
    context.fillRect(-39, -39, 78, 26);
    context.fillStyle = "#a3aab4";
    context.fillRect(-34, -39, 68, 3);

    if (combat.muzzleFlash > 0) {
      const flashSize = 22 + Math.random() * 12;
      context.fillStyle = "rgba(255,174,74,.9)";
      context.beginPath();
      context.moveTo(0, -112);
      context.lineTo(-flashSize * 0.55, -91);
      context.lineTo(0, -96);
      context.lineTo(flashSize * 0.55, -91);
      context.closePath();
      context.fill();
      context.fillStyle = "rgba(255,236,174,.92)";
      context.fillRect(-4, -108, 8, 15);
    }

    context.restore();
  }

  function renderScene() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    const horizon = height * 0.5;
    drawBackdrop(width, height);

    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const planeScale = Math.tan(FOV / 2);
    const planeX = -directionY * planeScale;
    const planeY = directionX * planeScale;
    rayCount = Math.max(140, Math.min(680, Math.ceil(width / 1.45)));
    zBuffer = new Array(rayCount);
    const stripeWidth = width / rayCount;
    context.imageSmoothingEnabled = false;

    for (let ray = 0; ray < rayCount; ray += 1) {
      const cameraX = 2 * ray / rayCount - 1;
      const rayDirX = directionX + planeX * cameraX;
      const rayDirY = directionY + planeY * cameraX;
      const hit = castRay(rayDirX, rayDirY);
      zBuffer[ray] = hit.distance;

      const wallHeight = Math.min(height * 4, height / hit.distance);
      const drawStart = Math.max(0, (height - wallHeight) / 2);
      const drawEnd = Math.min(height, (height + wallHeight) / 2);
      const color = wallColor(hit.distance, hit.side, hit.wallX, hit.mapX, hit.mapY);
      const stripeX = ray * stripeWidth;

      context.fillStyle = "rgb(" + color[0] + "," + color[1] + "," + color[2] + ")";
      context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));

      if (Math.floor(hit.wallX * 8) % 2 === 0) {
        context.fillStyle = "rgba(12,13,18,.18)";
        context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));
      }
      if (wallHeight > 34) {
        context.fillStyle = "rgba(8,9,13,.22)";
        context.fillRect(stripeX, drawStart + wallHeight * 0.48, stripeWidth + 1, Math.max(1, wallHeight * 0.012));
      }
    }

    renderHazards(width, height);
    renderTargets(width, height);
    renderEnemy(width, height);
    drawWeapon(width, height);
    if (combat.defeated) drawDefeatOverlay(width, height);
    if (combat.muzzleFlash > 0) {
      context.fillStyle = "rgba(255,190,105," + Math.min(0.12, combat.muzzleFlash * 0.7) + ")";
      context.fillRect(0, 0, width, height);
    }
  }

  function drawDefeatOverlay(width, height) {
    context.fillStyle = "rgba(4,6,9,.38)";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#ff796c";
    context.font = "900 18px Consolas, monospace";
    context.textAlign = "center";
    context.fillText("SIMULATION FAILED", width / 2, height / 2 - 10);
    context.fillStyle = "#f0e9e6";
    context.font = "11px Consolas, monospace";
    context.fillText("PRESS ENTER TO RESTART", width / 2, height / 2 + 15);
  }

  function setMessage(message, duration = 1.5) {
    if (combatToast) combatToast.textContent = message;
    combat.messageTimer = duration;
  }

  function recordEnemyDecision(action, reason) {
    if (enemy.decision === action && enemy.reason === reason) return;
    enemy.decision = action;
    enemy.reason = reason;
    aiHistory.unshift(action + " — " + reason);
    if (aiHistory.length > 4) aiHistory.length = 4;
    updateAIPanel();
  }

  function updateAIPanel() {
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (aiMode) {
      aiMode.classList.toggle("is-destroyed", !enemy.active);
      aiMode.innerHTML = enemy.active ? "<i></i> ACTIVO" : "<i></i> DERROTADO";
    }
    if (aiAction) aiAction.textContent = enemy.active ? enemy.decision : "DERROTADO";
    if (aiDistance) aiDistance.textContent = distance.toFixed(1) + " M";
    if (aiHealthValue) aiHealthValue.textContent = Math.ceil(enemy.health) + " / " + enemy.maxHealth;
    if (aiHealthMeter) aiHealthMeter.style.width = Math.max(0, enemy.health / enemy.maxHealth * 100) + "%";
    if (aiReason) aiReason.textContent = enemy.active ? enemy.reason : "El oponente ya no puede continuar la simulación.";
    const historyKey = aiHistory.join("|");
    if (aiLog && historyKey !== renderedHistory) {
      aiLog.replaceChildren();
      aiHistory.forEach((entry) => {
        const item = document.createElement("li");
        item.textContent = entry;
        aiLog.appendChild(item);
      });
      renderedHistory = historyKey;
    }
  }

  function findPathStep(fromX, fromY, toX, toY) {
    const startX = Math.floor(fromX), startY = Math.floor(fromY);
    const goalX = Math.floor(toX), goalY = Math.floor(toY);
    const key = (x, y) => x + "," + y;
    const startKey = key(startX, startY), goalKey = key(goalX, goalY);
    if (startKey === goalKey) return { x: toX, y: toY };
    const queue = [{ x: startX, y: startY }];
    const parent = new Map([[startKey, null]]);
    const directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let cursor = 0;
    while (cursor < queue.length) {
      const current = queue[cursor++];
      const currentKey = key(current.x, current.y);
      if (currentKey === goalKey) break;
      for (const [dx,dy] of directions) {
        const nx = current.x + dx, ny = current.y + dy;
        const nextKey = key(nx,ny);
        if (parent.has(nextKey) || getCell(nx + .5,ny + .5) !== "0") continue;
        parent.set(nextKey,currentKey);
        queue.push({x:nx,y:ny});
      }
    }
    if (!parent.has(goalKey)) return null;
    let stepKey = goalKey, previous = parent.get(stepKey);
    while (previous && previous !== startKey) {
      stepKey = previous;
      previous = parent.get(stepKey);
    }
    const [sx,sy] = stepKey.split(",").map(Number);
    return {x:sx+.5,y:sy+.5};
  }

  function findRetreatGoal() {
    const startX = Math.floor(enemy.x), startY = Math.floor(enemy.y);
    const key = (x,y) => x + "," + y;
    const startKey = key(startX,startY);
    const queue = [{x:startX,y:startY,depth:0}];
    const visited = new Set([startKey]);
    const directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let cursor = 0, best = {x:startX,y:startY}, bestScore = -Infinity;
    while (cursor < queue.length) {
      const current = queue[cursor++];
      const away = Math.hypot(current.x+.5-player.x,current.y+.5-player.y);
      const score = away - current.depth * .035;
      if (current.depth > 0 && score > bestScore) {
        bestScore = score; best = {x:current.x,y:current.y};
      }
      for (const [dx,dy] of directions) {
        const nx=current.x+dx, ny=current.y+dy, nextKey=key(nx,ny);
        if (visited.has(nextKey) || getCell(nx+.5,ny+.5) !== "0") continue;
        visited.add(nextKey);
        queue.push({x:nx,y:ny,depth:current.depth+1});
      }
    }
    return {x:best.x+.5,y:best.y+.5};
  }

  function moveEnemyToward(goal, deltaTime, speed) {
    if (!goal) return;
    const dx=goal.x-enemy.x, dy=goal.y-enemy.y;
    const distance=Math.hypot(dx,dy);
    if (distance < .045) return;
    const step=Math.min(speed*deltaTime,distance);
    const mx=dx/distance*step, my=dy/distance*step;
    if (canOccupy(enemy.x+mx,enemy.y)) enemy.x+=mx;
    if (canOccupy(enemy.x,enemy.y+my)) enemy.y+=my;
    enemy.angle=Math.atan2(player.y-enemy.y,player.x-enemy.x);
  }

  function updateEnemy(deltaTime) {
    if (!enemy.active || combat.defeated) return;
    enemy.attackCooldown=Math.max(0,enemy.attackCooldown-deltaTime);
    enemy.defenseCooldown=Math.max(0,enemy.defenseCooldown-deltaTime);
    enemy.pathTimer-=deltaTime;
    const dx=player.x-enemy.x, dy=player.y-enemy.y;
    const distance=Math.hypot(dx,dy);
    const seesPlayer=distance<=enemy.visionRange && hasLineOfSight(enemy.x,enemy.y);

    if (enemy.defenseTimer > 0) {
      enemy.mode="retreat";
      enemy.defenseTimer=Math.max(0,enemy.defenseTimer-deltaTime);
      if (enemy.pathTimer<=0 || !enemy.pathStep) {
        enemy.pathStep=enemy.defenseGoal ? findPathStep(enemy.x,enemy.y,enemy.defenseGoal.x,enemy.defenseGoal.y) : null;
        enemy.pathTimer=.38;
      }
      moveEnemyToward(enemy.pathStep || enemy.defenseGoal,deltaTime,1.8);
      if (enemy.defenseTimer===0) { enemy.defenseGoal=null; enemy.pathStep=null; enemy.pathTimer=0; }
      return;
    }

    if (enemy.health<=24 && seesPlayer && enemy.defenseCooldown<=0) {
      enemy.mode="retreat";
      enemy.defenseTimer=2.35; enemy.defenseCooldown=8;
      enemy.defenseGoal=findRetreatGoal(); enemy.pathStep=null; enemy.pathTimer=0;
      recordEnemyDecision("RETIRARSE","Mi salud está por debajo del 40%; busco distancia para protegerme.");
      setMessage("EL OPONENTE ESTÁ RETROCEDIENDO",1.3);
      return;
    }

    if (seesPlayer && (distance<=enemy.attackRange || (combat.reloading && distance<=enemy.attackRange+1))) {
      enemy.mode="attack";
      const reason=combat.reloading
        ? "El jugador está recargando y se encuentra dentro de mi alcance."
        : "El jugador está dentro del rango de ataque y tengo línea de visión.";
      recordEnemyDecision("ATACAR",reason);
      if (enemy.attackCooldown<=0) {
        enemy.attackCooldown=1.3;
        player.health=Math.max(0,player.health-8);
        setMessage("EL DEMONIO ATACA: -8 HP",1.15);
        updateHud();
        if (player.health<=0) { finishRun(); return; }
      }
      enemy.pathStep=null;
      return;
    }

    if (seesPlayer) {
      enemy.mode="chase";
      recordEnemyDecision("PERSEGUIR","Detecté al jugador a "+distance.toFixed(1)+" m; intento acercarme por una ruta libre.");
      if (enemy.pathTimer<=0 || !enemy.pathStep) {
        enemy.pathStep=findPathStep(enemy.x,enemy.y,player.x,player.y);
        enemy.pathTimer=.35;
      }
      moveEnemyToward(enemy.pathStep || player,deltaTime,1.55);
      return;
    }

    enemy.mode="patrol";
    recordEnemyDecision("PATRULLAR","No tengo línea de visión del jugador; vuelvo a recorrer mi zona.");
    const patrolGoal=PATROL_POINTS[enemy.patrolIndex];
    if (Math.hypot(patrolGoal.x-enemy.x,patrolGoal.y-enemy.y)<.25) {
      enemy.patrolIndex=(enemy.patrolIndex+1)%PATROL_POINTS.length;
      enemy.pathStep=null; enemy.pathTimer=0;
    }
    if (enemy.pathTimer<=0 || !enemy.pathStep) {
      enemy.pathStep=findPathStep(enemy.x,enemy.y,patrolGoal.x,patrolGoal.y);
      enemy.pathTimer=.6;
    }
    moveEnemyToward(enemy.pathStep || patrolGoal,deltaTime,.9);
  }

  function updateHud() {
    if (xReadout) xReadout.textContent = player.x.toFixed(1);
    if (yReadout) yReadout.textContent = player.y.toFixed(1);
    if (angleReadout) {
      const degrees = ((player.angle * 180 / Math.PI) % 360 + 360) % 360;
      angleReadout.textContent = Math.round(degrees) + "°";
    }
    if (healthValue) healthValue.textContent = Math.ceil(player.health);
    if (healthMeter) healthMeter.style.width = Math.max(0, player.health) + "%";
    if (ammoValue) ammoValue.textContent = combat.ammo;
    if (reserveValue) reserveValue.textContent = combat.reserve;
    if (targetsValue) targetsValue.textContent = combat.destroyedTargets;
    if (reloadState) reloadState.textContent = combat.reloading ? "RECARGANDO..." : "LISTO";

    if (healthMeter) {
      healthMeter.style.background = player.health <= 30
        ? "linear-gradient(90deg,#8f2225,#ff554e)"
        : "linear-gradient(90deg,#c83c32,#ff776a)";
    }
    updateAIPanel();
  }

  function updatePlayer(deltaTime) {
    const forward = (pressedKeys.has("w") || pressedKeys.has("arrowup") ? 1 : 0) -
      (pressedKeys.has("s") || pressedKeys.has("arrowdown") ? 1 : 0);
    const strafe = (pressedKeys.has("d") ? 1 : 0) - (pressedKeys.has("a") ? 1 : 0);
    const turn = (pressedKeys.has("arrowright") ? 1 : 0) - (pressedKeys.has("arrowleft") ? 1 : 0);

    player.angle += turn * TURN_SPEED * deltaTime;
    player.angle = (player.angle + Math.PI * 2) % (Math.PI * 2);

    let moveX = Math.cos(player.angle) * forward - Math.sin(player.angle) * strafe;
    let moveY = Math.sin(player.angle) * forward + Math.cos(player.angle) * strafe;
    const magnitude = Math.hypot(moveX, moveY);
    if (magnitude > 1) { moveX /= magnitude; moveY /= magnitude; }

    const speed = MOVE_SPEED * (pressedKeys.has("shift") ? 1.45 : 1);
    const stepX = moveX * speed * deltaTime;
    const stepY = moveY * speed * deltaTime;

    if (canOccupy(player.x + stepX, player.y) &&
        (!enemy.active || Math.hypot(player.x + stepX - enemy.x, player.y - enemy.y) > 0.52)) player.x += stepX;
    if (canOccupy(player.x, player.y + stepY) &&
        (!enemy.active || Math.hypot(player.x - enemy.x, player.y + stepY - enemy.y) > 0.52)) player.y += stepY;

    updateHazardDamage(deltaTime);
    updateHud();
  }

  function updateHazardDamage(deltaTime) {
    const standingOnHazard = HAZARDS.some((hazard) =>
      Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.radius
    );

    if (standingOnHazard && !combat.defeated) {
      combat.hazardDamageClock += deltaTime;
      if (combat.hazardDamageClock >= 0.45) {
        player.health = Math.max(0, player.health - 9);
        combat.hazardDamageClock = 0;
        setMessage("ZONA PELIGROSA: -9 HP", 1.1);
        if (player.health <= 0) finishRun();
      }
    } else {
      combat.hazardDamageClock = 0;
    }
  }

  function findTargetAtCrosshair() {
    const centerDistance = castRay(Math.cos(player.angle), Math.sin(player.angle)).distance;
    let nearest = null, nearestDistance = Infinity;
    const candidates = targets.filter((target) => target.active).map((entity) => ({type:"target",entity}));
    if (enemy.active) candidates.push({type:"enemy",entity:enemy});
    for (const candidate of candidates) {
      const target = candidate.entity;
      const dx=target.x-player.x, dy=target.y-player.y, distance=Math.hypot(dx,dy);
      const targetAngle=Math.atan2(dy,dx);
      const angleDifference=Math.atan2(Math.sin(targetAngle-player.angle),Math.cos(targetAngle-player.angle));
      const aimTolerance=Math.atan2(candidate.type==="enemy"?.43:.34,distance);
      if (Math.abs(angleDifference)<=aimTolerance && distance<centerDistance+.05 &&
          distance<nearestDistance && hasLineOfSight(target.x,target.y)) {
        nearest=candidate; nearestDistance=distance;
      }
    }
    return nearest;
  }

  function shoot() {
    if (!gameState.running || combat.defeated || combat.reloading) return;

    const now = performance.now();
    if (now - combat.lastShot < FIRE_INTERVAL) return;
    combat.lastShot = now;

    if (combat.ammo <= 0) {
      setMessage("SIN MUNICIÓN: PRESIONA R PARA RECARGAR");
      return;
    }

    combat.ammo -= 1;
    combat.muzzleFlash = 0.12;
    const target = findTargetAtCrosshair();

    if (target && target.type==="enemy") {
      enemy.health=Math.max(0,enemy.health-10);
      if (enemy.health===0) {
        enemy.active=false;
        enemy.mode="destroyed";
        recordEnemyDecision("DERROTADO","La salud del oponente llegó a cero.");
        setMessage("OPONENTE ELIMINADO");
        finishVictory();
      } else {
        setMessage("IMPACTO EN EL OPONENTE · "+enemy.health+" HP");
        if (enemy.health<=24) recordEnemyDecision("HERIDO","Mi salud es baja; puedo intentar retirarme si detecto al jugador.");
      }
    } else if (target && target.type==="target") {
      target.entity.health=Math.max(0,target.entity.health-1);
      if (target.entity.health===0) {
        target.entity.active=false; combat.destroyedTargets+=1; setMessage("OBJETIVO DE PRÁCTICA DESTRUIDO");
      } else setMessage("IMPACTO CONFIRMADO · OBJETIVO "+target.entity.health+" HP");
    } else setMessage("DISPARO SIN IMPACTO");
    updateHud();
  }

  function reloadWeapon() {
    if (!gameState.running || combat.defeated || combat.reloading) return;
    if (combat.ammo === MAGAZINE_SIZE) {
      setMessage("CARGADOR COMPLETO");
      return;
    }
    if (combat.reserve <= 0) {
      setMessage("NO QUEDA MUNICIÓN DE RESERVA");
      return;
    }

    combat.reloading = true;
    setMessage("RECARGANDO...", RELOAD_DURATION / 1000);
    updateHud();

    combat.reloadTimer = window.setTimeout(() => {
      const needed = MAGAZINE_SIZE - combat.ammo;
      const loaded = Math.min(needed, combat.reserve);
      combat.ammo += loaded;
      combat.reserve -= loaded;
      combat.reloading = false;
      combat.reloadTimer = null;
      setMessage("RECARGA COMPLETA");
      updateHud();
    }, RELOAD_DURATION);
  }

  function finishRun() {
    combat.defeated=true; combat.victory=false; player.health=0; pressedKeys.clear();
    if (gameOverTitle) gameOverTitle.textContent="JUGADOR FUERA DE COMBATE";
    if (gameOverCaption) gameOverCaption.textContent="Presiona Enter para intentar de nuevo.";
    if (gameOver) gameOver.hidden=false;
    setMessage("JUGADOR FUERA DE COMBATE"); updateHud();
  }

  function finishVictory() {
    combat.defeated=true; combat.victory=true; pressedKeys.clear();
    if (gameOverTitle) gameOverTitle.textContent="ARENA COMPLETADA";
    if (gameOverCaption) gameOverCaption.textContent="El oponente fue derrotado. Presiona Enter para jugar otra vez.";
    if (gameOver) gameOver.hidden=false;
    setMessage("VICTORIA: OPONENTE DERROTADO"); updateHud();
  }

  function resetRun() {
    player.x = 1.5;
    player.y = 1.5;
    player.angle = 0;
    player.health = MAX_HEALTH;
    combat.ammo = MAGAZINE_SIZE;
    combat.reserve = 32;
    combat.reloading = false;
    combat.muzzleFlash = 0;
    combat.hazardDamageClock = 0;
    combat.defeated = false;
    combat.victory = false;
    combat.destroyedTargets = 0;
    enemy.x=10.5; enemy.y=1.5; enemy.health=enemy.maxHealth; enemy.active=true;
    enemy.mode="patrol"; enemy.angle=Math.PI; enemy.attackCooldown=0; enemy.defenseCooldown=0;
    enemy.defenseTimer=0; enemy.defenseGoal=null; enemy.pathTimer=0; enemy.pathStep=null;
    enemy.patrolIndex=0; enemy.decision="PATRULLANDO";
    enemy.reason="El enemigo vigila el pasillo y espera detectar al jugador.";
    aiHistory.splice(0,aiHistory.length,"La simulación se reinició; el enemigo vuelve a patrullar.");
    renderedHistory="";
    if (combat.reloadTimer !== null) {
      window.clearTimeout(combat.reloadTimer);
      combat.reloadTimer = null;
    }
    targets = cloneTargets();
    if (gameOver) gameOver.hidden = true;
    if (gameOverTitle) gameOverTitle.textContent="JUGADOR FUERA DE COMBATE";
    if (gameOverCaption) gameOverCaption.textContent="Presiona Enter para reiniciar la práctica.";
    setMessage("SIMULACIÓN REINICIADA");
    updateHud();
  }

  function returnToMenu() {
    gameState.running = false;
    gameState.screen = "menu";
    pressedKeys.clear();
    if (animationFrame !== null) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    gameScreen.hidden = true;
    menuScreen.hidden = false;
  }

  function startGame() {
    if (gameState.running) return;
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    gameState.screen = "playing";
    gameState.running = true;
    pressedKeys.clear();
    resizeCanvas();
    updateHud();
    previousFrameTime = performance.now();
    animationFrame = window.requestAnimationFrame(gameLoop);
  }

  function gameLoop(timestamp) {
    if (!gameState.running) return;
    const deltaTime = Math.min((timestamp - previousFrameTime) / 1000 || 0, 0.05);
    previousFrameTime = timestamp;

    if (!combat.defeated) {
      updatePlayer(deltaTime);
      updateEnemy(deltaTime);
    }
    combat.muzzleFlash = Math.max(0, combat.muzzleFlash - deltaTime);
    combat.messageTimer = Math.max(0, combat.messageTimer - deltaTime);
    renderScene();
    animationFrame = window.requestAnimationFrame(gameLoop);
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();

    if (key === "escape" && gameState.screen === "playing") {
      returnToMenu();
      return;
    }
    if (key === "enter" && combat.defeated && gameState.screen === "playing") {
      resetRun();
      return;
    }
    if (key === " " || ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    if (key === " " && !event.repeat) {
      shoot();
      return;
    }
    if (key === "r" && !event.repeat) {
      reloadWeapon();
      return;
    }
    pressedKeys.add(key);
  }

  function handleKeyUp(event) {
    pressedKeys.delete(event.key.toLowerCase());
  }

  function handleBlur() {
    pressedKeys.clear();
  }

  function handlePointerDown(event) {
    if (event.button === 0) {
      event.preventDefault();
      shoot();
    }
  }

  startButton.addEventListener("click", startGame);
  canvas.addEventListener("pointerdown", handlePointerDown);
  window.addEventListener("resize", () => {
    if (gameState.screen === "playing") resizeCanvas();
  });
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleBlur);

  window.DEMON_PROTOCOL = Object.freeze({
    getState: () => ({
      screen: gameState.screen,
      running: gameState.running,
      player: { x: player.x, y: player.y, angle: player.angle, health: player.health },
      combat: {
        ammo: combat.ammo,
        reserve: combat.reserve,
        reloading: combat.reloading,
        destroyedTargets: combat.destroyedTargets,
        defeated: combat.defeated,
        victory: combat.victory
      },
      enemy: {
        x: enemy.x, y: enemy.y, health: enemy.health, active: enemy.active, mode: enemy.mode,
        decision: enemy.decision, reason: enemy.reason
      },
      targets: targets.map(({ x, y, health, active }) => ({ x, y, health, active }))
    }),
    start: startGame,
    returnToMenu,
    shoot,
    reload: reloadWeapon,
    reset: resetRun,
    inspectEnemy: () => ({
      distance: Math.hypot(enemy.x-player.x,enemy.y-player.y),
      health: enemy.health, active: enemy.active, decision: enemy.decision, reason: enemy.reason
    })
  });
})();
