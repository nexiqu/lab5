/* DEMON PROTOCOL — Parte 2: perspectiva FPS y movimiento.
   Renderizado 2.5D mediante raycasting sobre un mapa de celdas.
   El combate y el oponente controlado por reglas se implementarán después. */

"use strict";

(() => {
  const menuScreen = document.getElementById("menu-screen");
  const gameScreen = document.getElementById("game-screen");
  const startButton = document.getElementById("start-button");
  const canvas = document.getElementById("game-canvas");
  const xReadout = document.getElementById("player-x");
  const yReadout = document.getElementById("player-y");
  const angleReadout = document.getElementById("player-angle");

  if (!menuScreen || !gameScreen || !startButton || !canvas) {
    console.error("DEMON PROTOCOL: faltan elementos necesarios de la interfaz.");
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    console.error("DEMON PROTOCOL: el navegador no pudo inicializar Canvas 2D.");
    return;
  }

  // 0 = espacio libre; 1 = pared. El mapa está cerrado para evitar salir del escenario.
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

  const player = {
    x: 1.5,
    y: 1.5,
    angle: 0
  };

  const gameState = {
    screen: "menu",
    running: false,
    position: { x: player.x, y: player.y },
    angle: player.angle
  };

  const pressedKeys = new Set();
  let animationFrame = null;
  let previousFrameTime = 0;

  function getCell(x, y) {
    const mapX = Math.floor(x);
    const mapY = Math.floor(y);
    if (mapY < 0 || mapY >= WORLD_MAP.length || mapX < 0 || mapX >= WORLD_MAP[0].length) {
      return "1";
    }
    return WORLD_MAP[mapY][mapX];
  }

  function isSolid(x, y) {
    return getCell(x, y) !== "0";
  }

  function canOccupy(x, y) {
    const r = PLAYER_RADIUS;
    return !isSolid(x - r, y - r) &&
      !isSolid(x + r, y - r) &&
      !isSolid(x - r, y + r) &&
      !isSolid(x + r, y + r);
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

    let distance;
    if (side === 0) {
      distance = (mapX - player.x + (1 - stepX) / 2) / (rayDirX || 0.000001);
    } else {
      distance = (mapY - player.y + (1 - stepY) / 2) / (rayDirY || 0.000001);
    }

    distance = Math.max(0.001, distance);

    let wallX = side === 0
      ? player.y + distance * rayDirY
      : player.x + distance * rayDirX;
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

    // Rejilla de suelo en perspectiva para reforzar la profundidad del pasillo.
    context.save();
    context.strokeStyle = "rgba(214, 91, 72, 0.12)";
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
    context.restore();

    context.fillStyle = "rgba(240, 75, 62, 0.12)";
    context.fillRect(0, Math.floor(horizon), width, 1);
  }

  function wallColor(distance, side, wallX, mapX, mapY) {
    const base = ((mapX + mapY) % 3 === 0) ? [116, 57, 50] : [91, 91, 101];
    const brightness = Math.max(0.22, 1 - distance / 13) * (side === 1 ? 0.72 : 1);
    const textureShade = Math.floor(wallX * 8) % 2 === 0 ? 1 : 0.88;
    return base.map(value => Math.max(0, Math.min(255, Math.floor(value * brightness * textureShade))));
  }

  function renderScene() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    drawBackdrop(width, height);

    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const planeScale = Math.tan(FOV / 2);
    const planeX = -directionY * planeScale;
    const planeY = directionX * planeScale;
    const rayCount = Math.max(120, Math.min(620, Math.ceil(width / 1.65)));
    const stripeWidth = width / rayCount;

    context.imageSmoothingEnabled = false;

    for (let ray = 0; ray < rayCount; ray += 1) {
      const cameraX = 2 * ray / rayCount - 1;
      const rayDirX = directionX + planeX * cameraX;
      const rayDirY = directionY + planeY * cameraX;
      const hit = castRay(rayDirX, rayDirY);

      const wallHeight = Math.min(height * 4, height / hit.distance);
      const drawStart = Math.max(0, (height - wallHeight) / 2);
      const drawEnd = Math.min(height, (height + wallHeight) / 2);
      const color = wallColor(hit.distance, hit.side, hit.wallX, hit.mapX, hit.mapY);
      const stripeX = ray * stripeWidth;

      context.fillStyle = "rgb(" + color[0] + "," + color[1] + "," + color[2] + ")";
      context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));

      // Juntas y marcas verticales sencillas: textura procedural, sin imágenes externas.
      if (Math.floor(hit.wallX * 8) % 2 === 0) {
        context.fillStyle = "rgba(12, 13, 18, 0.18)";
        context.fillRect(stripeX, drawStart, stripeWidth + 1, Math.max(1, drawEnd - drawStart));
      }

      if (wallHeight > 34) {
        context.fillStyle = "rgba(8, 9, 13, 0.22)";
        const jointY = drawStart + wallHeight * 0.48;
        context.fillRect(stripeX, jointY, stripeWidth + 1, Math.max(1, wallHeight * 0.012));
      }

      if (hit.wallX < 0.035 || hit.wallX > 0.965) {
        context.fillStyle = "rgba(255, 190, 160, 0.12)";
        context.fillRect(stripeX, drawStart, Math.max(1, stripeWidth * 0.35), drawEnd - drawStart);
      }
    }

    // Suave resplandor cálido en el centro del campo visual.
    const glow = context.createRadialGradient(width / 2, height * 0.52, 5, width / 2, height * 0.52, width * 0.47);
    glow.addColorStop(0, "rgba(221, 77, 59, 0.055)");
    glow.addColorStop(1, "rgba(221, 77, 59, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }

  function updateHud() {
    if (xReadout) xReadout.textContent = player.x.toFixed(1);
    if (yReadout) yReadout.textContent = player.y.toFixed(1);
    if (angleReadout) {
      const degrees = ((player.angle * 180 / Math.PI) % 360 + 360) % 360;
      angleReadout.textContent = Math.round(degrees) + "°";
    }
    gameState.position = { x: player.x, y: player.y };
    gameState.angle = player.angle;
  }

  function updatePlayer(deltaTime) {
    const forward = (pressedKeys.has("w") || pressedKeys.has("arrowup") ? 1 : 0) -
      (pressedKeys.has("s") || pressedKeys.has("arrowdown") ? 1 : 0);
    const strafe = (pressedKeys.has("d") ? 1 : 0) - (pressedKeys.has("a") ? 1 : 0);
    const turn = (pressedKeys.has("arrowright") ? 1 : 0) - (pressedKeys.has("arrowleft") ? 1 : 0);

    player.angle += turn * TURN_SPEED * deltaTime;
    if (player.angle > Math.PI * 2) player.angle -= Math.PI * 2;
    if (player.angle < 0) player.angle += Math.PI * 2;

    let moveX = Math.cos(player.angle) * forward - Math.sin(player.angle) * strafe;
    let moveY = Math.sin(player.angle) * forward + Math.cos(player.angle) * strafe;
    const magnitude = Math.hypot(moveX, moveY);

    if (magnitude > 1) {
      moveX /= magnitude;
      moveY /= magnitude;
    }

    const sprint = pressedKeys.has("shift");
    const speed = MOVE_SPEED * (sprint ? 1.45 : 1);
    const stepX = moveX * speed * deltaTime;
    const stepY = moveY * speed * deltaTime;

    // Separar ejes permite deslizar por las paredes sin atravesarlas.
    if (canOccupy(player.x + stepX, player.y)) player.x += stepX;
    if (canOccupy(player.x, player.y + stepY)) player.y += stepY;

    updateHud();
  }

  function gameLoop(timestamp) {
    if (!gameState.running) return;

    const deltaTime = Math.min((timestamp - previousFrameTime) / 1000 || 0, 0.05);
    previousFrameTime = timestamp;

    updatePlayer(deltaTime);
    renderScene();

    animationFrame = window.requestAnimationFrame(gameLoop);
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

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();

    if (key === "escape" && gameState.screen === "playing") {
      returnToMenu();
      return;
    }

    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }

    pressedKeys.add(key);
  }

  function handleKeyUp(event) {
    pressedKeys.delete(event.key.toLowerCase());
  }

  function handleBlur() {
    pressedKeys.clear();
  }

  startButton.addEventListener("click", startGame);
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
      player: { x: player.x, y: player.y, angle: player.angle }
    }),
    start: startGame,
    returnToMenu
  });
})();
