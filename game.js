/* DEMON PROTOCOL — Parte 3: sistema de combate de práctica.
   Incluye disparo hitscan, objetivos estáticos, munición, recarga,
   salud del jugador y zonas ambientales peligrosas.
   El oponente con decisiones adaptativas se implementará en la Parte 4. */

"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const TEST_MODE = document.documentElement?.dataset?.testMode === "true";
  const menuScreen = $("menu-screen");
  const gameScreen = $("game-screen");
  const startButton = $("start-button");
  const canvas = $("game-canvas");
  const difficultySelect = $("difficulty-select");
  const difficultyDescription = $("difficulty-description");
  const soundToggle = $("sound-toggle");
  const mouseLookButton = $("mouse-look-button");
  const lineOfSightToggle = $("line-of-sight-toggle");
  const pauseButton = $("pause-button");
  const resumeButton = $("resume-button");
  const pauseMenuButton = $("pause-menu-button");
  const pauseOverlay = $("pause-overlay");
  const miniMapCanvas = $("mini-map");
  const miniMapContext = miniMapCanvas?.getContext("2d");
  const timeValue = $("time-value");
  const scoreValue = $("score-value");
  const bestScoreValue = $("best-score-value");
  const connectionStatus = $("connection-status");
  const xReadout = $("player-x");
  const yReadout = $("player-y");
  const angleReadout = $("player-angle");
  const healthValue = $("health-value");
  const healthMeter = $("health-meter");
  const ammoValue = $("ammo-value");
  const reserveValue = $("reserve-value");
  const targetsValue = $("targets-value");
  const keyValue = $("key-value");
  const enemiesValue = $("enemies-value");
  const spawnValue = $("spawn-value");
  const reloadState = $("reload-state");
  const combatToast = $("combat-toast");
  const gameOver = $("game-over");
  const gameOverTitle = $("game-over-title");
  const gameOverCaption = $("game-over-caption");
  const aiMode = $("ai-mode");
  const difficultyCurrent = $("difficulty-current");
  const aiAction = $("ai-action");
  const aiVisibility = $("ai-visibility");
  const playerReloadInput = $("player-reload-input");
  const aiDistance = $("ai-distance");
  const aiHealthValue = $("ai-health");
  const aiHealthMeter = $("ai-health-meter");
  const aiReason = $("ai-reason");
  const aiLog = $("ai-log");
  const playerAdviceTitle = $("player-advice-title");
  const playerAdviceReason = $("player-advice-reason");
  const playerAdviceLimit = $("player-advice-limit");
  const playerAdvicePanel = playerAdviceTitle?.closest(".player-advice");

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

  const EXIT_POSITION = Object.freeze({ x: 14.5, y: 1.5 });
  const SPAWN_POINTS = [];
  WORLD_MAP.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === "0") SPAWN_POINTS.push({ x: x + 0.5, y: y + 0.5 });
  }));

  function createAmbientParticles() {
    let seed = 93017;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    return Array.from({ length: 78 }, (_, index) => {
      const cell = SPAWN_POINTS[Math.floor(random() * SPAWN_POINTS.length)];
      return {
        x: cell.x + (random() - .5) * .76,
        y: cell.y + (random() - .5) * .76,
        z: .18 + random() * 1.65,
        size: .7 + random() * 1.8,
        phase: random() * Math.PI * 2,
        speed: .22 + random() * .7,
        warm: index % 5 === 0,
        spark: index % 9 === 0
      };
    });
  }

  const ambientParticles = createAmbientParticles();

  const FOV = Math.PI / 3;
  const PLAYER_RADIUS = 0.19;
  const MOVE_SPEED = 2.65;
  const TURN_SPEED = 1.9;
  const MAGAZINE_SIZE = 16;
  const RELOAD_DURATION = 1050;
  const FIRE_INTERVAL = 260;
  const MAX_HEALTH = 100;
  const MOUSE_SENSITIVITY = 0.0022;
  const FRONT_SPAWN_DOT_THRESHOLD = Math.cos(Math.PI * 0.36);
  const DIRECT_AIM_SPAWN_DOT_THRESHOLD = Math.cos(Math.PI * 0.1);
  const DIFFICULTIES = Object.freeze({
    cadete: { label: "CADETE", enemyHealth: 180, attackDamage: 4, attackInterval: 2.8, visionRange: 7.2, speedMultiplier: 0.88, spawnInterval: 8, maxEnemies: 3, mobHealth: 28 },
    operativo: { label: "OPERATIVO", enemyHealth: 260, attackDamage: 6, attackInterval: 2.45, visionRange: 8.5, speedMultiplier: 1, spawnInterval: 5, maxEnemies: 4, mobHealth: 34 },
    pesadilla: { label: "PESADILLA", enemyHealth: 360, attackDamage: 8, attackInterval: 2.1, visionRange: 10, speedMultiplier: 1.16, spawnInterval: 3, maxEnemies: 5, mobHealth: 40 }
  });

  const INITIAL_TARGETS = [
    { x: 13.5, y: 1.5, health: 3, maxHealth: 3, active: true },
    { x: 5.5, y: 5.5, health: 3, maxHealth: 3, active: true },
    { x: 12.5, y: 13.5, health: 3, maxHealth: 3, active: true }
  ];

  const HAZARDS = [
    { x: 4.5, y: 5.5, radius: 0.43 },
    { x: 12.5, y: 5.5, radius: 0.43 }
  ];

  // Fuentes de luz ambiental colocadas en zonas transitables del complejo.
  const LIGHT_SOURCES = [
    { x: 3.5, y: 1.5, radius: 5.4, intensity: .92, color: [91, 184, 210], phase: .4 },
    { x: 8.5, y: 3.5, radius: 4.8, intensity: .78, color: [222, 139, 91], phase: 1.8 },
    { x: 12.5, y: 9.5, radius: 5.2, intensity: .82, color: [83, 190, 172], phase: 3.1 },
    { x: 5.5, y: 13.5, radius: 4.6, intensity: .72, color: [210, 119, 88], phase: 4.6 }
  ];

  const player = { x: 1.5, y: 1.5, angle: 0, health: MAX_HEALTH, walkingPhase: 0, isMoving: false };

  function isInsideForwardSpawnCone(point) {
    const dx = point.x - player.x;
    const dy = point.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.001) return true;
    const forwardAlignment = (dx * Math.cos(player.angle) + dy * Math.sin(player.angle)) / distance;
    return forwardAlignment > FRONT_SPAWN_DOT_THRESHOLD;
  }
  function isDirectlyInFrontOfPlayer(point) {
    const dx = point.x - player.x;
    const dy = point.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.001) return true;
    const forwardAlignment = (dx * Math.cos(player.angle) + dy * Math.sin(player.angle)) / distance;
    return forwardAlignment > DIRECT_AIM_SPAWN_DOT_THRESHOLD;
  }

  const combat = {
    ammo: MAGAZINE_SIZE,
    reserve: Infinity,
    reloading: false,
    reloadTimer: null,
    lastShot: 0,
    muzzleFlash: 0,
    damageFlash: 0,
    reloadStartedAt: 0,
    hazardDamageClock: 0,
    defeated: false,
    victory: false,
    destroyedTargets: 0,
    messageTimer: 0,
    score: 0,
    elapsedTime: 0,
    keyCollected: false,
    spawnClock: 0,
    totalSpawned: 0,
    defeatedEnemies: 0,
    exitMessageClock: 0
  };

  let targets = cloneTargets();

  const enemy = {
    x: 1.5, y: 9.5, health: 60, maxHealth: 60, active: true,
    mode: "patrol", angle: Math.PI, visionRange: 8.5, attackRange: 3.15,
    attackCooldown: 0, defenseCooldown: 0, defenseTimer: 0,
    defenseGoal: null, pathTimer: 0, pathStep: null, patrolIndex: 0,
    attackDamage: 8, attackInterval: 1.3, speedMultiplier: 1,
    decision: "HUIR",
    reason: "El jefe huye del jugador y genera refuerzos para mantenerlo ocupado."
  };
  const reinforcementEnemies = [];
  const thrownProjectiles = [];
  let droppedKeyPosition = null;
  let spawnCursor = 0;
  const aiHistory = ["El jefe está huyendo y preparando nuevos refuerzos."];
  let renderedHistory = "";
  const PATROL_POINTS = [
    { x: 1.5, y: 9.5 }, { x: 1.5, y: 13.5 },
    { x: 3.5, y: 13.5 }, { x: 3.5, y: 9.5 }
  ];

  function activeEnemies() {
    return [enemy, ...reinforcementEnemies].filter((foe) => foe.active);
  }

  const pressedKeys = new Set();
  let animationFrame = null;
  let previousFrameTime = 0;
  let zBuffer = [];
  let rayCount = 0;
  let projectionFrame = null;
  let hudClock = 0;

  const gameState = { screen: "menu", running: false, paused: false };
  let currentDifficulty = "operativo";
  let bestScore = readBestScore();

  function readBestScore() {
    try {
      return Math.max(0, Number(window.localStorage?.getItem("dp-best-score")) || 0);
    } catch {
      return 0;
    }
  }

  function updateBestScore() {
    if (combat.score > bestScore) {
      bestScore = combat.score;
      try { window.localStorage?.setItem("dp-best-score", String(bestScore)); } catch { /* almacenamiento privado o bloqueado */ }
    }
    if (bestScoreValue) bestScoreValue.textContent = String(bestScore).padStart(5, "0");
  }

  function updateConnectionStatus() {
    if (!connectionStatus) return;
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    connectionStatus.textContent = offline ? "OFFLINE · PARTIDA LOCAL" : "ONLINE · LISTO";
    connectionStatus.classList.toggle("is-offline", offline);
  }

  function registerOfflineSupport() {
    updateConnectionStatus();
    if (TEST_MODE || typeof navigator === "undefined" || !("serviceWorker" in navigator) ||
        (typeof location !== "undefined" && location.protocol === "file:")) return;
    navigator.serviceWorker.register("./sw.js")
      .then(() => updateConnectionStatus())
      .catch((error) => {
        console.warn("No se pudo registrar el modo sin conexión:", error);
        if (connectionStatus) connectionStatus.textContent = "MODO LOCAL";
      });
  }
  let audioContext = null;
  let soundEnabled = false;
  let miniMapClock = 0;
  let mouseLookActive = false;
  let lineOfSightMode = false;

  function applyDifficulty(id = "operativo") {
    const config = DIFFICULTIES[id] || DIFFICULTIES.operativo;
    currentDifficulty = DIFFICULTIES[id] ? id : "operativo";
    enemy.maxHealth = config.enemyHealth;
    enemy.health = config.enemyHealth;
    enemy.attackDamage = config.attackDamage;
    enemy.attackInterval = config.attackInterval;
    enemy.visionRange = config.visionRange;
    enemy.speedMultiplier = config.speedMultiplier;
    if (difficultyCurrent) difficultyCurrent.textContent = config.label;
    if (difficultyDescription) {
      const descriptions = {
        cadete: "Villanos cada 8 s, hasta 3 hostiles simultáneos y menor daño.",
        operativo: "Villanos cada 5 s y hasta 4 hostiles simultáneos.",
        pesadilla: "Villanos cada 3 s, hasta 5 hostiles y daño elevado."
      };
      difficultyDescription.textContent = descriptions[currentDifficulty];
    }
    return config;
  }

  function playTone(frequency, duration = 0.07, type = "square", volume = 0.025, slide = 0) {
    if (!soundEnabled || !audioContext) return;
    try {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, frequency + slide), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {
      console.warn("Audio no disponible:", error);
    }
  }

  function playSound(kind) {
    const sounds = {
      shot: [170, 0.055, "sawtooth", 0.035, -85],
      hit: [620, 0.075, "triangle", 0.028, -220],
      enemy: [105, 0.18, "sawtooth", 0.035, -45],
      reload: [340, 0.11, "square", 0.018, 180],
      empty: [120, 0.045, "square", 0.018, -25],
      victory: [520, 0.22, "triangle", 0.03, 360],
      damage: [90, 0.14, "sawtooth", 0.025, -35],
      throw: [245, 0.11, "triangle", 0.028, -115]
    };
    const sound = sounds[kind];
    if (sound) playTone(...sound);
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    if (soundEnabled) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) {
        audioContext ||= new AudioCtor();
        audioContext.resume?.();
        playTone(440, 0.06, "triangle", 0.02, 80);
      } else {
        soundEnabled = false;
        setMessage("AUDIO NO DISPONIBLE EN ESTE NAVEGADOR");
      }
    }
    if (soundToggle) {
      soundToggle.textContent = soundEnabled ? "SONIDO: ACTIVADO" : "SONIDO: DESACTIVADO";
      soundToggle.setAttribute("aria-pressed", String(soundEnabled));
    }
  }

  function setLineOfSightMode(enabled) {
    lineOfSightMode = Boolean(enabled);
    if (lineOfSightToggle) {
      lineOfSightToggle.textContent = lineOfSightMode ? "VISIÓN JEFE: ON" : "VISIÓN JEFE: OFF";
      lineOfSightToggle.setAttribute("aria-pressed", String(lineOfSightMode));
      lineOfSightToggle.title = "Verde: visión despejada. Rojo: una pared bloquea la visión.";
    }
    drawMiniMap();
    return lineOfSightMode;
  }

  function toggleLineOfSightMode() {
    setLineOfSightMode(!lineOfSightMode);
  }

  function togglePause(force) {
    if (!gameState.running || combat.defeated || TEST_MODE) return;
    gameState.paused = typeof force === "boolean" ? force : !gameState.paused;
    pressedKeys.clear();
    if (pauseOverlay) pauseOverlay.hidden = !gameState.paused;
    if (pauseButton) {
      pauseButton.textContent = gameState.paused ? "REANUDAR" : "PAUSAR";
      pauseButton.setAttribute("aria-pressed", String(gameState.paused));
    }
    if (gameState.paused && document.pointerLockElement === canvas) document.exitPointerLock?.();
  }

  function requestMouseLook() {
    if (!canvas?.requestPointerLock) {
      setMessage("EL CONTROL CON RATÓN NO ESTÁ DISPONIBLE");
      return;
    }
    canvas.requestPointerLock();
  }

  function drawMiniMap() {
    if (!miniMapContext || !miniMapCanvas || TEST_MODE) return;
    const ctx = miniMapContext;
    const width = miniMapCanvas.width;
    const height = miniMapCanvas.height;
    const cell = width / WORLD_MAP[0].length;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(7,10,15,.92)";
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < WORLD_MAP.length; y += 1) {
      for (let x = 0; x < WORLD_MAP[y].length; x += 1) {
        ctx.fillStyle = WORLD_MAP[y][x] === "1" ? "#657080" : "#151c27";
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
      }
    }
    if (lineOfSightMode && enemy.active) {
      const sightState = getBossLineOfSightState();
      const sightColor = sightState === "clear" ? "#55e6a5" : "#ff5964";
      const coneRange = enemy.visionRange * cell;
      const coneHalfAngle = Math.PI * 0.305;
      const coneSteps = 24;
      ctx.save();
      ctx.fillStyle = sightState === "clear" ? "rgba(85,230,165,.13)" : "rgba(255,89,100,.10)";
      ctx.strokeStyle = sightColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(enemy.x * cell, enemy.y * cell);
      for (let i = 0; i <= coneSteps; i += 1) {
        const angle = enemy.angle - coneHalfAngle + (i / coneSteps) * coneHalfAngle * 2;
        ctx.lineTo(
          enemy.x * cell + Math.cos(angle) * coneRange,
          enemy.y * cell + Math.sin(angle) * coneRange
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rayo al jugador: verde si está dentro del cono y sin paredes; rojo si no.
      ctx.strokeStyle = sightColor;
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.setLineDash([5, 3]);
      ctx.shadowColor = sightColor;
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.moveTo(enemy.x * cell, enemy.y * cell);
      ctx.lineTo(player.x * cell, player.y * cell);
      ctx.stroke();
      ctx.restore();
    }
    for (const hazard of HAZARDS) {
      ctx.fillStyle = "rgba(255,82,65,.65)";
      ctx.beginPath();
      ctx.arc(hazard.x * cell, hazard.y * cell, cell * .3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const target of targets) {
      if (!target.active) continue;
      ctx.fillStyle = "#e8bd68";
      ctx.fillRect(target.x * cell - 2, target.y * cell - 2, 4, 4);
    }
    for (const foe of activeEnemies()) {
      ctx.fillStyle = foe === enemy ? "#ff594d" : "#ff9a57";
      ctx.beginPath();
      ctx.arc(foe.x * cell, foe.y * cell, cell * .25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = combat.keyCollected ? "#7fe0b2" : "#e7bd61";
    ctx.lineWidth = 2;
    ctx.strokeRect(EXIT_POSITION.x * cell - 4, EXIT_POSITION.y * cell - 5, 8, 10);
    if (droppedKeyPosition && !combat.keyCollected) {
      ctx.fillStyle = "#f0cb68";
      ctx.beginPath();
      ctx.arc(droppedKeyPosition.x * cell, droppedKeyPosition.y * cell, cell * .18, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = player.x * cell;
    const py = player.y * cell;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(player.angle);
    ctx.fillStyle = "#7fe0b2";
    ctx.beginPath();
    ctx.moveTo(cell * .48, 0);
    ctx.lineTo(-cell * .3, -cell * .28);
    ctx.lineTo(-cell * .3, cell * .28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function formatElapsedTime(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const remainder = total % 60;
    return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
  }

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
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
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

  function drawPerspectiveFloor(width, height) {
    if (!projectionFrame) return;
    const camera = projectionFrame;
    const horizon = height * .5;
    const projectFloorPoint = (worldX, worldY) => {
      const relativeX = worldX - player.x;
      const relativeY = worldY - player.y;
      const depth = relativeX * camera.dirX + relativeY * camera.dirY;
      if (depth <= .42) return null;
      const lateral = -camera.dirY * relativeX + camera.dirX * relativeY;
      return {
        x: width * .5 + lateral * camera.focalLength / depth,
        y: horizon + height * .5 / depth
      };
    };

    context.save();
    context.beginPath();
    context.rect(0, horizon, width, height - horizon);
    context.clip();

    const drawGridFamily = (axis, spacing, color, lineWidth) => {
      context.beginPath();
      for (let grid = 1; grid < 16; grid += spacing) {
        let connected = false;
        for (let sample = .45; sample <= 15.55; sample += .22) {
          const point = projectFloorPoint(axis === "x" ? grid : sample, axis === "x" ? sample : grid);
          if (!point || point.x < -width * .08 || point.x > width * 1.08 ||
              point.y < horizon || point.y > height * 1.08) {
            connected = false;
            continue;
          }
          if (!connected) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
          connected = true;
        }
      }
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.stroke();
    };

    drawGridFamily("x", 1, "rgba(112,187,190,.13)", .8);
    drawGridFamily("y", 1, "rgba(112,187,190,.13)", .8);
    drawGridFamily("x", 4, "rgba(229,139,103,.20)", 1.25);
    drawGridFamily("y", 4, "rgba(229,139,103,.20)", 1.25);
    context.restore();
  }

  function drawBackdrop(width, height) {
    const horizon = height * 0.5;

    const ceiling = context.createLinearGradient(0, 0, 0, horizon);
    ceiling.addColorStop(0, "#080e17");
    ceiling.addColorStop(.58, "#18212a");
    ceiling.addColorStop(1, "#3a2829");
    context.fillStyle = ceiling;
    context.fillRect(0, 0, width, horizon);

    const ceilingGlow = context.createRadialGradient(width * .5, horizon * .8, 2, width * .5, horizon * .8, width * .62);
    ceilingGlow.addColorStop(0, "rgba(194,92,65,.14)");
    ceilingGlow.addColorStop(1, "rgba(194,92,65,0)");
    context.fillStyle = ceilingGlow;
    context.fillRect(0, 0, width, horizon);

    // Vigas superiores, canaletas y paneles de techo.
    context.fillStyle = "rgba(3,7,12,.48)";
    context.fillRect(0, 0, width, 9);
    context.fillStyle = "rgba(131,151,165,.12)";
    context.fillRect(0, 10, width, 2);
    context.fillStyle = "rgba(6,10,15,.48)";
    context.fillRect(0, horizon * .17, width, 5);
    context.fillRect(0, horizon * .83, width, 3);
    context.fillStyle = "rgba(200,111,77,.16)";
    context.fillRect(width * .12, horizon * .83, width * .18, 2);
    context.fillRect(width * .70, horizon * .83, width * .18, 2);

    // Luminarias frías y señales de emergencia cálidas.
    for (let i = 0; i < 5; i += 1) {
      const x = width * (.12 + i * .19);
      const flicker = .88 + .12 * Math.sin(performance.now() / 390 + i * 1.7);
      const light = context.createRadialGradient(x, horizon * .45, 1, x, horizon * .45, width * .12);
      light.addColorStop(0, i % 2 === 0
        ? "rgba(120,190,205," + (.14 * flicker).toFixed(3) + ")"
        : "rgba(220,105,72," + (.13 * flicker).toFixed(3) + ")");
      light.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = light;
      context.fillRect(x - width * .12, 0, width * .24, horizon);
      context.fillStyle = i % 2 === 0 ? "rgba(143,207,218,.40)" : "rgba(238,112,76,.42)";
      context.fillRect(x - width * .045, horizon * .14, width * .09, 2);
      context.fillStyle = "rgba(255,255,255,.20)";
      context.fillRect(x - width * .045, horizon * .14, width * .09, 1);

      // Haces volumétricos suaves que se pierden hacia el suelo.
      const beam = context.createLinearGradient(x, horizon * .14, x, horizon);
      beam.addColorStop(0, i % 2 === 0 ? "rgba(105,190,205,.10)" : "rgba(235,120,84,.09)");
      beam.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = beam;
      context.beginPath();
      context.moveTo(x - width * .045, horizon * .16);
      context.lineTo(x + width * .045, horizon * .16);
      context.lineTo(x + width * .19, horizon);
      context.lineTo(x - width * .19, horizon);
      context.closePath();
      context.fill();
    }

    const floor = context.createLinearGradient(0, horizon, 0, height);
    floor.addColorStop(0, "#292a31");
    floor.addColorStop(.35, "#171c23");
    floor.addColorStop(1, "#05080d");
    context.fillStyle = floor;
    context.fillRect(0, horizon, width, height - horizon);

    const floorGlow = context.createRadialGradient(width * .5, horizon + (height - horizon) * .08, 1, width * .5, horizon + (height - horizon) * .08, width * .56);
    floorGlow.addColorStop(0, "rgba(187,95,65,.14)");
    floorGlow.addColorStop(1, "rgba(187,95,65,0)");
    context.fillStyle = floorGlow;
    context.fillRect(0, horizon, width, height - horizon);

    // Suelo con juntas alineadas al mapa y perspectiva dependiente de la cámara.
    drawPerspectiveFloor(width, height);
    context.fillStyle = "rgba(212,83,60,.18)";
    context.fillRect(width * .10, height * .84, width * .14, 3);
    context.fillRect(width * .76, height * .84, width * .14, 3);
    context.fillStyle = "rgba(223,182,109,.16)";
    context.fillRect(width * .10, height * .85, width * .14, 1);
    context.fillRect(width * .76, height * .85, width * .14, 1);
  }

  

  function wallColor(distance, side, wallX, mapX, mapY) {
    const base = (mapX + mapY) % 3 === 0 ? [116, 57, 50] : [91, 91, 101];
    const brightness = Math.max(0.22, 1 - distance / 13) * (side === 1 ? 0.72 : 1);
    const textureShade = Math.floor(wallX * 8) % 2 === 0 ? 1 : 0.88;
    return base.map((value) => Math.max(0, Math.min(255, Math.floor(value * brightness * textureShade))));
  }

  function createWallTextures() {
    const palettes = [
      { base: "#202a35", panel: "#3b4b5b", edge: "#8295a5", light: "#e16b4d", accent: "#d9b36d" },
      { base: "#30272a", panel: "#594047", edge: "#a47c7b", light: "#ed764f", accent: "#e6bd76" },
      { base: "#1d3034", panel: "#345356", edge: "#7a9b96", light: "#65c7ac", accent: "#d2b77c" },
      { base: "#292c36", panel: "#454a57", edge: "#9095a3", light: "#e1b45e", accent: "#a6b3c1" }
    ];

    return palettes.map((palette, variant) => {
      const texture = document.createElement("canvas");
      texture.width = 256;
      texture.height = 256;
      const g = texture.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.scale(2, 2);

      const metal = g.createLinearGradient(0, 0, 128, 0);
      metal.addColorStop(0, "#111720");
      metal.addColorStop(.12, palette.base);
      metal.addColorStop(.5, palette.panel);
      metal.addColorStop(.86, palette.base);
      metal.addColorStop(1, "#111720");
      g.fillStyle = metal;
      g.fillRect(0, 0, 128, 128);

      // Bordes industriales y placas superpuestas.
      g.fillStyle = "rgba(0,0,0,.48)";
      g.fillRect(0, 0, 7, 128);
      g.fillRect(121, 0, 7, 128);
      g.fillStyle = "rgba(255,255,255,.07)";
      g.fillRect(8, 0, 2, 128);
      g.fillRect(118, 0, 2, 128);
      g.fillStyle = "rgba(0,0,0,.32)";
      g.fillRect(0, 0, 128, 5);
      g.fillRect(0, 123, 128, 5);

      g.fillStyle = "rgba(4,8,13,.52)";
      g.fillRect(13, 12, 102, 104);
      g.fillStyle = palette.panel;
      g.fillRect(17, 15, 94, 98);
      g.fillStyle = "rgba(255,255,255,.09)";
      g.fillRect(19, 17, 90, 3);
      g.fillStyle = "rgba(0,0,0,.34)";
      g.fillRect(19, 108, 90, 3);

      // Nervaduras verticales, secciones de blindaje y ranuras.
      g.fillStyle = "rgba(0,0,0,.28)";
      g.fillRect(24, 25, 80, 75);
      g.fillStyle = palette.base;
      g.fillRect(27, 28, 74, 69);
      g.fillStyle = "rgba(255,255,255,.055)";
      g.fillRect(30, 31, 68, 2);
      g.fillRect(30, 93, 68, 2);
      g.fillStyle = palette.edge;
      g.fillRect(31, 36, 3, 51);
      g.fillRect(94, 36, 3, 51);
      g.fillStyle = "rgba(255,255,255,.08)";
      g.fillRect(36, 37, 2, 47);
      g.fillRect(90, 37, 2, 47);

      if (variant === 0) {
        // Núcleo de energía enmarcado y panel de control.
        g.fillStyle = "#0a1119";
        g.fillRect(43, 43, 42, 37);
        g.fillStyle = "#536574";
        g.fillRect(46, 46, 36, 2);
        g.fillRect(46, 75, 36, 2);
        g.fillStyle = "#101b25";
        g.fillRect(49, 51, 30, 20);
        g.fillStyle = palette.light;
        g.fillRect(52, 53, 24, 3);
        g.fillStyle = palette.accent;
        g.fillRect(54, 61, 5, 5);
        g.fillRect(66, 61, 5, 5);
      } else if (variant === 1) {
        // Banda de advertencia con franjas diagonales.
        g.fillStyle = "#141920";
        g.fillRect(38, 48, 52, 25);
        g.fillStyle = "#d0a354";
        g.fillRect(40, 50, 48, 3);
        g.fillRect(40, 68, 48, 3);
        g.save();
        g.beginPath();
        g.rect(40, 53, 48, 15);
        g.clip();
        g.strokeStyle = "rgba(31,20,19,.78)";
        g.lineWidth = 7;
        for (let x = 24; x < 104; x += 17) {
          g.beginPath();
          g.moveTo(x, 69);
          g.lineTo(x + 17, 52);
          g.stroke();
        }
        g.restore();
        g.fillStyle = palette.light;
        g.fillRect(44, 59, 7, 3);
        g.fillRect(77, 59, 7, 3);
      } else if (variant === 2) {
        // Rejilla de ventilación con profundidad y tornillos.
        g.fillStyle = "#0d171b";
        g.fillRect(40, 39, 50, 48);
        g.fillStyle = "#647d7a";
        g.fillRect(42, 41, 46, 3);
        g.fillRect(42, 82, 46, 3);
        g.fillStyle = "#17272a";
        g.fillRect(45, 47, 40, 29);
        g.fillStyle = "#8eaaa1";
        for (let x = 48; x <= 80; x += 8) g.fillRect(x, 48, 3, 27);
        g.fillStyle = "rgba(255,255,255,.12)";
        g.fillRect(47, 48, 1, 26);
        g.fillStyle = palette.light;
        g.fillRect(91, 45, 4, 30);
      } else {
        // Panel de interruptores y conductos eléctricos.
        g.fillStyle = "#101721";
        g.fillRect(41, 38, 47, 49);
        g.fillStyle = "#687787";
        g.fillRect(44, 41, 41, 3);
        g.fillStyle = "#1a2530";
        g.fillRect(47, 48, 35, 32);
        g.fillStyle = palette.accent;
        g.fillRect(51, 52, 27, 4);
        g.fillStyle = palette.light;
        for (let y = 62; y < 77; y += 7) {
          g.fillRect(52, y, 7, 4);
          g.fillRect(66, y, 11, 4);
        }
        g.fillStyle = "#9daab5";
        g.fillRect(22, 38, 5, 48);
        g.fillRect(100, 38, 5, 48);
      }

      // Tornillos, remaches, microarañazos y marcas de uso.
      for (const [x, y] of [[15, 14], [109, 14], [15, 110], [109, 110], [22, 24], [104, 24], [22, 100], [104, 100]]) {
        g.fillStyle = "rgba(0,0,0,.58)";
        g.fillRect(x + 1, y + 2, 5, 5);
        g.fillStyle = "#9ba7ae";
        g.fillRect(x, y, 5, 4);
        g.fillStyle = "#35414a";
        g.fillRect(x + 1, y + 1, 3, 1);
      }
      g.fillStyle = "rgba(255,255,255,.12)";
      for (let i = 0; i < 9; i += 1) {
        const x = 18 + ((i * 29 + variant * 13) % 92);
        const y = 19 + ((i * 17 + variant * 23) % 91);
        g.fillRect(x, y, 2 + (i % 3) * 2, 1);
      }
      g.fillStyle = "rgba(0,0,0,.22)";
      g.fillRect(0, 0, 128, 2);

      // Microdetalle a resolución nativa: placas grabadas, señalética y remaches.
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "rgba(3,8,13,.78)";
      g.fillRect(146, 30, 86, 25);
      g.fillStyle = "rgba(191,210,214,.76)";
      g.font = "bold 8px Consolas, monospace";
      g.fillText(["REACTOR / 07", "DANGER / 04", "VENT / 12", "AUX / 09"][variant], 151, 40);
      g.fillStyle = palette.light;
      g.fillRect(151, 45, 8, 2);
      g.fillRect(163, 45, 8, 2);
      g.fillRect(175, 45, 8, 2);
      g.fillStyle = "rgba(225,236,232,.28)";
      g.fillRect(25, 222, 206, 2);
      g.fillStyle = "rgba(4,8,13,.72)";
      g.fillRect(25, 228, 206, 12);
      g.fillStyle = "rgba(177,196,204,.62)";
      g.font = "7px Consolas, monospace";
      g.fillText("FACILITY // " + String(variant + 1).padStart(2, "0") + "   PRESSURE SEALED", 33, 237);

      for (let i = 0; i < 18; i += 1) {
        const x = 28 + ((i * 37 + variant * 19) % 198);
        const y = 63 + ((i * 23 + variant * 31) % 145);
        g.fillStyle = i % 3 === 0 ? "rgba(235,139,99,.24)" : "rgba(206,223,224,.12)";
        g.fillRect(x, y, 4 + (i % 4) * 2, 1);
      }
      for (const [x, y] of [[28, 29], [228, 29], [28, 213], [228, 213]]) {
        g.fillStyle = "rgba(0,0,0,.72)";
        g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(201,216,217,.68)";
        g.beginPath(); g.arc(x - 1, y - 1, 2, 0, Math.PI * 2); g.fill();
      }
      return texture;
    });
  }

  const wallTextures = createWallTextures();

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

  function createDemonSprite(pose = "idle") {
    const sprite = document.createElement("canvas");
    sprite.width = 128;
    sprite.height = 160;
    const g = sprite.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.scale(128 / 88, 160 / 108);

    const walking = pose === "walk";
    const attacking = pose === "attack";
    const swing = walking ? 7 : 0;
    const armReach = attacking ? 12 : 0;

    g.fillStyle = "rgba(0,0,0,.5)";
    g.beginPath();
    g.ellipse(44, 101, 29, 5, 0, 0, Math.PI * 2);
    g.fill();

    // Cuernos y cráneo.
    g.fillStyle = "#4a2029";
    g.beginPath(); g.moveTo(22, 26); g.lineTo(8, 2); g.lineTo(34, 17); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(66, 26); g.lineTo(80, 2); g.lineTo(54, 17); g.closePath(); g.fill();
    g.fillStyle = "#b64a3e";
    g.fillRect(22, 20, 44, 29);
    g.fillStyle = "#d45e48";
    g.fillRect(28, 17, 32, 31);
    g.fillStyle = "#7a2c35";
    g.fillRect(18, 27, 9, 19);
    g.fillRect(61, 27, 9, 19);
    g.fillStyle = "#ffca60";
    g.fillRect(29, 30, 9, 5);
    g.fillRect(50, 30, 9, 5);
    g.fillStyle = "#331921";
    g.fillRect(39, 37, 10, 5);
    g.fillStyle = "#ed9a65";
    g.fillRect(40, 43, 8, 3);

    // Torso con placas y una marca luminosa.
    g.fillStyle = "#52232d";
    g.fillRect(17, 48, 54, 34);
    g.fillStyle = "#923239";
    g.fillRect(24, 47, 40, 34);
    g.fillStyle = "#c34c40";
    g.fillRect(31, 51, 26, 22);
    g.fillStyle = "#55232a";
    g.fillRect(35, 54, 18, 14);
    g.fillStyle = "#ff9b55";
    g.fillRect(40, 57, 8, 8);
    g.fillStyle = "rgba(255,119,74,.34)";
    g.fillRect(38, 72, 12, 5);

    // Brazos: cambian de pose para simular caminar y atacar.
    g.save();
    g.translate(-swing + armReach, walking ? 2 : 0);
    g.fillStyle = "#6f2831";
    g.fillRect(5, 51, 16, 30);
    g.fillStyle = "#a9423b";
    g.fillRect(8, 57, 12, 17);
    g.fillStyle = "#d56b4c";
    g.fillRect(7, 76, 12, 8);
    g.fillStyle = "#241b24";
    g.fillRect(9, 83, 10, 6);
    g.restore();

    g.save();
    g.translate(swing + armReach, walking ? -2 : 0);
    g.fillStyle = "#6f2831";
    g.fillRect(67, 51, 16, 30);
    g.fillStyle = "#a9423b";
    g.fillRect(68, 57, 12, 17);
    g.fillStyle = "#d56b4c";
    g.fillRect(69, 76, 12, 8);
    g.fillStyle = "#241b24";
    g.fillRect(69, 83, 10, 6);
    g.restore();

    // Piernas alternadas para el ciclo de caminar.
    g.fillStyle = "#32212a";
    g.fillRect(25, 80 + (walking ? swing * .45 : 0), 15, 20);
    g.fillRect(48, 80 - (walking ? swing * .45 : 0), 15, 20);
    g.fillStyle = "#a84a3b";
    g.fillRect(24, 89 + (walking ? swing * .45 : 0), 16, 8);
    g.fillRect(48, 89 - (walking ? swing * .45 : 0), 16, 8);
    g.fillStyle = "#d6b493";
    g.fillRect(22, 98 + (walking ? swing * .3 : 0), 20, 5);
    g.fillRect(47, 98 - (walking ? swing * .3 : 0), 20, 5);

    // Brillo demoníaco en ojos y núcleo.
    g.fillStyle = "rgba(255,91,55,.28)";
    g.fillRect(27, 28, 34, 10);
    g.fillRect(38, 54, 12, 15);

    // Capas de armadura, hueso y cicatrices para una silueta más legible.
    const hornShade = g.createLinearGradient(0, 0, 0, 28);
    hornShade.addColorStop(0, "#e2b994");
    hornShade.addColorStop(.38, "#7f3b3b");
    hornShade.addColorStop(1, "#281a22");
    g.fillStyle = hornShade;
    g.fillRect(14, 11, 4, 11);
    g.fillRect(70, 11, 4, 11);
    g.fillStyle = "rgba(255,221,180,.52)";
    g.fillRect(13, 7, 2, 5);
    g.fillRect(73, 7, 2, 5);

    // Mandíbula segmentada y dientes.
    g.fillStyle = "#211720";
    g.fillRect(31, 39, 26, 9);
    g.fillStyle = "#d9b89c";
    for (let x = 33; x <= 54; x += 5) g.fillRect(x, 40, 2, 4);
    g.fillStyle = "#2b1720";
    g.fillRect(35, 44, 18, 4);
    g.fillStyle = "#f3c26f";
    g.fillRect(30, 29, 7, 3);
    g.fillRect(51, 29, 7, 3);
    g.fillStyle = "rgba(255,224,145,.7)";
    g.fillRect(31, 28, 5, 1);
    g.fillRect(52, 28, 5, 1);

    // Espinas laterales y hombreras metálicas.
    g.fillStyle = "#2c1a25";
    g.beginPath();
    g.moveTo(19, 52); g.lineTo(2, 42); g.lineTo(12, 61); g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(69, 52); g.lineTo(86, 42); g.lineTo(76, 61); g.closePath(); g.fill();
    g.fillStyle = "#a64b42";
    g.fillRect(12, 50, 13, 12);
    g.fillRect(63, 50, 13, 12);
    g.fillStyle = "#e08b60";
    g.fillRect(15, 52, 7, 2);
    g.fillRect(66, 52, 7, 2);
    g.fillStyle = "#301d26";
    g.fillRect(16, 62, 7, 4);
    g.fillRect(65, 62, 7, 4);

    // Costillas grabadas sobre el pecho.
    g.strokeStyle = "rgba(230,174,132,.62)";
    g.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.moveTo(31, 58 + i * 5);
      g.quadraticCurveTo(44, 61 + i * 5, 57, 58 + i * 5);
      g.stroke();
    }
    g.fillStyle = "#1b2027";
    g.fillRect(39, 54, 10, 14);
    g.fillStyle = "#ffb05d";
    g.fillRect(41, 56, 6, 9);
    g.fillStyle = "rgba(255,223,142,.9)";
    g.fillRect(42, 57, 2, 6);

    // Placas de antebrazo, remaches y garras.
    g.fillStyle = "#38202a";
    g.fillRect(7, 64, 11, 13);
    g.fillRect(70, 64, 11, 13);
    g.fillStyle = "#c86a50";
    g.fillRect(8, 66, 3, 8);
    g.fillRect(77, 66, 3, 8);
    g.fillStyle = "#d9c0a0";
    g.beginPath(); g.moveTo(8, 83); g.lineTo(11, 96); g.lineTo(14, 84); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(80, 83); g.lineTo(77, 96); g.lineTo(74, 84); g.closePath(); g.fill();
    g.fillStyle = "#171820";
    g.fillRect(27, 87, 13, 10);
    g.fillRect(48, 87, 13, 10);
    g.fillStyle = "#d1a17b";
    g.fillRect(26, 95, 15, 4);
    g.fillRect(47, 95, 15, 4);

    // Cicatrices finas y costuras de armadura.
    g.strokeStyle = "rgba(22,12,18,.72)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(25, 22); g.lineTo(31, 26); g.lineTo(27, 33);
    g.moveTo(62, 21); g.lineTo(57, 27); g.lineTo(61, 32);
    g.moveTo(22, 54); g.lineTo(28, 64); g.moveTo(66, 54); g.lineTo(60, 64);
    g.stroke();
    g.fillStyle = "rgba(255,199,136,.20)";
    g.fillRect(26, 50, 3, 25);
    g.fillRect(59, 50, 3, 25);

    // Luz interna en ojos y núcleo demoníaco.
    const eyeGlow = g.createRadialGradient(33, 32, 1, 33, 32, 10);
    eyeGlow.addColorStop(0, "rgba(255,245,190,.95)");
    eyeGlow.addColorStop(.28, "rgba(255,155,69,.75)");
    eyeGlow.addColorStop(1, "rgba(255,76,50,0)");
    g.fillStyle = eyeGlow;
    g.fillRect(23, 22, 20, 20);
    const coreGlow = g.createRadialGradient(44, 61, 1, 44, 61, 15);
    coreGlow.addColorStop(0, "rgba(255,234,162,.85)");
    coreGlow.addColorStop(.32, "rgba(255,123,64,.48)");
    coreGlow.addColorStop(1, "rgba(255,75,44,0)");
    g.fillStyle = coreGlow;
    g.fillRect(29, 46, 30, 30);
    return sprite;
  }

  const demonSprites = [
    createDemonSprite("idle"),
    createDemonSprite("walk"),
    createDemonSprite("attack")
  ];

  function createThrowerSprite(pose = "idle") {
    const sprite = document.createElement("canvas");
    sprite.width = 128;
    sprite.height = 160;
    const g = sprite.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.scale(128 / 88, 160 / 108);

    const walking = pose === "walk";
    const attacking = pose === "attack";
    const sway = walking ? 5 : 0;
    const casting = attacking ? 9 : 0;

    g.fillStyle = "rgba(0,0,0,.46)";
    g.beginPath();
    g.ellipse(44, 102, 25, 5, 0, 0, Math.PI * 2);
    g.fill();

    // Silueta encapuchada: sin cuernos ni placas orgánicas del jefe.
    g.fillStyle = "#101b2b";
    g.beginPath();
    g.moveTo(20, 43); g.lineTo(18, 25); g.lineTo(28, 11);
    g.lineTo(44, 4); g.lineTo(60, 11); g.lineTo(70, 27);
    g.lineTo(68, 45); g.closePath();
    g.fill();
    g.fillStyle = "#263d54";
    g.beginPath();
    g.moveTo(25, 34); g.lineTo(29, 16); g.lineTo(44, 9);
    g.lineTo(59, 16); g.lineTo(63, 34); g.lineTo(57, 48);
    g.lineTo(31, 48); g.closePath();
    g.fill();
    g.fillStyle = "#07121e";
    g.beginPath();
    g.moveTo(29, 27); g.lineTo(44, 17); g.lineTo(59, 27);
    g.lineTo(56, 43); g.lineTo(32, 43); g.closePath();
    g.fill();

    // Máscara lisa con visor cian horizontal.
    g.fillStyle = "#a9c7c8";
    g.fillRect(32, 29, 24, 13);
    g.fillStyle = "#102330";
    g.fillRect(30, 31, 28, 7);
    g.fillStyle = "#5cf4e5";
    g.fillRect(33, 33, 22, 3);
    g.fillStyle = "rgba(92,244,229,.42)";
    g.fillRect(29, 30, 30, 6);
    g.fillStyle = "#d6e9df";
    g.fillRect(37, 40, 14, 3);
    g.fillStyle = "#344f5f";
    g.fillRect(38, 43, 12, 4);

    // Capa larga azul petróleo con faldones angulares.
    g.fillStyle = "#122638";
    g.beginPath();
    g.moveTo(25, 45); g.lineTo(63, 45); g.lineTo(72, 92);
    g.lineTo(63, 101); g.lineTo(53, 96); g.lineTo(44, 104);
    g.lineTo(34, 96); g.lineTo(23, 102); g.lineTo(16, 92);
    g.closePath();
    g.fill();
    g.fillStyle = "#31566b";
    g.beginPath();
    g.moveTo(30, 49); g.lineTo(58, 49); g.lineTo(63, 89);
    g.lineTo(53, 95); g.lineTo(44, 88); g.lineTo(35, 95);
    g.lineTo(25, 89); g.closePath();
    g.fill();
    g.fillStyle = "#0b1928";
    g.fillRect(38, 50, 12, 38);
    g.fillStyle = "#71d9d0";
    g.fillRect(42, 51, 4, 25);
    g.fillStyle = "#d5f7e9";
    g.fillRect(40, 61, 8, 2);
    g.fillRect(43, 58, 2, 9);
    g.fillStyle = "#1c3549";
    g.fillRect(29, 56, 8, 27);
    g.fillRect(51, 56, 8, 27);

    // Brazos asimétricos: uno protege el cuerpo y otro canaliza el lanzamiento.
    g.save();
    g.translate(-sway, walking ? 2 : 0);
    g.fillStyle = "#101e2c";
    g.beginPath();
    g.moveTo(23, 49); g.lineTo(12, 54); g.lineTo(8, 78);
    g.lineTo(18, 84); g.lineTo(29, 65); g.closePath();
    g.fill();
    g.fillStyle = "#52798a";
    g.fillRect(11, 65, 9, 13);
    g.fillStyle = "#b7d8d4";
    g.fillRect(12, 77, 8, 6);
    g.restore();

    g.save();
    g.translate(sway + casting, attacking ? -5 : 0);
    g.fillStyle = "#142a3b";
    g.beginPath();
    g.moveTo(61, 49); g.lineTo(73, 53); g.lineTo(82, 69);
    g.lineTo(72, 77); g.lineTo(60, 65); g.closePath();
    g.fill();
    g.fillStyle = "#5c8292";
    g.fillRect(71, 63, 8, 12);
    g.fillStyle = "#d5eee4";
    g.fillRect(73, 73, 9, 5);
    g.fillStyle = "#12202e";
    g.fillRect(75, 55, 6, 12);
    g.fillStyle = "#57e8dc";
    g.fillRect(76, 55, 4, 7);
    g.restore();

    // Cinturón técnico, cápsulas y faldones con ribete luminoso.
    g.fillStyle = "#0a1420";
    g.fillRect(26, 79, 37, 6);
    g.fillStyle = "#9bb9b8";
    g.fillRect(30, 80, 5, 4);
    g.fillRect(53, 80, 5, 4);
    g.fillStyle = "#f0c77c";
    g.fillRect(36, 80, 4, 4);
    g.fillRect(47, 80, 4, 4);
    g.strokeStyle = "#4bd8d1";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(24, 92); g.lineTo(34, 96); g.lineTo(44, 90);
    g.lineTo(54, 96); g.lineTo(66, 91);
    g.stroke();

    // Botas cortas y articulaciones visibles bajo la capa.
    g.fillStyle = "#0b1722";
    g.fillRect(30 + (walking ? sway * .25 : 0), 91, 12, 9);
    g.fillRect(48 - (walking ? sway * .25 : 0), 91, 12, 9);
    g.fillStyle = "#6a8d96";
    g.fillRect(29 + (walking ? sway * .25 : 0), 97, 14, 4);
    g.fillRect(47 - (walking ? sway * .25 : 0), 97, 14, 4);
    g.fillStyle = "#d3e6d8";
    g.fillRect(30 + (walking ? sway * .25 : 0), 98, 4, 2);
    g.fillRect(48 - (walking ? sway * .25 : 0), 98, 4, 2);

    // Núcleo de energía y orbe de lanzamiento.
    const coreGlow = g.createRadialGradient(44, 66, 1, 44, 66, 18);
    coreGlow.addColorStop(0, "rgba(135,255,239,.75)");
    coreGlow.addColorStop(.45, "rgba(56,210,209,.28)");
    coreGlow.addColorStop(1, "rgba(56,210,209,0)");
    g.fillStyle = coreGlow;
    g.fillRect(25, 47, 38, 38);
    g.fillStyle = "#a5fff0";
    g.fillRect(41, 63, 6, 6);
    g.fillStyle = "#4bd8d1";
    g.fillRect(42, 60, 4, 12);

    const orbX = attacking ? 83 : 78;
    const orbY = attacking ? 50 : 62;
    const orbGlow = g.createRadialGradient(orbX, orbY, 1, orbX, orbY, attacking ? 14 : 10);
    orbGlow.addColorStop(0, "rgba(230,255,248,.95)");
    orbGlow.addColorStop(.32, "rgba(82,244,225,.88)");
    orbGlow.addColorStop(1, "rgba(47,195,208,0)");
    g.fillStyle = orbGlow;
    g.fillRect(orbX - 15, orbY - 15, 30, 30);
    g.fillStyle = "#d7fff5";
    g.beginPath();
    g.arc(orbX, orbY, attacking ? 4.5 : 3.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(113,250,232,.8)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(orbX, orbY, attacking ? 8 : 6, 0, Math.PI * 2);
    g.stroke();

    // Capucha con placas laterales y ribetes metálicos.
    g.strokeStyle = "rgba(173,220,216,.6)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(25, 29); g.lineTo(29, 15); g.lineTo(44, 8);
    g.lineTo(59, 15); g.lineTo(63, 29);
    g.stroke();
    g.fillStyle = "#9bb9b8";
    g.fillRect(25, 43, 5, 7);
    g.fillRect(58, 43, 5, 7);
    return sprite;
  }

  const throwerSprites = [
    createThrowerSprite("idle"),
    createThrowerSprite("walk"),
    createThrowerSprite("attack")
  ];

  function prepareProjectionFrame(width, height) {
    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    const tanHalfFov = Math.tan(FOV / 2);
    projectionFrame = {
      width, height, dirX, dirY, tanHalfFov,
      planeX: -dirY * tanHalfFov,
      planeY: dirX * tanHalfFov,
      focalLength: width / (2 * tanHalfFov)
    };
  }

  function projectObject(x, y) {
    if (!projectionFrame) prepareProjectionFrame(canvas.clientWidth, canvas.clientHeight);
    const camera = projectionFrame;
    const relativeX = x - player.x;
    const relativeY = y - player.y;
    const depth = relativeX * camera.dirX + relativeY * camera.dirY;
    const cameraX = -camera.dirY * relativeX + camera.dirX * relativeY;
    return {
      depth,
      screenX: camera.width * .5 * (1 + cameraX / (depth * camera.tanHalfFov)),
      focalLength: camera.focalLength,
      screenHeight: Math.abs(camera.focalLength / depth),
      screenY: camera.height * .5
    };
  }

  function drawDepthOccludedSprite(sprite, projection, width, left, top, spriteWidth, spriteHeight) {
    const right = left + spriteWidth;
    const startColumn = Math.max(0, Math.floor(left / width * rayCount));
    const endColumn = Math.min(rayCount - 1, Math.floor(right / width * rayCount));
    if (startColumn > endColumn) return false;

    const stripeWidth = width / rayCount;
    let runStart = -1;
    let hasVisiblePixels = false;
    context.save();
    context.beginPath();
    for (let column = startColumn; column <= endColumn + 1; column += 1) {
      const visible = column <= endColumn && projection.depth < zBuffer[column];
      if (visible && runStart < 0) runStart = column;
      if (!visible && runStart >= 0) {
        const clipLeft = Math.max(left, runStart * stripeWidth);
        const clipRight = Math.min(right, column * stripeWidth + 1);
        if (clipRight > clipLeft) {
          context.rect(clipLeft, top, clipRight - clipLeft, spriteHeight);
          hasVisiblePixels = true;
        }
        runStart = -1;
      }
    }
    if (hasVisiblePixels) {
      context.clip();
      context.drawImage(sprite, left, top, spriteWidth, spriteHeight);
    }
    context.restore();
    return hasVisiblePixels;
  }

  function hasLineOfSight(x, y) {
    const dx = x - player.x;
    const dy = y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.01) return true;
    const ray = castRay(dx / distance, dy / distance);
    return distance < ray.distance - 0.12;
  }

  function hasBossLineOfSight() {
    if (!enemy.active) return false;
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.01 || distance > enemy.visionRange) return false;

    // El jefe solo detecta dentro de su cono frontal (aprox. 110 grados).
    const targetAngle = Math.atan2(dy, dx);
    const angleDifference = Math.atan2(
      Math.sin(targetAngle - enemy.angle),
      Math.cos(targetAngle - enemy.angle)
    );
    if (Math.abs(angleDifference) > Math.PI * 0.305) return false;

    // Trazado de rayos desde el jefe hacia el jugador: una pared bloquea la visión.
    const dirX = dx / distance;
    const dirY = dy / distance;
    let mapX = Math.floor(enemy.x);
    let mapY = Math.floor(enemy.y);
    const deltaX = dirX === 0 ? Infinity : Math.abs(1 / dirX);
    const deltaY = dirY === 0 ? Infinity : Math.abs(1 / dirY);
    const stepX = dirX < 0 ? -1 : 1;
    const stepY = dirY < 0 ? -1 : 1;
    let sideX = (dirX < 0 ? enemy.x - mapX : mapX + 1 - enemy.x) * deltaX;
    let sideY = (dirY < 0 ? enemy.y - mapY : mapY + 1 - enemy.y) * deltaY;

    for (let steps = 0; steps < 64; steps += 1) {
      if (sideX < sideY) {
        sideX += deltaX;
        mapX += stepX;
      } else {
        sideY += deltaY;
        mapY += stepY;
      }
      if (getCell(mapX + 0.5, mapY + 0.5) !== "0") return false;
      if (Math.hypot(mapX + 0.5 - enemy.x, mapY + 0.5 - enemy.y) > distance) break;
    }
    return true;
  }

  function getBossLineOfSightState() {
    if (!enemy.active) return "inactive";
    return hasBossLineOfSight() ? "clear" : "blocked";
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
      const visible = drawDepthOccludedSprite(targetSprite, projection, width, left, top, spriteWidth, spriteHeight);

      // Barra de resistencia visible por encima del objetivo.
      if (visible && projection.screenX > 0 && projection.screenX < width) {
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

  function renderEnemyEntity(entity, width, height) {
    if (!entity.active) return;

    const now = performance.now();
    const projection = projectObject(entity.x, entity.y);
    if (projection.depth <= 0.15) return;

    let frame = 0;
    if (entity.mode === "attack") {
      frame = Math.floor(now / 180) % 2 === 0 ? 2 : 0;
    } else if (entity.mode === "chase" || entity.mode === "retreat" || entity.mode === "patrol") {
      frame = Math.floor(now / 230) % 2 === 0 ? 1 : 0;
    }

    const isBoss = entity === enemy;
    const enemySprite = (isBoss ? demonSprites : throwerSprites)[frame];
    const spriteHeight = Math.min(height * 1.3, projection.screenHeight * (isBoss ? 1.18 : 1.14));
    const spriteWidth = spriteHeight * (enemySprite.width / enemySprite.height) * (isBoss ? 1 : .9);
    const bob = entity.mode === "attack" ? 0 : Math.sin(now / (isBoss ? 135 : 165)) * Math.min(3.5, spriteHeight * .025);
    const left = projection.screenX - spriteWidth / 2;
    const top = height / 2 - spriteHeight / 2 + bob;
    const right = left + spriteWidth;
    if (right < 0 || left > width) return;
    const auraSize = Math.min(width * .18, spriteWidth * .72);
    const aura = context.createRadialGradient(projection.screenX, height / 2 + spriteHeight * .31, 2, projection.screenX, height / 2 + spriteHeight * .31, auraSize);
    const auraColor = isBoss ? "255,73,56" : "72,226,217";
    aura.addColorStop(0, "rgba(" + auraColor + ",.25)");
    aura.addColorStop(.5, "rgba(" + auraColor + ",.09)");
    aura.addColorStop(1, "rgba(" + auraColor + ",0)");
    context.fillStyle = aura;
    context.fillRect(projection.screenX - auraSize, height / 2 - spriteHeight * .12, auraSize * 2, spriteHeight * 1.1);
    context.fillStyle = "rgba(0,0,0,.38)";
    context.beginPath();
    context.ellipse(projection.screenX, height / 2 + spriteHeight * .46, spriteWidth * .36, Math.max(2, spriteHeight * .055), 0, 0, Math.PI * 2);
    context.fill();
    const visible = drawDepthOccludedSprite(enemySprite, projection, width, left, top, spriteWidth, spriteHeight);
    if (!visible) return;
    if (entity.hitFlash > 0) {
      const hitGlow = context.createRadialGradient(projection.screenX, height / 2, 1, projection.screenX, height / 2, spriteWidth * .75);
      hitGlow.addColorStop(0, isBoss ? "rgba(255,215,160,.22)" : "rgba(155,255,239,.28)");
      hitGlow.addColorStop(1, isBoss ? "rgba(255,105,70,0)" : "rgba(53,220,217,0)");
      context.fillStyle = hitGlow;
      context.fillRect(projection.screenX - spriteWidth, height / 2 - spriteHeight, spriteWidth * 2, spriteHeight * 2);
    }

    if (projection.screenX > 0 && projection.screenX < width) {
      const barWidth = Math.min(82, spriteWidth * .9);
      const barX = projection.screenX - barWidth / 2;
      const barY = top - 13;
      context.fillStyle = "rgba(5,7,10,.9)";
      context.fillRect(barX, barY, barWidth, 6);
      context.fillStyle = isBoss ? "#f04b3e" : "#45d9d0";
      context.fillRect(barX, barY, barWidth * (entity.health / entity.maxHealth), 6);
      context.fillStyle = "#f3d7d0";
      context.font = "bold 8px Consolas, monospace";
      context.textAlign = "center";
      context.fillText((isBoss ? "JEFE" : "LANZADOR") + " // " + Math.ceil(entity.health) + " HP", projection.screenX, barY - 5);
      if (isBoss) {
        context.fillStyle = "rgba(4,7,12,.88)";
        context.fillRect(projection.screenX - barWidth / 2, barY + 9, barWidth, 3);
        context.fillStyle = "#e3b56e";
        context.fillRect(projection.screenX - barWidth / 2, barY + 9, barWidth * (entity.health / entity.maxHealth), 3);
      }
    }
  }

  function renderEnemy(width, height) {
    for (const foe of activeEnemies()) renderEnemyEntity(foe, width, height);
  }

  function renderMissionObjects(width, height) {
    const drawObject = (position, type, label) => {
      const projection = projectObject(position.x, position.y);
      if (projection.depth <= .2 || projection.screenX < -70 || projection.screenX > width + 70) return;
      const objectColumn = Math.max(0, Math.min(rayCount - 1, Math.floor(projection.screenX / width * rayCount)));
      if (projection.depth >= zBuffer[objectColumn]) return;
      const size = Math.max(14, Math.min(92, projection.screenHeight * (type === "door" ? .48 : .24)));
      const x = projection.screenX;
      const y = type === "door" ? height / 2 : height / 2 + size * .22;
      const pulse = .78 + .22 * Math.sin(performance.now() / 210);
      context.save();
      context.translate(x, y);

      if (type === "door") {
        const glowColor = combat.keyCollected ? "rgba(110,231,190," : "rgba(239,87,75,";
        const halo = context.createRadialGradient(0, 0, size * .1, 0, 0, size * .95);
        halo.addColorStop(0, glowColor + (.28 * pulse).toFixed(2) + ")");
        halo.addColorStop(1, glowColor + "0)");
        context.fillStyle = halo;
        context.fillRect(-size, -size, size * 2, size * 2);
        context.fillStyle = "#05090f";
        context.fillRect(-size * .37, -size * .80, size * .74, size * 1.28);
        context.fillStyle = "#52616e";
        context.fillRect(-size * .41, -size * .84, size * .82, size * .07);
        context.fillStyle = "#1b2732";
        context.fillRect(-size * .31, -size * .72, size * .62, size * 1.08);
        context.fillStyle = "#0c141e";
        context.fillRect(-size * .24, -size * .65, size * .48, size * .96);
        context.strokeStyle = combat.keyCollected ? "#87e6bf" : "#f07967";
        context.lineWidth = Math.max(1, size * .035);
        context.shadowColor = combat.keyCollected ? "#7fe0b2" : "#e9564d";
        context.shadowBlur = size * .18;
        context.strokeRect(-size * .34, -size * .77, size * .68, size * 1.22);
        context.shadowBlur = 0;
        context.fillStyle = combat.keyCollected ? "#8df0c4" : "#ef6656";
        context.fillRect(size * .18, -size * .12, size * .055, size * .12);
        context.fillStyle = "#7b8995";
        for (let yLine = -.58; yLine < .32; yLine += .18) {
          context.fillRect(-size * .21, size * yLine, size * .42, Math.max(1, size * .012));
        }
        context.fillStyle = "rgba(255,255,255,.16)";
        context.fillRect(-size * .30, -size * .70, size * .045, size * .98);
        context.fillStyle = combat.keyCollected ? "#8ce7bd" : "#db8b5e";
        context.fillRect(-size * .45, -size * .86, size * .90, size * .035);
      } else {
        // La llave levita sobre un halo con anillos concéntricos.
        const halo = context.createRadialGradient(0, 0, 1, 0, 0, size * 1.35);
        halo.addColorStop(0, "rgba(255,222,130," + (.46 * pulse).toFixed(2) + ")");
        halo.addColorStop(.42, "rgba(239,180,78,.15)");
        halo.addColorStop(1, "rgba(239,180,78,0)");
        context.fillStyle = halo;
        context.fillRect(-size * 1.5, -size * 1.5, size * 3, size * 3);
        context.strokeStyle = "rgba(255,222,145," + (.72 * pulse).toFixed(2) + ")";
        context.lineWidth = Math.max(1, size * .035);
        context.beginPath();
        context.ellipse(0, size * .24, size * .72, size * .20, 0, 0, Math.PI * 2);
        context.stroke();
        context.rotate(Math.sin(performance.now() / 600) * .08);
        context.shadowColor = "#ffd36c";
        context.shadowBlur = size * .22;
        context.strokeStyle = "#ffe39a";
        context.lineWidth = Math.max(2, size * .10);
        context.beginPath();
        context.arc(-size * .18, -size * .10, size * .25, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = "#f2cb72";
        context.fillRect(size * .05, -size * .20, size * .54, size * .16);
        context.fillRect(size * .39, -size * .19, size * .12, size * .31);
        context.fillRect(size * .23, -size * .04, size * .12, size * .17);
        context.fillStyle = "#fff1bd";
        context.fillRect(-size * .20, -size * .28, size * .12, size * .08);
        context.shadowBlur = 0;
      }

      context.restore();
      context.fillStyle = type === "door" && !combat.keyCollected ? "#ff9d8e" : "#ffe9ae";
      context.font = "bold " + Math.max(8, Math.min(12, size * .17)) + "px Consolas, monospace";
      context.textAlign = "center";
      context.shadowColor = "#000";
      context.shadowBlur = 5;
      context.fillText(label, x, y + size * .92);
      context.shadowBlur = 0;
    };
    if (droppedKeyPosition && !combat.keyCollected) drawObject(droppedKeyPosition, "key", "LLAVE DEL JEFE");
    const exitLabel = combat.keyCollected ? "EXTRACCIÓN DISPONIBLE"
      : droppedKeyPosition ? "RECOGE LA LLAVE DEL JEFE" : "DERROTA AL JEFE";
    drawObject(EXIT_POSITION, "door", exitLabel);
  }

  

  function renderAmbientParticles(width, height) {
    const now = performance.now() / 1000;
    const focalLength = width / (2 * Math.tan(FOV / 2));
    for (const particle of ambientParticles) {
      const driftX = Math.sin(now * particle.speed + particle.phase) * .052;
      const driftY = Math.cos(now * particle.speed * .72 + particle.phase) * .052;
      const projection = projectObject(particle.x + driftX, particle.y + driftY);
      if (projection.depth <= .25 || projection.depth > 8) continue;
      const column = Math.max(0, Math.min(rayCount - 1, Math.floor(projection.screenX / width * rayCount)));
      if (projection.depth >= zBuffer[column]) continue;
      const screenY = height / 2 - focalLength * particle.z / projection.depth;
      if (screenY < 0 || screenY > height * .84) continue;
      const size = Math.max(.7, Math.min(4.8, focalLength * particle.size / (projection.depth * 116)));
      const twinkle = .62 + .38 * Math.sin(now * (particle.spark ? 3.2 : 1.8) + particle.phase);
      const alpha = Math.max(0, (particle.spark ? .28 : .19) * (1 - projection.depth / 8) * twinkle);
      const tint = particle.warm ? "255,174,112" : "164,220,222";

      if (particle.spark) {
        context.save();
        context.strokeStyle = "rgba(" + tint + "," + alpha.toFixed(3) + ")";
        context.lineWidth = Math.max(.65, size * .48);
        context.lineCap = "round";
        context.shadowColor = particle.warm ? "#ff9d62" : "#8ce4e5";
        context.shadowBlur = size * 2.6;
        context.beginPath();
        context.moveTo(projection.screenX - size * 1.7, screenY + size * .9);
        context.lineTo(projection.screenX + size * 1.3, screenY - size * 1.1);
        context.stroke();
        context.restore();
      } else {
        context.fillStyle = "rgba(" + tint + "," + alpha.toFixed(3) + ")";
        context.beginPath();
        context.arc(projection.screenX, screenY, size, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function renderHazards(width, height) {
    const focalLength = width / (2 * Math.tan(FOV / 2));
    const pulse = .82 + .18 * Math.sin(performance.now() / 180);
    for (const hazard of HAZARDS) {
      const dx = hazard.x - player.x;
      const dy = hazard.y - player.y;
      const distance = Math.hypot(dx, dy);
      const relativeAngle = Math.atan2(dy, dx) - player.angle;
      const normalizedAngle = Math.atan2(Math.sin(relativeAngle), Math.cos(relativeAngle));
      if (Math.abs(normalizedAngle) > FOV * .72 || distance < .25) continue;

      const projected = projectObject(hazard.x, hazard.y);
      if (projected.depth <= .2 || projected.screenX < 0 || projected.screenX >= width) continue;
      const hazardColumn = Math.max(0, Math.min(rayCount - 1, Math.floor(projected.screenX / width * rayCount)));
      if (projected.depth >= zBuffer[hazardColumn]) continue;
      const screenY = height / 2 + focalLength * .34 / projected.depth;
      const size = Math.max(6, Math.min(90, focalLength * .60 / projected.depth));
      const glow = context.createRadialGradient(projected.screenX, screenY, 1, projected.screenX, screenY, size);
      glow.addColorStop(0, "rgba(255,91,58," + (.62 * pulse).toFixed(2) + ")");
      glow.addColorStop(.35, "rgba(241,82,49,.20)");
      glow.addColorStop(1, "rgba(255,66,47,0)");
      context.fillStyle = glow;
      context.fillRect(projected.screenX - size, screenY - size * .55, size * 2, size * 1.1);

      context.save();
      context.shadowColor = "#ff684b";
      context.shadowBlur = size * .35;
      context.fillStyle = "rgba(255,143,98," + (.74 * pulse).toFixed(2) + ")";
      context.fillRect(projected.screenX - size * .42, screenY - 2, size * .84, 3);
      context.restore();
      context.strokeStyle = "rgba(255,143,98,.36)";
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(projected.screenX, screenY + size * .14, size * .40, size * .11, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }

  

  function renderMuzzleBloom(width, height) {
    if (combat.muzzleFlash <= 0) return;
    const pulse = Math.min(1, combat.muzzleFlash / .12);
    const centerX = width * .5;
    const centerY = height - Math.min(118, height * .25);
    const radius = Math.min(width * .34, 176) * (.62 + pulse * .38);
    const glow = context.createRadialGradient(centerX, centerY, 1, centerX, centerY, radius);
    glow.addColorStop(0, "rgba(255,235,190," + (.30 * pulse).toFixed(3) + ")");
    glow.addColorStop(.22, "rgba(255,177,99," + (.20 * pulse).toFixed(3) + ")");
    glow.addColorStop(.58, "rgba(236,91,52," + (.08 * pulse).toFixed(3) + ")");
    glow.addColorStop(1, "rgba(236,91,52,0)");
    context.save();
    context.globalCompositeOperation = "screen";
    context.fillStyle = glow;
    context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);
    context.restore();
  }

  function drawWeapon(width, height) {
    const now = performance.now();
    const walkingBob = player.isMoving ? Math.sin(player.walkingPhase) * 4 : Math.sin(now / 520) * .8;
    const recoil = combat.muzzleFlash > 0 ? 13 * Math.min(1, combat.muzzleFlash / .12) : 0;
    const reloadProgress = combat.reloading
      ? Math.min(1, (now - combat.reloadStartedAt) / RELOAD_DURATION)
      : 0;
    const reloadTilt = combat.reloading ? Math.sin(reloadProgress * Math.PI) * .48 : 0;
    const centerX = width / 2 + (player.isMoving ? Math.cos(player.walkingPhase * .5) * 3 : 0);
    const baseY = height + 8 + walkingBob + recoil + reloadProgress * 8;

    context.save();
    context.translate(centerX, baseY);
    context.rotate(reloadTilt);

    // Manos y guantes que sostienen el arma.
    context.fillStyle = "#693a35";
    context.fillRect(-69, -28, 31, 40);
    context.fillRect(38, -28, 31, 40);
    context.fillStyle = "#b46e53";
    context.fillRect(-62, -31, 23, 18);
    context.fillRect(39, -31, 23, 18);
    context.fillStyle = "#34252b";
    context.fillRect(-65, -13, 27, 20);
    context.fillRect(38, -13, 27, 20);

    // Cuerpo de la escopeta/rifle: cañón, carcasa, carril y cargador.
    context.fillStyle = "#090d13";
    context.beginPath();
    context.moveTo(-55, 15); context.lineTo(-47, -55); context.lineTo(-30, -78);
    context.lineTo(30, -78); context.lineTo(47, -55); context.lineTo(55, 15);
    context.closePath(); context.fill();

    context.fillStyle = "#262f3b";
    context.fillRect(-35, -75, 70, 49);
    context.fillStyle = "#485564";
    context.fillRect(-29, -71, 58, 6);
    context.fillStyle = "#151c25";
    context.fillRect(-23, -65, 46, 30);
    context.fillStyle = "#697887";
    context.fillRect(-20, -62, 40, 3);
    context.fillStyle = "#9d493e";
    context.fillRect(-17, -56, 34, 3);

    // Cañón y mira superior.
    context.fillStyle = "#111720";
    context.fillRect(-13, -101, 26, 39);
    context.fillStyle = "#788694";
    context.fillRect(-9, -99, 18, 3);
    context.fillStyle = "#05080d";
    context.fillRect(-7, -95, 14, 27);
    context.fillStyle = "#b4c0c7";
    context.fillRect(-3, -94, 6, 8);
    context.fillStyle = "#202a34";
    context.fillRect(-18, -84, 36, 6);
    context.fillStyle = "#c65a48";
    context.fillRect(-2, -83, 4, 3);

    // Guardamanos y cargador.
    context.fillStyle = "#343d49";
    context.fillRect(-39, -39, 78, 17);
    context.fillStyle = "#687582";
    context.fillRect(-34, -39, 68, 2);
    context.fillStyle = "#161d26";
    context.fillRect(-14, -27, 28, 24);
    context.fillStyle = "#596674";
    context.fillRect(-11, -23, 22, 3);
    context.fillStyle = "#a2a8a5";
    for (let y = -16; y < -4; y += 4) context.fillRect(-8, y, 16, 1);

    // Mira holográfica con cristal, anillos de calibración y pernos laterales.
    context.fillStyle = "#080d13";
    context.fillRect(-19, -112, 38, 13);
    context.fillStyle = "#445666";
    context.fillRect(-16, -110, 32, 2);
    context.fillStyle = "rgba(91,205,216,.28)";
    context.fillRect(-13, -107, 26, 6);
    context.strokeStyle = "rgba(180,231,220,.75)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, -104, 5, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#b6d5d6";
    context.fillRect(-1, -106, 2, 4);
    context.fillRect(-7, -104, 14, 1);

    // Paneles laterales, pernos y estrías del guardamanos.
    context.fillStyle = "#566675";
    context.fillRect(-39, -35, 5, 10);
    context.fillRect(34, -35, 5, 10);
    context.fillStyle = "#101721";
    for (let x = -31; x <= 28; x += 10) context.fillRect(x, -33, 5, 2);
    context.fillStyle = "#9aa8ae";
    for (const x of [-28, -14, 14, 28]) {
      context.beginPath(); context.arc(x, -57, 1.8, 0, Math.PI * 2); context.fill();
    }
    context.fillStyle = "#101820";
    context.fillRect(-13, -20, 26, 18);
    context.fillStyle = "#6e7b82";
    context.fillRect(-10, -17, 20, 2);
    context.fillStyle = "#c7a06a";
    context.fillRect(-4, -14, 8, 2);

    // Marcas de desgaste.
    context.fillRect(-29, -51, 5, 2);
    context.fillRect(23, -47, 4, 2);
    context.fillRect(-4, -34, 8, 2);

    if (combat.muzzleFlash > 0) {
      const pulse = Math.min(1, combat.muzzleFlash / .12);
      const flashSize = 25 + (1 - pulse) * 8;
      context.globalAlpha = pulse;
      context.fillStyle = "rgba(255,157,67,.92)";
      context.beginPath();
      context.moveTo(0, -119);
      context.lineTo(-flashSize * .7, -94);
      context.lineTo(-8, -101);
      context.lineTo(0, -87);
      context.lineTo(8, -101);
      context.lineTo(flashSize * .7, -94);
      context.closePath(); context.fill();
      context.fillStyle = "rgba(255,239,185,.95)";
      context.fillRect(-4, -112, 8, 17);
      context.fillStyle = "rgba(255,180,78,.75)";
      context.fillRect(-18, -102, 5, 3);
      context.fillRect(13, -105, 6, 3);
      context.globalAlpha = 1;
    }

    context.restore();
  }

  function drawThrownProjectiles(width, height) {
    const focalLength = width / (2 * Math.tan(FOV / 2));
    for (const projectile of thrownProjectiles) {
      const projection = projectObject(projectile.x, projectile.y);
      if (projection.depth <= .18 || projection.screenX < -40 || projection.screenX > width + 40) continue;
      const column = Math.max(0, Math.min(rayCount - 1, Math.floor(projection.screenX / width * rayCount)));
      if (projection.depth >= zBuffer[column]) continue;
      const screenY = height / 2 - focalLength * projectile.height / projection.depth;
      const size = Math.max(3, Math.min(22, focalLength * projectile.radius / projection.depth));
      const tail = projectObject(projectile.previousX, projectile.previousY);
      const tailY = height / 2 - focalLength * projectile.height / Math.max(.18, tail.depth);
      context.save();
      context.strokeStyle = "rgba(218,117,73,.65)";
      context.lineWidth = Math.max(1.5, size * .5);
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(tail.screenX, tailY);
      context.lineTo(projection.screenX, screenY);
      context.stroke();
      context.translate(projection.screenX, screenY);
      context.fillStyle = "#76533d";
      context.strokeStyle = "#d9a77b";
      context.lineWidth = Math.max(1, size * .12);
      context.beginPath();
      context.moveTo(0, -size * 1.05);
      context.lineTo(size * .82, -size * .14);
      context.lineTo(size * .42, size * .78);
      context.lineTo(-size * .72, size * .55);
      context.lineTo(-size * .86, -size * .35);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "rgba(255,205,145,.65)";
      context.beginPath();
      context.moveTo(0, -size * .72);
      context.lineTo(size * .30, -size * .12);
      context.lineTo(-size * .30, size * .12);
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function renderScene() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    prepareProjectionFrame(width, height);
    const horizon = height * 0.5;
    drawBackdrop(width, height);

    const directionX = projectionFrame.dirX;
    const directionY = projectionFrame.dirY;
    const planeX = projectionFrame.planeX;
    const planeY = projectionFrame.planeY;
    rayCount = Math.max(144, Math.min(720, Math.ceil(width / 1.35)));
    zBuffer = new Array(rayCount);
    const stripeWidth = width / rayCount;
    const lightingTime = performance.now() / 1000;
    const frameLights = LIGHT_SOURCES.map((light) => ({
      ...light,
      pulse: .91 + .09 * Math.sin(lightingTime * 2.1 + light.phase)
    }));
    context.imageSmoothingEnabled = true;

    for (let ray = 0; ray < rayCount; ray += 1) {
      const cameraX = 2 * ray / rayCount - 1;
      const rayDirX = directionX + planeX * cameraX;
      const rayDirY = directionY + planeY * cameraX;
      const hit = castRay(rayDirX, rayDirY);
      zBuffer[ray] = hit.distance;

      const wallHeight = Math.min(height * 4, height / hit.distance);
      const drawStart = Math.max(0, (height - wallHeight) / 2);
      const drawEnd = Math.min(height, (height + wallHeight) / 2);
      const stripeX = ray * stripeWidth;
      const textureIndex = Math.abs(hit.mapX * 3 + hit.mapY + hit.side) % wallTextures.length;
      const texture = wallTextures[textureIndex];
      let textureX = Math.min(255, Math.floor(hit.wallX * 256));
      if ((hit.side === 0 && rayDirX > 0) || (hit.side === 1 && rayDirY < 0)) textureX = 127 - textureX;

      context.drawImage(
        texture, textureX, 0, 1, 256,
        stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart)
      );

      const darkness = Math.min(.78, .10 + hit.distance * .045 + (hit.side === 1 ? .11 : 0));
      context.fillStyle = "rgba(4,6,10," + darkness.toFixed(3) + ")";
      context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));

      // Iluminación local: cada tramo de pared recibe el tinte de su luminaria cercana.
      const wallWorldX = player.x + rayDirX * hit.distance;
      const wallWorldY = player.y + rayDirY * hit.distance;
      let strongestLight = null;
      let strongestPower = 0;
      for (const light of frameLights) {
        const lightDistance = Math.hypot(wallWorldX - light.x, wallWorldY - light.y);
        const falloff = Math.max(0, 1 - lightDistance / light.radius);
        const power = falloff * falloff * light.intensity * light.pulse;
        if (power > strongestPower) {
          strongestPower = power;
          strongestLight = light;
        }
      }
      if (strongestLight && strongestPower > .025) {
        const [red, green, blue] = strongestLight.color;
        context.fillStyle = "rgba(" + red + "," + green + "," + blue + "," + Math.min(.19, strongestPower * .22).toFixed(3) + ")";
        context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));
      }

      if (wallHeight > 34 && textureX % 32 < 2) {
        context.fillStyle = "rgba(255,190,140,.10)";
        context.fillRect(stripeX, drawStart + wallHeight * .19, stripeWidth + 1, Math.max(1, wallHeight * .012));
        context.fillStyle = "rgba(0,0,0,.12)";
        context.fillRect(stripeX, drawEnd - wallHeight * .12, stripeWidth + 1, Math.max(1, wallHeight * .025));
      }
    }

    renderHazards(width, height);
    renderAmbientParticles(width, height);
    renderMissionObjects(width, height);
    renderTargets(width, height);
    renderEnemy(width, height);
    drawThrownProjectiles(width, height);
    renderMuzzleBloom(width, height);
    drawWeapon(width, height);
    if (combat.defeated) drawDefeatOverlay(width, height);
    if (combat.muzzleFlash > 0) {
      context.fillStyle = "rgba(255,190,105," + Math.min(0.12, combat.muzzleFlash * 0.7) + ")";
      context.fillRect(0, 0, width, height);
    }
    if (combat.damageFlash > 0) {
      const alpha = Math.min(.24, combat.damageFlash * .7);
      const damage = context.createRadialGradient(width/2,height/2,height*.18,width/2,height/2,height*.78);
      damage.addColorStop(0,"rgba(145,15,24,0)");
      damage.addColorStop(1,"rgba(210,34,39,"+alpha+")");
      context.fillStyle = damage;
      context.fillRect(0,0,width,height);
    }
    const edgeLight = context.createRadialGradient(width / 2, height * .48, height * .20, width / 2, height * .48, width * .72);
    edgeLight.addColorStop(0, "rgba(0,0,0,0)");
    edgeLight.addColorStop(.72, "rgba(0,0,0,.04)");
    edgeLight.addColorStop(1, "rgba(0,0,0,.40)");
    context.fillStyle = edgeLight;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "rgba(205,220,230,.025)";
    for (let y = 2; y < height; y += 4) context.fillRect(0, y, width, 1);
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

  function choosePlayerAdvice(state) {
    const hostiles = state.hostiles;
    let title = "PRESIONA AL JEFE";
    let reason = "El jefe sigue activo. Busca una línea de tiro y dispara cuando esté a tu alcance.";
    let limit = "No puede anticipar los movimientos del jefe ni saber si aparecerán refuerzos mientras avanzas.";
    let level = "info";

    if (state.health <= 30) {
      title = "PRIORIZA SOBREVIVIR";
      reason = "Tu salud es crítica. Muévete para evitar los ataques y busca espacio antes de continuar.";
      limit = "No puede predecir cuándo recibirás el próximo ataque ni garantizar que una ruta de escape esté despejada.";
      level = "critical";
    } else if (state.keyCollected) {
      title = "DIRÍGETE A LA SALIDA";
      reason = "Ya tienes la llave. Alcanza la puerta de extracción para completar la misión.";
      limit = "No puede anticipar los movimientos de los enemigos que sigan activos ni garantizar que el camino esté libre.";
      level = "success";
    } else if (state.ammo === 0 && !state.reloading) {
      title = "RECARGA";
      reason = "Tu cargador está vacío. Presiona R o usa el botón RECARGAR antes de volver a disparar.";
      limit = "Solo comprueba cuántas balas tienes; no sabe si los enemigos están a punto de atacarte mientras recargas.";
      level = "warning";
    } else if (state.ammo <= 2 && !state.reloading) {
      title = "ADMINISTRA TU MUNICIÓN";
      reason = "Te quedan pocas balas en el cargador. Recarga en un momento seguro.";
      limit = "No puede saber cuántos disparos necesitarás para derrotar a los enemigos que quedan.";
      level = "warning";
    } else if (hostiles >= 3) {
      title = "EVITA QUEDAR RODEADO";
      reason = "Hay varios hostiles activos. Mantente en movimiento y evita quedarte entre ellos.";
      limit = "Cuenta los enemigos, pero no predice sus movimientos ni puede indicar una ruta completamente segura.";
      level = "warning";
    } else if (!state.bossActive && hostiles > 0) {
      title = "ELIMINA LOS REFUERZOS";
      reason = "El jefe fue derrotado, pero los enemigos que ya invocó siguen activos.";
      limit = "Sabe que quedan enemigos, pero no determina cuál representa el mayor peligro.";
    } else if (state.keyDropped && !state.keyCollected) {
      title = "RECOGE LA LLAVE";
      reason = "El jefe cayó y dejó la llave en el suelo. Acércate a su ubicación para desbloquear la salida.";
      limit = "No evalúa si acercarte a la llave es seguro cuando todavía quedan enemigos activos.";
      level = "success";
    } else if (state.bossActive && !state.hasLineOfSight) {
      title = "BUSCA LÍNEA DE TIRO";
      reason = "Un obstáculo bloquea la visión del jefe. Cambia de posición para poder apuntar.";
      limit = "Solo comprueba si una pared bloquea al jefe; no calcula automáticamente la mejor ruta para conseguir un disparo.";
    }

    return { title, reason, limit, level };
  }

  function updatePlayerAdvice() {
    if (!playerAdviceTitle || !playerAdviceReason || !playerAdviceLimit) return;
    const advice = choosePlayerAdvice({
      health: player.health,
      ammo: combat.ammo,
      reloading: combat.reloading,
      hostiles: activeEnemies().length,
      bossActive: enemy.active,
      keyCollected: combat.keyCollected,
      keyDropped: Boolean(droppedKeyPosition),
      hasLineOfSight: enemy.active && hasLineOfSight(enemy.x, enemy.y)
    });
    playerAdviceTitle.textContent = advice.title;
    playerAdviceReason.textContent = advice.reason;
    playerAdviceLimit.textContent = advice.limit;
    if (playerAdvicePanel) playerAdvicePanel.dataset.level = advice.level;
  }

  function updateAIPanel() {
    updatePlayerAdvice();
    if (!aiMode && !aiAction && !aiDistance && !aiVisibility && !playerReloadInput &&
        !aiHealthValue && !aiHealthMeter && !aiReason && !aiLog) return;
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    const hostiles = activeEnemies().length;
    const hasSight = getBossLineOfSightState() === "clear";
    if (aiMode) {
      aiMode.classList.toggle("is-destroyed", hostiles === 0);
      aiMode.innerHTML = hostiles > 0 ? "<i></i> ACTIVOS · " + hostiles : "<i></i> SIN HOSTILES";
    }
    if (aiAction) aiAction.textContent = enemy.active ? enemy.decision : (hostiles > 0 ? "REFUERZOS ACTIVOS" : "SIN HOSTILES");
    if (aiDistance) aiDistance.textContent = enemy.active ? distance.toFixed(1) + " M" : "—";
    if (aiVisibility) aiVisibility.textContent = enemy.active ? (hasSight ? "DESPEJADA" : "BLOQUEADA") : "—";
    if (playerReloadInput) playerReloadInput.textContent = combat.reloading ? "SÍ · RECARGANDO" : "NO";
    if (aiHealthValue) aiHealthValue.textContent = enemy.active ? Math.ceil(enemy.health) + " / " + enemy.maxHealth : "—";
    if (aiHealthMeter) aiHealthMeter.style.width = enemy.active ? Math.max(0, enemy.health / enemy.maxHealth * 100) + "%" : "0%";
    if (aiReason) aiReason.textContent = enemy.active ? enemy.reason : (hostiles > 0
      ? "El jefe fue neutralizado. Los villanos que ya generó siguen activos, pero no llegarán más."
      : "No hay hostiles activos en este momento.");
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

  function findRetreatGoal(entity = enemy) {
    const startX = Math.floor(entity.x), startY = Math.floor(entity.y);
    const key = (x,y) => x + "," + y;
    const startKey = key(startX,startY);
    const queue = [{x:startX,y:startY,depth:0}];
    const visited = new Set([startKey]);
    const directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let cursor = 0, best = {x:startX,y:startY}, bestScore = -Infinity;
    while (cursor < queue.length) {
      const current = queue[cursor++];
      const away = Math.hypot(current.x + .5 - player.x, current.y + .5 - player.y);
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

  function moveEnemyToward(entity, goal, deltaTime, speed) {
    if (!goal) return;
    const dx = goal.x - entity.x, dy = goal.y - entity.y;
    const distance = Math.hypot(dx, dy);
    if (distance < .045) return;
    const step = Math.min(speed * deltaTime, distance);
    const mx = dx / distance * step, my = dy / distance * step;
    if (canOccupy(entity.x + mx, entity.y)) entity.x += mx;
    if (canOccupy(entity.x, entity.y + my)) entity.y += my;
    entity.angle = Math.atan2(player.y - entity.y, player.x - entity.x);
  }

  function launchThrownProjectile(foe) {
    if (!foe?.active || !gameState.running || combat.defeated) return false;
    const dx = player.x - foe.x;
    const dy = player.y - foe.y;
    const distance = Math.hypot(dx, dy);
    const throwRange = foe.throwRange || 7.2;
    if (distance < 0.35 || distance > throwRange || !hasLineOfSight(foe.x, foe.y)) return false;
    const directionX = dx / distance;
    const directionY = dy / distance;
    const speed = 4.8;
    const startX = foe.x + directionX * .46;
    const startY = foe.y + directionY * .46;
    thrownProjectiles.push({
      x: startX, y: startY, previousX: startX - directionX * .16, previousY: startY - directionY * .16,
      vx: directionX * speed, vy: directionY * speed, damage: foe.attackDamage,
      radius: .14, height: .36, life: 5.2, source: "refuerzo"
    });
    foe.angle = Math.atan2(dy, dx);
    playSound("throw");
    setMessage("UN REFUERZO TE LANZA UN OBJETO", 1.0);
    return true;
  }

  function updateThrownProjectiles(deltaTime) {
    for (let index = thrownProjectiles.length - 1; index >= 0; index -= 1) {
      const projectile = thrownProjectiles[index];
      projectile.life -= deltaTime;
      projectile.previousX = projectile.x;
      projectile.previousY = projectile.y;
      const travel = Math.hypot(projectile.vx, projectile.vy) * deltaTime;
      const steps = Math.max(1, Math.ceil(travel / .075));
      let removeProjectile = projectile.life <= 0;
      for (let step = 0; step < steps && !removeProjectile; step += 1) {
        const nextX = projectile.x + projectile.vx * deltaTime / steps;
        const nextY = projectile.y + projectile.vy * deltaTime / steps;
        if (getCell(nextX, nextY) !== "0") { removeProjectile = true; break; }
        projectile.x = nextX;
        projectile.y = nextY;
        if (Math.hypot(projectile.x - player.x, projectile.y - player.y) <= .34) {
          player.health = Math.max(0, player.health - projectile.damage);
          combat.damageFlash = .42;
          setMessage("OBJETO LANZADO: -" + projectile.damage + " HP", 1.2);
          playSound("damage");
          updateHud();
          removeProjectile = true;
          if (player.health <= 0) finishRun();
        }
      }
      if (removeProjectile) thrownProjectiles.splice(index, 1);
    }
  }

  function updateEnemy(deltaTime) {
    if (!enemy.active || combat.defeated) return;
    enemy.pathTimer -= deltaTime;
    if (enemy.pathTimer <= 0 || !enemy.pathStep || !enemy.defenseGoal ||
        Math.hypot(enemy.x - enemy.defenseGoal.x, enemy.y - enemy.defenseGoal.y) < .35) {
      enemy.defenseGoal = findRetreatGoal(enemy);
      enemy.pathStep = findPathStep(enemy.x, enemy.y, enemy.defenseGoal.x, enemy.defenseGoal.y);
      enemy.pathTimer = .42;
    }
    enemy.mode = "retreat";
    recordEnemyDecision("HUIR", "El jefe evita al jugador y se aleja para ganar tiempo y generar nuevos villanos.");
    moveEnemyToward(enemy, enemy.pathStep || enemy.defenseGoal, deltaTime, 1.45 * enemy.speedMultiplier);
  }

  function updateReinforcement(foe, deltaTime) {
    if (!foe.active || combat.defeated) return;
    foe.attackCooldown = Math.max(0, foe.attackCooldown - deltaTime);
    foe.pathTimer -= deltaTime;
    const distance = Math.hypot(player.x - foe.x, player.y - foe.y);
    const visible = distance <= foe.throwRange && distance >= .35 && hasLineOfSight(foe.x, foe.y);
    if (visible) {
      foe.mode = "attack";
      if (foe.attackCooldown <= 0) {
        const launched = launchThrownProjectile(foe);
        foe.attackCooldown = launched ? foe.attackInterval : .35;
      }
      return;
    }
    foe.mode = "chase";
    if (distance <= 14) {
      if (foe.pathTimer <= 0 || !foe.pathStep) {
        foe.pathStep = findPathStep(foe.x, foe.y, player.x, player.y);
        foe.pathTimer = .42;
      }
      moveEnemyToward(foe, foe.pathStep || player, deltaTime, 1.18 * foe.speedMultiplier);
    }
  }

  function spawnReinforcement() {
    const config = DIFFICULTIES[currentDifficulty] || DIFFICULTIES.operativo;
    if (!enemy.active || activeEnemies().length >= config.maxEnemies) return false;

    const validAroundBoss = (point, minimumBossDistance, maximumBossDistance, minimumPlayerDistance) => {
      const bossDistance = Math.hypot(point.x - enemy.x, point.y - enemy.y);
      return bossDistance >= minimumBossDistance && bossDistance <= maximumBossDistance &&
        !isDirectlyInFrontOfPlayer(point) &&
        Math.hypot(point.x - player.x, point.y - player.y) >= minimumPlayerDistance &&
        Math.hypot(point.x - EXIT_POSITION.x, point.y - EXIT_POSITION.y) > 1.05 &&
        !HAZARDS.some((hazard) => Math.hypot(point.x - hazard.x, point.y - hazard.y) < 1.1) &&
        activeEnemies().every((foe) => Math.hypot(point.x - foe.x, point.y - foe.y) > 1.35);
    };

    const nearby = SPAWN_POINTS.filter((point) => validAroundBoss(point, 1.6, 4.6, 2.8));
    const localFallback = nearby.length ? nearby :
      SPAWN_POINTS.filter((point) => validAroundBoss(point, 1.4, 5.5, 2.0));
    if (!localFallback.length) return false;

    // Recorre las posiciones alrededor del jefe en orden angular; nunca usa puntos lejanos del mapa.
    localFallback.sort((a, b) =>
      Math.atan2(a.y - enemy.y, a.x - enemy.x) - Math.atan2(b.y - enemy.y, b.x - enemy.x)
    );
    const point = localFallback[spawnCursor % localFallback.length];
    spawnCursor += 1;

    const index = combat.totalSpawned + 1;
    const health = config.mobHealth + Math.min(16, Math.floor(index / 4) * 4);
    const attackInterval = config.attackInterval;
    reinforcementEnemies.push({
      x: point.x, y: point.y, health, maxHealth: health, active: true,
      mode: "chase", angle: Math.atan2(player.y - point.y, player.x - point.x),
      attackCooldown: .9, attackDamage: config.attackDamage,
      attackInterval, throwRange: 7.2,
      speedMultiplier: config.speedMultiplier * 0.96,
      pathTimer: 0, pathStep: null, hitFlash: 0
    });
    combat.totalSpawned += 1;
    setMessage("EL JEFE GENERÓ UN LANZADOR · HOSTILES: " + activeEnemies().length, 1.5);
    updateHud();
    return true;
  }

  function updateBossProduction(deltaTime) {
    if (!enemy.active || combat.defeated) {
      combat.spawnClock = 0;
      return false;
    }
    const config = DIFFICULTIES[currentDifficulty] || DIFFICULTIES.operativo;
    if (activeEnemies().length >= config.maxEnemies) return false;
    combat.spawnClock += deltaTime;
    if (combat.spawnClock < config.spawnInterval) return false;
    if (!spawnReinforcement()) return false;
    combat.spawnClock = 0;
    return true;
  }

  function updateMissionObjectives() {
    if (droppedKeyPosition && !combat.keyCollected &&
        Math.hypot(player.x - droppedKeyPosition.x, player.y - droppedKeyPosition.y) <= .62) {
      combat.keyCollected = true;
      combat.score += 150;
      playSound("victory");
      setMessage("LLAVE DEL JEFE RECUPERADA · VE A LA SALIDA", 2.4);
      updateHud();
    }
    const atExit = Math.hypot(player.x - EXIT_POSITION.x, player.y - EXIT_POSITION.y) <= .76;
    if (atExit && combat.keyCollected && !combat.defeated) {
      combat.score += 500;
      finishVictory();
    } else if (atExit && !combat.keyCollected && combat.exitMessageClock <= 0) {
      combat.exitMessageClock = 1.8;
      const objective = droppedKeyPosition ? "RECOGE LA LLAVE QUE DEJÓ EL JEFE" : "DERROTA AL JEFE PARA OBTENER LA LLAVE";
      setMessage("SALIDA BLOQUEADA · " + objective, 1.7);
    }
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
    if (reserveValue) reserveValue.textContent = Number.isFinite(combat.reserve) ? combat.reserve : "∞";
    if (targetsValue) targetsValue.textContent = combat.defeatedEnemies;
    if (keyValue) keyValue.textContent = combat.keyCollected ? "OBTENIDA" : droppedKeyPosition ? "EN SUELO" : "DERROTA AL JEFE";
    if (enemiesValue) enemiesValue.textContent = String(activeEnemies().length).padStart(2, "0");
    if (spawnValue) spawnValue.textContent = "REFUERZOS " + String(combat.totalSpawned).padStart(2, "0");
    if (timeValue) timeValue.textContent = formatElapsedTime(combat.elapsedTime);
    if (scoreValue) scoreValue.textContent = String(combat.score).padStart(5, "0");
    updateBestScore();
    if (reloadState) reloadState.textContent = combat.reloading ? "RECARGANDO..." : "LISTO";
    updatePlayerAdvice();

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
    player.isMoving = magnitude > 0.01;
    if (magnitude > 1) { moveX /= magnitude; moveY /= magnitude; }
    if (player.isMoving) player.walkingPhase += deltaTime * (pressedKeys.has("shift") ? 13 : 9);

    const speed = MOVE_SPEED * (pressedKeys.has("shift") ? 1.45 : 1);
    const stepX = moveX * speed * deltaTime;
    const stepY = moveY * speed * deltaTime;

    const hostiles = activeEnemies();
    if (canOccupy(player.x + stepX, player.y) &&
        hostiles.every((foe) => Math.hypot(player.x + stepX - foe.x, player.y - foe.y) > 0.52)) player.x += stepX;
    if (canOccupy(player.x, player.y + stepY) &&
        hostiles.every((foe) => Math.hypot(player.x - foe.x, player.y + stepY - foe.y) > 0.52)) player.y += stepY;

    updateHazardDamage(deltaTime);
    updateMissionObjectives();
  }

  function updateHazardDamage(deltaTime) {
    const standingOnHazard = HAZARDS.some((hazard) =>
      Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.radius
    );

    if (standingOnHazard && !combat.defeated) {
      combat.hazardDamageClock += deltaTime;
      if (combat.hazardDamageClock >= 0.45) {
        player.health = Math.max(0, player.health - 9);
        combat.damageFlash = .28;
        combat.hazardDamageClock = 0;
        setMessage("ZONA PELIGROSA: -9 HP", 1.1);
        updateHud();
        if (player.health <= 0) finishRun();
      }
    } else {
      combat.hazardDamageClock = 0;
    }
  }

  function findTargetAtCrosshair() {
    const centerDistance = castRay(Math.cos(player.angle), Math.sin(player.angle)).distance;
    let nearest = null, nearestDistance = Infinity;
    const candidates = targets.filter((target) => target.active).map((entity) => ({ type: "target", entity }));
    for (const foe of activeEnemies()) candidates.push({ type: foe === enemy ? "enemy" : "reinforcement", entity: foe });
    for (const candidate of candidates) {
      const target = candidate.entity;
      const dx = target.x - player.x, dy = target.y - player.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared <= .0001 || distanceSquared >= (centerDistance + .05) * (centerDistance + .05) ||
          distanceSquared >= nearestDistance * nearestDistance) continue;
      const distance = Math.sqrt(distanceSquared);
      const forward = dx * Math.cos(player.angle) + dy * Math.sin(player.angle);
      if (forward <= 0) continue;
      const lateral = Math.abs(-dx * Math.sin(player.angle) + dy * Math.cos(player.angle));
      const tolerance = candidate.type === "target" ? .34 : .43;
      if (lateral <= tolerance && hasLineOfSight(target.x, target.y)) {
        nearest = candidate;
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
      setMessage("CARGADOR VACÍO: PRESIONA R PARA RECARGAR");
      playSound("empty");
      return;
    }

    combat.ammo -= 1;
    combat.muzzleFlash = 0.12;
    enemy.hitFlash = 0;
    playSound("shot");
    const target = findTargetAtCrosshair();

    if (target && (target.type === "enemy" || target.type === "reinforcement")) {
      const foe = target.entity;
      foe.hitFlash = .2;
      playSound("hit");
      const shotDamage = foe === enemy ? 8 : 10;
      foe.health = Math.max(0, foe.health - shotDamage);
      if (foe.health === 0) {
        foe.active = false;
        foe.mode = "destroyed";
        combat.defeatedEnemies += 1;
        combat.score += 100;
        combat.spawnClock = 0;
        if (foe === enemy) {
          droppedKeyPosition = { x: foe.x, y: foe.y };
          recordEnemyDecision("ELIMINADO", "El jefe fue neutralizado. Dejó caer la llave de acceso y ya no generará más villanos.");
          setMessage("JEFE ELIMINADO · LLAVE DE ACCESO DESBLOQUEADA", 2.8);
        } else {
          setMessage("REFUERZO ELIMINADO · PRÓXIMO REFUERZO EN ESPERA", 1.6);
        }
      } else {
        setMessage("IMPACTO CONFIRMADO · " + foe.health + " HP");
        if (foe === enemy && foe.health <= 24) recordEnemyDecision("HERIDO", "El jefe mantiene la distancia del jugador y prioriza generar nuevos villanos.");
      }
    } else if (target && target.type==="target") {
      target.entity.health=Math.max(0,target.entity.health-1);
      if (target.entity.health===0) {
        target.entity.active=false; combat.destroyedTargets+=1; combat.score += 50; setMessage("OBJETIVO DE PRÁCTICA DESTRUIDO");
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
    combat.reloading = true;
    playSound("reload");
    combat.reloadStartedAt = performance.now();
    setMessage("RECARGANDO...", RELOAD_DURATION / 1000);
    updateHud();

    combat.reloadTimer = window.setTimeout(() => {
      const needed = MAGAZINE_SIZE - combat.ammo;
      const loaded = needed;
      combat.ammo = Math.min(MAGAZINE_SIZE, combat.ammo + loaded);
      if (Number.isFinite(combat.reserve)) combat.reserve -= loaded;
      combat.reloading = false;
      combat.reloadStartedAt = 0;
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
    const atExit = Math.hypot(player.x - EXIT_POSITION.x, player.y - EXIT_POSITION.y) <= .76;
    if (combat.defeated || !combat.keyCollected || !atExit) return false;
    combat.defeated = true;
    combat.victory = true;
    pressedKeys.clear();
    if (gameOverTitle) gameOverTitle.textContent = "EXTRACCIÓN COMPLETADA";
    if (gameOverCaption) gameOverCaption.textContent = "Llave recuperada y salida desbloqueada. Presiona Enter para otra incursión.";
    if (gameOver) gameOver.hidden = false;
    setMessage("MISIÓN COMPLETADA · EXTRACCIÓN CONFIRMADA"); playSound("victory"); updateHud();
    return true;
  }

  function resetRun() {
    player.x = 1.5;
    player.y = 1.5;
    player.angle = 0;
    player.health = MAX_HEALTH;
    combat.ammo = MAGAZINE_SIZE;
    combat.reserve = Infinity;
    combat.reloading = false;
    combat.muzzleFlash = 0;
    combat.damageFlash = 0;
    combat.reloadStartedAt = 0;
    player.isMoving = false;
    player.walkingPhase = 0;
    enemy.hitFlash = 0;
    combat.hazardDamageClock = 0;
    combat.defeated = false;
    combat.victory = false;
    combat.destroyedTargets = 0;
    combat.score = 0;
    combat.elapsedTime = 0;
    hudClock = 0;
    combat.keyCollected = false;
    droppedKeyPosition = null;
    combat.spawnClock = 0;
    combat.totalSpawned = 0;
    combat.defeatedEnemies = 0;
    combat.exitMessageClock = 0;
    reinforcementEnemies.length = 0;
    thrownProjectiles.length = 0;
    spawnCursor = 0;
    gameState.paused = false;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (pauseButton) { pauseButton.textContent = "PAUSAR"; pauseButton.setAttribute("aria-pressed", "false"); }
    enemy.x=1.5; enemy.y=9.5; enemy.health=enemy.maxHealth; enemy.active=true;
    enemy.mode="retreat"; enemy.angle=Math.PI; enemy.attackCooldown=0; enemy.defenseCooldown=0;
    enemy.defenseTimer=0; enemy.defenseGoal=null; enemy.pathTimer=0; enemy.pathStep=null;
    enemy.patrolIndex=0; enemy.decision="HUIR";
    enemy.reason="El jefe huye del jugador y genera refuerzos para mantenerlo ocupado.";
    aiHistory.splice(0,aiHistory.length,"La incursión se reinició; el jefe vuelve a huir y preparar refuerzos.");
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
    gameState.paused = false;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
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
    gameState.paused = false;
    applyDifficulty(difficultySelect?.value || currentDifficulty);
    resetRun();
    if (pauseOverlay) pauseOverlay.hidden = true;
    pressedKeys.clear();
    updateHud();
    if (!TEST_MODE) {
      resizeCanvas();
      previousFrameTime = performance.now();
      drawMiniMap();
      animationFrame = window.requestAnimationFrame(gameLoop);
    }
  }

  function gameLoop(timestamp) {
    if (!gameState.running) return;
    const deltaTime = Math.min((timestamp - previousFrameTime) / 1000 || 0, 0.05);
    previousFrameTime = timestamp;

    if (gameState.paused) {
      animationFrame = window.requestAnimationFrame(gameLoop);
      return;
    }
    if (!combat.defeated) {
      combat.elapsedTime += deltaTime;
      hudClock += deltaTime;
      if (hudClock >= .1) {
        updateHud();
        hudClock = 0;
      }
      combat.exitMessageClock = Math.max(0, combat.exitMessageClock - deltaTime);
      updatePlayer(deltaTime);
      if (!combat.defeated && !TEST_MODE) {
        updateEnemy(deltaTime);
        updateThrownProjectiles(deltaTime);
        for (const foe of reinforcementEnemies) updateReinforcement(foe, deltaTime);
        updateBossProduction(deltaTime);
      }
    }
    combat.muzzleFlash = Math.max(0, combat.muzzleFlash - deltaTime);
    combat.damageFlash = Math.max(0, combat.damageFlash - deltaTime);
    enemy.hitFlash = Math.max(0, enemy.hitFlash - deltaTime);
    combat.messageTimer = Math.max(0, combat.messageTimer - deltaTime);
    if (!TEST_MODE) {
      renderScene();
      miniMapClock += deltaTime;
      if (miniMapClock >= 0.12) { drawMiniMap(); miniMapClock = 0; }
    }
    animationFrame = window.requestAnimationFrame(gameLoop);
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();

    if (key === "m" && !event.repeat) { toggleSound(); return; }
    if (key === "p" && gameState.screen === "playing" && !event.repeat) {
      togglePause();
      return;
    }
    if (key === "escape" && gameState.screen === "playing") {
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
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
    if (gameState.paused) return;
    pressedKeys.add(key);
  }

  function handleKeyUp(event) {
    pressedKeys.delete(event.key.toLowerCase());
  }

  function handleBlur() {
    pressedKeys.clear();
  }

  function handlePointerDown(event) {
    if (gameState.paused) return;
    if (event.button === 0) {
      event.preventDefault();
      shoot();
    }
  }

  startButton.addEventListener("click", startGame);
  soundToggle?.addEventListener("click", toggleSound);
  difficultySelect?.addEventListener("change", () => applyDifficulty(difficultySelect.value));
  mouseLookButton?.addEventListener("click", requestMouseLook);
  lineOfSightToggle?.addEventListener("click", toggleLineOfSightMode);
  pauseButton?.addEventListener("click", () => togglePause());
  resumeButton?.addEventListener("click", () => togglePause(false));
  pauseMenuButton?.addEventListener("click", returnToMenu);
  document.addEventListener("pointerlockchange", () => {
    mouseLookActive = document.pointerLockElement === canvas;
    if (mouseLookButton) {
      mouseLookButton.textContent = mouseLookActive ? "RATÓN: ACTIVO" : "CAPTURAR RATÓN";
      mouseLookButton.setAttribute("aria-pressed", String(mouseLookActive));
    }
  });
  document.addEventListener("mousemove", (event) => {
    if (mouseLookActive && gameState.running && !gameState.paused) {
      player.angle = (player.angle + event.movementX * MOUSE_SENSITIVITY + Math.PI * 2) % (Math.PI * 2);
      updateHud();
    }
  });
  canvas.addEventListener("pointerdown", handlePointerDown);
  const touchKeyButtons = $("touch-controls");
  if (touchKeyButtons) {
    touchKeyButtons.querySelectorAll("[data-key]").forEach((button) => {
      const key = button.dataset.key;
      const release = () => pressedKeys.delete(key);
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (!gameState.paused && gameState.running) pressedKeys.add(key);
        button.setPointerCapture?.(event.pointerId);
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) => button.addEventListener(name, release));
    });
    touchKeyButtons.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (button.dataset.action === "shoot") shoot();
        if (button.dataset.action === "reload") reloadWeapon();
        if (button.dataset.action === "pause") togglePause();
      });
    });
  }
  window.addEventListener("resize", () => {
    if (gameState.screen === "playing" && !TEST_MODE) resizeCanvas();
  });
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleBlur);
  window.addEventListener("online", updateConnectionStatus);
  window.addEventListener("offline", updateConnectionStatus);
  registerOfflineSupport();

  function getPublicState() {
    return {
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
      difficulty: currentDifficulty,
      paused: gameState.paused,
      score: combat.score,
      bestScore,
      elapsedTime: combat.elapsedTime,
      enemy: {
        x: enemy.x, y: enemy.y, health: enemy.health, maxHealth: enemy.maxHealth, active: enemy.active, mode: enemy.mode,
        decision: enemy.decision, reason: enemy.reason
      },
      targets: targets.map(({ x, y, health, active }) => ({ x, y, health, active })),
      mission: {
        keyCollected: combat.keyCollected,
        keyDropped: Boolean(droppedKeyPosition),
        keyPosition: droppedKeyPosition ? { ...droppedKeyPosition } : null,
        exitLocked: !combat.keyCollected
      },
      enemies: { active: activeEnemies().length, totalSpawned: combat.totalSpawned, defeated: combat.defeatedEnemies },
      reinforcements: reinforcementEnemies.filter((foe) => foe.active).map(({ x, y }) => ({ x, y })),
      thrownProjectiles: thrownProjectiles.map(({ x, y, damage, source }) => ({ x, y, damage, source })),
      lastMessage: combatToast ? combatToast.textContent : ""
    };
  }

  // API de escenarios deterministas disponible exclusivamente en tests.html.
  function configureTestScenario(options = {}) {
    if (!TEST_MODE) throw new Error("El modo de pruebas no está habilitado.");

    const values = {
      playerX: options.playerX ?? 1.5,
      playerY: options.playerY ?? 1.5,
      enemyX: options.enemyX ?? 10.5,
      enemyY: options.enemyY ?? 1.5,
      enemyHealth: options.enemyHealth ?? enemy.maxHealth,
      ammo: options.ammo ?? MAGAZINE_SIZE,
      reserve: options.reserve ?? Infinity,
      reloading: Boolean(options.reloading),
      attackCooldown: options.attackCooldown ?? 1
    };

    for (const [key, value] of Object.entries(values)) {
      if (key !== "reserve" && typeof value === "number" && !Number.isFinite(value)) {
        throw new TypeError("Valor de escenario no válido: " + key);
      }
    }
    if (!canOccupy(values.playerX, values.playerY) || !canOccupy(values.enemyX, values.enemyY)) {
      throw new RangeError("El jugador y el enemigo deben estar en celdas transitables.");
    }
    if (Math.hypot(values.enemyX - values.playerX, values.enemyY - values.playerY) < 0.6) {
      throw new RangeError("El jugador y el enemigo necesitan una distancia mínima de 0,6 m.");
    }
    if (values.enemyHealth < 1 || values.enemyHealth > enemy.maxHealth) {
      throw new RangeError("La salud del enemigo debe estar entre 1 y " + enemy.maxHealth + " HP.");
    }
    if (!Number.isInteger(values.ammo) || values.ammo < 0 || values.ammo > MAGAZINE_SIZE) {
      throw new RangeError("La munición del cargador debe ser un entero entre 0 y " + MAGAZINE_SIZE + ".");
    }
    if (!(values.reserve === Infinity || (Number.isInteger(values.reserve) && values.reserve >= 0))) {
      throw new RangeError("La reserva debe ser ilimitada o un entero igual o mayor que cero.");
    }
    if (typeof values.attackCooldown !== "number" || values.attackCooldown < 0) {
      throw new RangeError("El tiempo de espera del ataque no puede ser negativo.");
    }

    if (!gameState.running) startGame();
    resetRun();

    player.x = values.playerX;
    player.y = values.playerY;
    player.angle = Math.atan2(values.enemyY - values.playerY, values.enemyX - values.playerX);
    enemy.x = values.enemyX;
    enemy.y = values.enemyY;
    enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    enemy.health = values.enemyHealth;
    enemy.active = true;
    enemy.attackCooldown = values.attackCooldown;
    enemy.defenseCooldown = 0;
    enemy.defenseTimer = 0;
    enemy.defenseGoal = null;
    enemy.pathTimer = 0;
    enemy.pathStep = null;
    enemy.decision = "PATRULLANDO";
    enemy.reason = "Escenario de prueba preparado.";
    combat.ammo = values.ammo;
    combat.reserve = values.reserve;
    combat.reloading = values.reloading;
    combat.lastShot = -Infinity;

    updateEnemy(0);
    updateHud();
    updateAIPanel();
    if (!TEST_MODE) renderScene();
    return getPublicState();
  }

  function fireTestShot() {
    if (!TEST_MODE) throw new Error("El modo de pruebas no está habilitado.");
    combat.lastShot = -Infinity;
    shoot();
    return getPublicState();
  }

  const testingApi = TEST_MODE ? {
    configureScenario: configureTestScenario,
    evaluateAdviceForTest: (state) => {
      if (!state || typeof state !== "object") throw new TypeError("Se necesita un escenario de sugerencia.");
      return choosePlayerAdvice(state);
    },
    getBossLineOfSightStateForTest: getBossLineOfSightState,
    setLineOfSightModeForTest: setLineOfSightMode,
    fireTestShot,
    collectKeyForTest: () => {
      if (!droppedKeyPosition) return getPublicState();
      player.x = droppedKeyPosition.x;
      player.y = droppedKeyPosition.y;
      updateMissionObjectives();
      return getPublicState();
    },
    attemptExitForTest: () => { player.x = EXIT_POSITION.x; player.y = EXIT_POSITION.y; updateMissionObjectives(); return getPublicState(); },
    spawnEnemyForTest: () => { spawnReinforcement(); return getPublicState(); },
    advanceBossForTest: (deltaTime) => { updateEnemy(deltaTime); return getPublicState(); },
    spawnThrowerForTest: () => {
      const config = DIFFICULTIES[currentDifficulty] || DIFFICULTIES.operativo;
      const foe = {
        x: player.x + 3, y: player.y, health: config.mobHealth, maxHealth: config.mobHealth,
        active: true, mode: "chase", angle: Math.PI, attackCooldown: 0,
        attackDamage: config.attackDamage, attackInterval: config.attackInterval, throwRange: 7.2,
        speedMultiplier: 1, pathTimer: 0, pathStep: null, hitFlash: 0
      };
      if (!canOccupy(foe.x, foe.y)) throw new RangeError("No hay una celda libre para el refuerzo de prueba.");
      reinforcementEnemies.push(foe);
      return getPublicState();
    },
    advanceReinforcementsForTest: (deltaTime) => {
      for (const foe of reinforcementEnemies) updateReinforcement(foe, deltaTime);
      return getPublicState();
    },
    advanceThrownProjectilesForTest: (deltaTime) => { updateThrownProjectiles(deltaTime); return getPublicState(); },
    advanceBossProductionForTest: (deltaTime) => { updateBossProduction(deltaTime); return getPublicState(); }
  } : {};

  window.DEMON_PROTOCOL = Object.freeze({
    getState: getPublicState,
    ...testingApi,
    setDifficulty: TEST_MODE ? (id) => { const config = applyDifficulty(id); resetRun(); return { id: currentDifficulty, ...config }; } : undefined,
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
