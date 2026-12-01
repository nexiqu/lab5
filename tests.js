(() => {
  "use strict";

  const runButton = document.getElementById("run-tests");
  const summary = document.getElementById("summary");
  const resultsList = document.getElementById("results");
  const api = window.DEMON_PROTOCOL;

  function addResult(name, passed, detail) {
    const item = document.createElement("li");
    item.className = passed ? "pass" : "fail";
    const title = document.createElement("div");
    title.className = "result-title";
    const nameText = document.createElement("span");
    nameText.textContent = name;
    const status = document.createElement("span");
    status.className = passed ? "pass-label" : "fail-label";
    status.textContent = passed ? "APROBADA" : "FALLIDA";
    title.append(nameText, status);
    const description = document.createElement("div");
    description.className = "result-detail";
    description.textContent = detail;
    item.append(title, description);
    resultsList.appendChild(item);
    return passed;
  }

  const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

  async function runSuite() {
    if (!api || typeof api.configureScenario !== "function" || typeof api.fireTestShot !== "function") {
      summary.textContent = "No se pudo iniciar el motor de pruebas. Abre tests.html directamente.";
      return;
    }

    runButton.disabled = true;
    resultsList.replaceChildren();
    summary.textContent = "Ejecutando pruebas…";
    let passed = 0;
    let total = 0;

    const check = (name, condition, detail) => {
      total += 1;
      if (addResult(name, Boolean(condition), detail)) passed += 1;
    };

    try {
      let state = api.configureScenario();
      check("1. Entrada y sugerencia visibles", state.enemy.decision === "HUIR" &&
        document.getElementById("ai-distance").textContent === "9.0 M" &&
        document.getElementById("ai-visibility").textContent === "DESPEJADA" &&
        document.getElementById("player-reload-input").textContent === "NO",
        "El panel muestra la entrada (distancia, visibilidad y recarga) y la sugerencia HUIR.");
      check("2. El jefe huye incluso fuera de detección", state.enemy.decision === "HUIR",
        "El jefe no persigue ni patrulla: conserva su comportamiento evasivo aunque no vea al jugador.");

      state = api.configureScenario({ playerX: 6.7, playerY: 1.5 });
      check("3. El jefe no ataca al detectar al jugador", state.enemy.decision === "HUIR",
        "Incluso con línea de visión, el jefe se aleja y deja el ataque a los villanos.");

      const beforeReload = api.configureScenario({ playerX: 6.7, reloading: false });
      const duringReload = api.configureScenario({ playerX: 6.7, reloading: true });
      check("4. La huida no depende de la recarga", beforeReload.enemy.decision === "HUIR" &&
        duringReload.enemy.decision === "HUIR",
        "El jefe mantiene su objetivo de escapar tanto si el jugador está recargando como si no.");

      state = api.configureScenario({ playerX: 8.5, enemyHealth: 24 });
      check("5. El jefe siempre prioriza escapar", state.enemy.decision === "HUIR",
        "Aunque tenga poca salud y el jugador esté visible, su regla principal sigue siendo huir.");

      state = api.configureScenario({ playerX: 7.5, ammo: 0 });
      api.fireTestShot();
      state = api.getState();
      check("6. Disparo inválido sin munición", state.combat.ammo === 0 &&
        state.enemy.health === 260 && state.lastMessage.includes("CARGADOR VACÍO"),
        "El cargador sigue en cero, el enemigo no recibe daño y aparece el aviso correspondiente.");

      state = api.configureScenario({ playerX: 7.5, ammo: 1 });
      api.fireTestShot();
      state = api.getState();
      check("7. Disparo válido", state.combat.ammo === 0 && state.enemy.health === 252,
        "Un disparo centrado consume una bala y resta 8 HP al jefe.");

      const first = api.configureScenario({ playerX: 8.5, enemyHealth: 60 });
      const repeated = api.configureScenario({ playerX: 8.5, enemyHealth: 60 });
      check("8. Repetición determinista", first.enemy.decision === repeated.enemy.decision &&
        first.enemy.reason === repeated.enemy.reason,
        "Al restaurar exactamente el mismo escenario, se repiten la decisión y su explicación.");

      api.configureScenario({ playerX: 7.5, ammo: 7, reserve: Infinity });
      api.reload();
      await wait(1120);
      state = api.getState();
      check("9. Recarga con reserva infinita", state.combat.ammo === 8 && state.combat.reserve === Infinity &&
        state.combat.reloading === false,
        "Tras 1,05 s, el cargador vuelve a 8 y la reserva sigue siendo ilimitada.");

      const cadet = api.setDifficulty("cadete");
      const nightmare = api.setDifficulty("pesadilla");
      const standard = api.setDifficulty("operativo");
      check("10. Dificultades configurables", cadet.enemyHealth < standard.enemyHealth &&
        nightmare.enemyHealth > standard.enemyHealth &&
        nightmare.attackDamage > standard.attackDamage,
        "Cadete reduce la resistencia y el daño; Pesadilla los aumenta.");
      check("11. Recuperación del modo estándar", standard.enemyHealth === 260 &&
        api.getState().enemy.maxHealth === 260,
        "La dificultad Operativo restaura los parámetros equilibrados.");

      state = api.configureScenario({ playerX: 7.5, enemyHealth: 8, ammo: 1 });
      api.fireTestShot();
      state = api.getState();
      check("12. Eliminar al hostil no completa la misión", state.combat.victory === false &&
        state.combat.defeated === false && state.score === 100 && state.enemy.active === false &&
        state.enemies.defeated === 1,
        "Neutralizar al jefe suma 100 puntos, pero la misión sigue y la salida requiere la llave.");

      let invalidScenarioRejected = false;
      try { api.configureScenario({ playerX: NaN }); }
      catch (error) { invalidScenarioRejected = error instanceof TypeError; }
      check("13. Rechazo de escenario inválido", invalidScenarioRejected,
        "Una coordenada no finita se rechaza antes de modificar el estado de la partida.");

      const unknownDifficulty = api.setDifficulty("dificultad-inexistente");
      check("14. Recuperación ante dificultad desconocida", unknownDifficulty.id === "operativo" &&
        unknownDifficulty.enemyHealth === 260,
        "Una opción de dificultad no reconocida vuelve al modo Operativo sin romper la simulación.");

      api.configureScenario();
      state = api.collectKeyForTest();
      check("15. Recoger la llave de acceso", state.mission.keyCollected === true && state.score >= 150,
        "Al llegar al punto de la llave, queda registrada y suma 150 puntos.");

      api.configureScenario();
      state = api.attemptExitForTest();
      check("16. La salida permanece bloqueada sin llave", state.mission.exitLocked === true &&
        state.combat.victory === false && state.lastMessage.includes("SALIDA BLOQUEADA"),
        "Llegar a la puerta sin la llave no permite completar la misión.");

      api.configureScenario();
      api.collectKeyForTest();
      state = api.attemptExitForTest();
      check("17. Extraerse con la llave", state.mission.keyCollected === true &&
        state.combat.victory === true && state.combat.defeated === true,
        "La victoria sólo se activa al recuperar la llave y alcanzar la puerta de salida.");

      api.configureScenario();
      state = api.spawnEnemyForTest();
      check("18. Llegada de refuerzos", state.enemies.active === 2 && state.enemies.totalSpawned === 1,
        "El sistema incorpora otro demonio mientras el hostil inicial sigue activo.");

      api.setDifficulty("operativo");
      state = api.configureScenario({ playerX: 7.5, ammo: 1 });
      state = api.fireTestShot();
      check("19. Jefe resistente y victoria por extracción", state.enemy.maxHealth === 260 &&
        state.enemy.health === 252 && state.enemy.active === true &&
        state.combat.victory === false && state.mission.exitLocked === true,
        "En Operativo el jefe comienza con 260 HP y recibe 8 de daño por disparo. Un impacto no lo elimina ni puede completar la misión.");

      api.reset();
      state = api.getState();
      const initialDx = state.enemy.x - state.player.x;
      const initialDy = state.enemy.y - state.player.y;
      const initialDistance = Math.hypot(initialDx, initialDy);
      const initialForwardDot = (initialDx * Math.cos(state.player.angle) +
        initialDy * Math.sin(state.player.angle)) / initialDistance;
      check("20. Enemigo inicial fuera del frente", initialForwardDot <= Math.cos(Math.PI * 0.36),
        "El enemigo inicial comienza fuera del cono frontal del jugador.");

      state = api.configureScenario({ playerX: 1.5, playerY: 1.5 });
      state = api.spawnEnemyForTest();
      const spawned = state.reinforcements[0];
      const spawnDx = spawned ? spawned.x - state.player.x : 0;
      const spawnDy = spawned ? spawned.y - state.player.y : 0;
      const spawnDistance = Math.hypot(spawnDx, spawnDy) || 1;
      const spawnForwardDot = (spawnDx * Math.cos(state.player.angle) +
        spawnDy * Math.sin(state.player.angle)) / spawnDistance;
      const spawnedNearBoss = spawned ? Math.hypot(spawned.x - state.enemy.x, spawned.y - state.enemy.y) : Infinity;
      check("21. Lanzadores aparecen junto al jefe y fuera de la mira", state.enemies.active === 2 && Boolean(spawned) &&
        spawnForwardDot <= Math.cos(Math.PI * 0.1) && spawnedNearBoss <= 5.5,
        "Los villanos salen dentro del radio local del jefe y evitan aparecer directamente en el centro de la mira.");

      state = api.configureScenario({ playerX: 1.5, playerY: 13.5, enemyX: 1.5, enemyY: 9.5 });
      const bossDistanceBefore = Math.hypot(state.enemy.x - state.player.x, state.enemy.y - state.player.y);
      state = api.advanceBossForTest(.7);
      const bossDistanceAfter = Math.hypot(state.enemy.x - state.player.x, state.enemy.y - state.player.y);
      check("22. El jefe huye y no ataca directamente", state.enemy.mode === "retreat" &&
        state.enemy.decision === "HUIR" && bossDistanceAfter > bossDistanceBefore &&
        state.thrownProjectiles.length === 0,
        "El jefe se aleja del jugador y no dispara proyectiles: su función es ganar tiempo para invocar villanos.");

      state = api.configureScenario();
      api.spawnThrowerForTest();
      state = api.advanceReinforcementsForTest(.1);
      check("23. Los villanos lanzan objetos", state.thrownProjectiles.length === 1 &&
        state.thrownProjectiles[0].damage === 6 && state.thrownProjectiles[0].source === "refuerzo",
        "Un refuerzo con línea de visión lanza un objeto hacia el jugador y causa el daño de su dificultad.");

      state = api.advanceThrownProjectilesForTest(.8);
      check("24. El objeto lanzado puede alcanzar al jugador", state.player.health === 94 &&
        state.thrownProjectiles.length === 0 && state.lastMessage.includes("OBJETO LANZADO"),
        "El objeto recorre el mapa, choca con paredes o impacta al jugador; en Operativo resta 6 HP.");

      state = api.configureScenario({ playerX: 7.5, enemyHealth: 8, ammo: 1 });
      api.fireTestShot();
      state = api.spawnEnemyForTest();
      api.advanceBossProductionForTest(20);
      state = api.getState();
      check("25. La muerte del jefe detiene los refuerzos", state.enemy.active === false &&
        state.enemies.active === 0 && state.enemies.totalSpawned === 0,
        "Al eliminar al jefe, no se crean villanos nuevos ni siquiera cuando transcurre otro intervalo.");

      const cadetDelay = api.setDifficulty("cadete");
      const standardDelay = api.setDifficulty("operativo");
      const nightmareDelay = api.setDifficulty("pesadilla");
      check("26. Los villanos aparecen más seguido", cadetDelay.spawnInterval === 8 &&
        standardDelay.spawnInterval === 5 && nightmareDelay.spawnInterval === 3 &&
        cadetDelay.maxEnemies === 3 && standardDelay.maxEnemies === 4 && nightmareDelay.maxEnemies === 5,
        "Los intervalos bajan a 8, 5 y 3 segundos, y aumenta el máximo de hostiles simultáneos.");

      api.setDifficulty("operativo");
      api.configureScenario();
      api.advanceBossProductionForTest(4.9);
      const beforeProduction = api.getState();
      state = api.advanceBossProductionForTest(.2);
      check("27. El jefe genera villanos al cumplirse el intervalo", beforeProduction.enemies.totalSpawned === 0 &&
        state.enemies.totalSpawned === 1 && state.enemies.active === 2,
        "En Operativo no aparece antes de tiempo; al cumplir 5 segundos el jefe genera un nuevo villano.");

      state = api.configureScenario({ playerX: 1.5, playerY: 1.5, enemyX: 10.5, enemyY: 1.5 });
      api.spawnEnemyForTest();
      state = api.spawnEnemyForTest();
      const allNearBoss = state.reinforcements.length === 2 && state.reinforcements.every((foe) =>
        Math.hypot(foe.x - state.enemy.x, foe.y - state.enemy.y) <= 5.5
      );
      check("28. Todos los villanos aparecen alrededor del jefe", state.enemies.totalSpawned === 2 && allNearBoss,
        "Incluso cuando genera varios seguidos, el jefe sólo puede invocar villanos en su zona cercana.");
    } catch (error) {
      total += 1;
      addResult("Error de ejecución de la suite", false, error instanceof Error ? error.message : String(error));
    }

    summary.textContent = passed + " de " + total + " pruebas aprobadas.";
    runButton.disabled = false;
  }

  runButton.addEventListener("click", runSuite);
})();
