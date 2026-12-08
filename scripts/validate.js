"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const checks = [];
function check(name, condition, detail = "") {
  checks.push({ name, passed: Boolean(condition), detail });
}

const game = read("game.js");
const main = read("index.html");
const testPage = read("tests.html");
const testSuite = read("tests.js");
const manifest = JSON.parse(read("manifest.webmanifest"));
const serviceWorker = read("sw.js");

const referencedIds = [...new Set([...game.matchAll(/\$\("([^"]+)"\)/g)].map((match) => match[1]))];
const coreMainIds = ["menu-screen", "game-screen", "start-button", "game-canvas", "difficulty-select",
  "mini-map", "health-value", "ammo-value", "reserve-value", "key-value", "enemies-value",
  "reload-state", "pause-button", "touch-controls", "game-over", "player-advice-limit", "line-of-sight-toggle"];
const missingMainIds = coreMainIds.filter((id) => !main.includes(`id="${id}"`));
const missingTestIds = referencedIds.filter((id) => !testPage.includes(`id="${id}"`));
const fixedTestCount = (testSuite.match(/check\("/g) || []).length;
const adviceCaseCount = (testSuite.match(/\{ id: \d+, name: "/g) || []).length;
const testCount = fixedTestCount + adviceCaseCount;
const shellFilesMatch = serviceWorker.match(/const APP_SHELL = \[([\s\S]*?)\];/);
const shellFiles = shellFilesMatch ? [...shellFilesMatch[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]) : [];
const missingShellFiles = shellFiles.filter((file) => {
  // Los recursos precargados pueden llevar query strings para invalidar la caché.
  const localPath = file.split("?")[0].split("#")[0];
  const absolute = path.resolve(root, localPath);
  return !fs.existsSync(absolute);
});

check("Main HTML exists", fs.existsSync(path.join(root, "index.html")));
check("All game IDs exist in main HTML", missingMainIds.length === 0, missingMainIds.join(", "));
check("All game IDs exist in test fixture", missingTestIds.length === 0, missingTestIds.join(", "));
check("Main page contains only the game", !main.includes("class=\"ai-panel\"") && !main.includes("class=\"project-status\"") && !main.includes("<footer") && !main.includes("LABORATORIO 5 / PROYECTO 3"));
check("Forty-six tests are registered", testCount === 46, "Detected: " + testCount);
check("Ten contextual advice cases are registered", adviceCaseCount === 10, "Detected: " + adviceCaseCount);
check("Test page button matches test count", testPage.includes("EJECUTAR LAS 46 PRUEBAS"));
check("Project 3 evaluation compares against a fixed baseline", testSuite.includes('const fixedBaseline = "PRESIONA AL JEFE"') && testPage.includes("EVALUAR LAS 10 SITUACIONES"));
check("Project 3 evaluates player advice with the shared rule function", game.includes("function choosePlayerAdvice(state)") && game.includes("evaluateAdviceForTest: (state) =>"));
check("Advice panel displays a per-recommendation limit", main.includes('id="player-advice-limit"') && game.includes("playerAdviceLimit.textContent = advice.limit;"));
check("Boss line-of-sight mode draws a color-coded map line", main.includes('id="line-of-sight-toggle"') && game.includes("if (lineOfSightMode && enemy.active)") && game.includes('sightState === "clear" ? "#55e6a5" : "#ff5964"'));
check("Line-of-sight tests cover clear and blocked paths", testSuite.includes('getBossLineOfSightStateForTest() === "clear"') && testSuite.includes('getBossLineOfSightStateForTest() === "blocked"'));
check("Standard boss is durable", game.includes("enemyHealth: 260") && game.includes("const shotDamage = foe === enemy ? 8 : 10;"));
check("Only key plus exit can trigger victory", game.includes("!combat.keyCollected || !atExit") && (game.match(/finishVictory\(\);/g) || []).length === 1);
check("Key and exit mission is implemented", game.includes("droppedKeyPosition") && game.includes("EXIT_POSITION") && game.includes("SALIDA BLOQUEADA"));
check("Continuous reinforcements are implemented", game.includes("function spawnReinforcement") && game.includes("spawnInterval") && game.includes("maxEnemies"));
check("Infinite reserve with magazine reload", game.includes("reserve: Infinity") &&
  game.includes('reserveValue.textContent = Number.isFinite(combat.reserve) ? combat.reserve : "∞";') &&
  game.includes("if (Number.isFinite(combat.reserve)) combat.reserve -= loaded;"));
check("Villains spawn only around the boss", game.includes("function isDirectlyInFrontOfPlayer") &&
  game.includes("const validAroundBoss =") && game.includes("validAroundBoss(point, 1.6, 4.6, 2.8)") &&
  game.includes("validAroundBoss(point, 1.4, 5.5, 2.0)") && !game.includes("SPAWN_POINTS.filter((point) => validSpawn(point, 4.2)"));
check("Key only drops after boss defeat", game.includes("droppedKeyPosition = { x: foe.x, y: foe.y }") &&
  game.includes("if (droppedKeyPosition && !combat.keyCollected") && !game.includes("KEY_POSITION") &&
  game.includes("keyDropped: Boolean(droppedKeyPosition)"));
check("Boss flees and reinforcements throw projectiles", game.includes('recordEnemyDecision("HUIR"') &&
  game.includes("function launchThrownProjectile") && game.includes("function updateThrownProjectiles") &&
  game.includes("function drawThrownProjectiles") && game.includes("function updateBossProduction"));
check("Boss defeat blocks future reinforcements", game.includes("if (!enemy.active || activeEnemies().length >= config.maxEnemies) return false;") &&
  game.includes("if (!enemy.active || combat.defeated)"));
check("Villains spawn faster with a higher active cap", game.includes("spawnInterval: 8, maxEnemies: 3") &&
  game.includes("spawnInterval: 5, maxEnemies: 4") &&
  game.includes("spawnInterval: 3, maxEnemies: 5") && game.includes("combat.spawnClock = 0;"));
check("Enemy sprites use a single depth-clipped draw", game.includes("function drawDepthOccludedSprite") &&
  game.includes("drawDepthOccludedSprite(enemySprite") && game.includes("drawDepthOccludedSprite(targetSprite") &&
  !game.includes("context.filter = \"brightness(1.8) saturate(1.3)\""));
check("Camera projection is cached per frame", game.includes("function prepareProjectionFrame") &&
  game.includes("prepareProjectionFrame(width, height);") && game.includes("const camera = projectionFrame;"));
check("Render resolution is bounded for performance", game.includes("Math.min(window.devicePixelRatio || 1, 1.5)") &&
  game.includes("Math.min(720, Math.ceil(width / 1.35))"));
check("HUD writes and unused AI calculations are throttled", game.includes("hudClock >= .1") &&
  game.includes("if (!aiMode && !aiAction"));
check("High-resolution wall materials are used", game.includes("texture.width = 256") && game.includes("texture.height = 256") && game.includes("texture, textureX, 0, 1, 256"));
check("Wall materials include native microdetails", game.includes("g.setTransform(1, 0, 0, 1, 0, 0)") && game.includes("PRESSURE SEALED"));
check("Floor grid follows world perspective", game.includes("function drawPerspectiveFloor") && game.includes("projectFloorPoint") && game.includes("drawGridFamily(\"x\", 4"));
check("Raycasting uses sharper antialiased sampling", game.includes("Math.min(720, Math.ceil(width / 1.35))") && game.includes("context.imageSmoothingEnabled = true"));
check("Ceiling lights add soft volumetric shafts", game.includes("const beam = context.createLinearGradient") && game.includes("rgba(105,190,205,.10)"));
check("Ambient particles and lighting are rendered", game.includes("function renderAmbientParticles") && game.includes("function renderHazards"));
check("Boss and ranged minions have distinct sprite designs", game.includes("function createDemonSprite") &&
  game.includes("function createThrowerSprite") && game.includes("const throwerSprites =") &&
  game.includes("(isBoss ? demonSprites : throwerSprites)[frame]") &&
  game.includes('const auraColor = isBoss ? "255,73,56" : "72,226,217";'));
check("Demon and weapon sprites have added detail", game.includes("sprite.width = 128") && game.includes("sprite.height = 160") && game.includes("Mira holográfica"));
check("PWA manifest is valid", manifest.name === "DEMON PROTOCOL" && manifest.start_url === "./index.html");
check("Weapon magazine capacity is 16 rounds", game.includes("const MAGAZINE_SIZE = 16;") && main.includes(">16</span>") && testSuite.includes("state.combat.ammo === 16"));
check("Service worker precache files exist", shellFiles.length >= 8 && missingShellFiles.length === 0, missingShellFiles.join(", "));
check("Service worker is registered", game.includes('navigator.serviceWorker.register("./sw.js")'));
check("No remote scripts are required", !/<script\b[^>]*\bsrc=["']https?:\/\//i.test(main));
check("Offline cache handles navigation", serviceWorker.includes('request.mode === "navigate"') && serviceWorker.includes('caches.match("./index.html")'));

for (const result of checks) {
  const status = result.passed ? "PASS" : "FAIL";
  process.stdout.write(status + "  " + result.name + (result.detail ? " — " + result.detail : "") + "\n");
}

const failed = checks.filter((result) => !result.passed);
process.stdout.write("\n" + (checks.length - failed.length) + "/" + checks.length + " checks passed.\n");
if (failed.length) process.exitCode = 1;
