/* DEMON PROTOCOL — Parte 1: estructura inicial.
   Esta etapa prepara la pantalla, el Canvas y el estado del prototipo.
   El movimiento, el combate y la IA se implementarán en etapas posteriores. */

"use strict";

(() => {
  const menuScreen = document.getElementById("menu-screen");
  const gameScreen = document.getElementById("game-screen");
  const startButton = document.getElementById("start-button");
  const canvas = document.getElementById("game-canvas");

  if (!menuScreen || !gameScreen || !startButton || !canvas) {
    console.error("DEMON PROTOCOL: no se encontraron todos los elementos necesarios.");
    return;
  }

  const context = canvas.getContext("2d");

  if (!context) {
    console.error("DEMON PROTOCOL: el navegador no pudo inicializar Canvas 2D.");
    return;
  }

  const gameState = {
    screen: "menu",
    running: false,
    animationFrame: null
  };

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(bounds.width * pixelRatio));
    canvas.height = Math.max(1, Math.floor(bounds.height * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    drawArenaPreview();
  }

  function drawArenaPreview() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (!width || !height) return;

    context.clearRect(0, 0, width, height);

    // Fondo de la arena: cielo y suelo separados por el horizonte.
    const background = context.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#171b25");
    background.addColorStop(0.49, "#27232a");
    background.addColorStop(0.5, "#18171d");
    background.addColorStop(1, "#080b11");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const horizonY = height * 0.5;
    const centerX = width * 0.5;

    // Líneas de perspectiva decorativas. No representan todavía un mapa 3D.
    context.strokeStyle = "rgba(202, 89, 74, 0.22)";
    context.lineWidth = 1;
    context.beginPath();

    for (let i = -7; i <= 7; i += 1) {
      context.moveTo(centerX, horizonY);
      context.lineTo(centerX + i * width * 0.19, height);
    }

    for (let i = 1; i <= 8; i += 1) {
      const progress = i / 8;
      const y = horizonY + (height - horizonY) * Math.pow(progress, 1.75);
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();

    // Silueta geométrica de un pasillo para establecer la dirección artística.
    context.strokeStyle = "rgba(194, 199, 210, 0.15)";
    context.beginPath();
    context.moveTo(width * 0.12, height);
    context.lineTo(width * 0.39, horizonY);
    context.lineTo(width * 0.61, horizonY);
    context.lineTo(width * 0.88, height);
    context.stroke();

    // Luz tenue en el punto de fuga.
    const glow = context.createRadialGradient(centerX, horizonY, 2, centerX, horizonY, width * 0.3);
    glow.addColorStop(0, "rgba(220, 75, 56, 0.17)");
    glow.addColorStop(1, "rgba(220, 75, 56, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }

  function showGameScreen() {
    if (gameState.screen !== "menu") return;

    gameState.screen = "prototype";
    gameState.running = true;
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    resizeCanvas();
  }

  function showMenuScreen() {
    gameState.running = false;
    gameState.screen = "menu";
    gameScreen.hidden = true;
    menuScreen.hidden = false;
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && gameState.screen === "prototype") {
      showMenuScreen();
    }
  }

  startButton.addEventListener("click", showGameScreen);
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);

  // Dibujo inicial del lienzo. Se vuelve a ajustar al entrar en la arena.
  resizeCanvas();

  // Exposición mínima para facilitar pruebas manuales desde la consola del navegador.
  window.DEMON_PROTOCOL = Object.freeze({
    getState: () => ({ ...gameState }),
    start: showGameScreen,
    returnToMenu: showMenuScreen
  });
})();
