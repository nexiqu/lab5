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
    { x: 7.5, y: 1.5, health: 3, maxHealth: 3, active: true },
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
    destroyedTargets: 0,
    messageTimer: 0
  };

  let targets = cloneTargets();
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

    if (canOccupy(player.x + stepX, player.y)) player.x += stepX;
    if (canOccupy(player.x, player.y + stepY)) player.y += stepY;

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
    let nearest = null;
    let nearestDistance = Infinity;

    for (const target of targets) {
      if (!target.active) continue;

      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const distance = Math.hypot(dx, dy);
      const targetAngle = Math.atan2(dy, dx);
      const angleDifference = Math.atan2(
        Math.sin(targetAngle - player.angle),
        Math.cos(targetAngle - player.angle)
      );
      const aimTolerance = Math.atan2(0.34, distance);

      if (Math.abs(angleDifference) <= aimTolerance &&
          distance < centerDistance + 0.05 &&
          distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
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

    if (target) {
      target.health = Math.max(0, target.health - 1);
      if (target.health === 0) {
        target.active = false;
        combat.destroyedTargets += 1;
        setMessage("OBJETIVO DESTRUIDO");
      } else {
        setMessage("IMPACTO CONFIRMADO · OBJETIVO " + target.health + " HP");
      }
    } else {
      setMessage("DISPARO SIN IMPACTO");
    }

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
    combat.defeated = true;
    player.health = 0;
    pressedKeys.clear();
    if (gameOver) gameOver.hidden = false;
    setMessage("JUGADOR FUERA DE COMBATE");
    updateHud();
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
    combat.destroyedTargets = 0;
    if (combat.reloadTimer !== null) {
      window.clearTimeout(combat.reloadTimer);
      combat.reloadTimer = null;
    }
    targets = cloneTargets();
    if (gameOver) gameOver.hidden = true;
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

    if (!combat.defeated) updatePlayer(deltaTime);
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
        defeated: combat.defeated
      },
      targets: targets.map(({ x, y, health, active }) => ({ x, y, health, active }))
    }),
    start: startGame,
    returnToMenu,
    shoot,
    reload: reloadWeapon,
    reset: resetRun
  });
})();
