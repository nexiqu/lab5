(() => {
  "use strict";

  const runButton = document.getElementById("run-tests");
  const evaluateButton = document.getElementById("run-advice-evaluation");
  const evaluationSummary = document.getElementById("advice-evaluation-summary");
  const evaluationRows = document.getElementById("advice-evaluation-results");
  const summary = document.getElementById("summary");
  const resultsList = document.getElementById("results");
  const api = window.DEMON_PROTOCOL;

  const adviceEvaluationCases = [
    { id: 1, name: "Situación normal", detail: "Salud completa, munición disponible y jefe visible.", expected: "PRESIONA AL JEFE", input: { health: 100, ammo: 16, reloading: false, hostiles: 1, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } },
    { id: 2, name: "Cargador vacío", detail: "El jugador no tiene balas para disparar.", expected: "RECARGA", input: { health: 100, ammo: 0, reloading: false, hostiles: 1, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } },
    { id: 3, name: "Quedan pocas balas", detail: "Solo quedan dos balas en el cargador.", expected: "ADMINISTRA TU MUNICIÓN", input: { health: 100, ammo: 2, reloading: false, hostiles: 1, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } },
    { id: 4, name: "Salud crítica", detail: "La salud del jugador está por debajo de 30 HP.", expected: "PRIORIZA SOBREVIVIR", input: { health: 25, ammo: 16, reloading: false, hostiles: 1, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } },
    { id: 5, name: "Varios enemigos", detail: "Hay tres hostiles activos al mismo tiempo.", expected: "EVITA QUEDAR RODEADO", input: { health: 100, ammo: 16, reloading: false, hostiles: 3, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } },
    { id: 6, name: "Quedaron refuerzos", detail: "El jefe fue derrotado, pero sigue activo un refuerzo.", expected: "ELIMINA LOS REFUERZOS", input: { health: 100, ammo: 16, reloading: false, hostiles: 1, bossActive: false, keyCollected: false, keyDropped: true, hasLineOfSight: false } },
    { id: 7, name: "Jefe detrás de una pared", detail: "El jefe está activo, pero un obstáculo bloquea la visión.", expected: "BUSCA LÍNEA DE TIRO", input: { health: 100, ammo: 16, reloading: false, hostiles: 1, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: false } },
    { id: 8, name: "Llave en el suelo", detail: "El jefe ya cayó, no quedan enemigos y la llave está disponible.", expected: "RECOGE LA LLAVE", input: { health: 100, ammo: 16, reloading: false, hostiles: 0, bossActive: false, keyCollected: false, keyDropped: true, hasLineOfSight: false } },
    { id: 9, name: "Llave recogida", detail: "El jugador tiene la llave y puede completar la extracción.", expected: "DIRÍGETE A LA SALIDA", input: { health: 100, ammo: 16, reloading: false, hostiles: 0, bossActive: false, keyCollected: true, keyDropped: true, hasLineOfSight: false } },
    { id: 10, name: "Poca salud y sin balas", detail: "Coinciden dos problemas: salud crítica y cargador vacío.", expected: "PRIORIZA SOBREVIVIR", input: { health: 20, ammo: 0, reloading: false, hostiles: 2, bossActive: true, keyCollected: false, keyDropped: false, hasLineOfSight: true } }
  ];
  const fixedBaseline = "PRESIONA AL JEFE";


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
    if (!api || typeof api.configureScenario !== "function" || typeof api.fireTestShot !== "function" || typeof api.evaluateAdviceForTest !== "function") {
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

      api.configureScenario({ playerX: 7.5, ammo: 15, reserve: Infinity });
      api.reload();
      await wait(1120);
      state = api.getState();
      check("9. Recarga con reserva infinita", state.combat.ammo === 16 && state.combat.reserve === Infinity &&
        state.combat.reloading === false,
        "Tras 1,05 s, el cargador vuelve a 16 y la reserva sigue siendo ilimitada.");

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
      check("12. Derrotar al jefe deja caer la llave", state.combat.victory === false &&
        state.combat.defeated === false && state.score === 100 && state.enemy.active === false &&
        state.enemies.defeated === 1 && state.mission.keyDropped === true &&
        state.mission.keyCollected === false && Boolean(state.mission.keyPosition),
        "Al derrotar al jefe aparece la llave en el lugar donde cayó. La misión continúa hasta recogerla y extraerse.");

      let invalidScenarioRejected = false;
      try { api.configureScenario({ playerX: NaN }); }
      catch (error) { invalidScenarioRejected = error instanceof TypeError; }
      check("13. Rechazo de escenario inválido", invalidScenarioRejected,
        "Una coordenada no finita se rechaza antes de modificar el estado de la partida.");

      const unknownDifficulty = api.setDifficulty("dificultad-inexistente");
      check("14. Recuperación ante dificultad desconocida", unknownDifficulty.id === "operativo" &&
        unknownDifficulty.enemyHealth === 260,
        "Una opción de dificultad no reconocida vuelve al modo Operativo sin romper la simulación.");

      state = api.configureScenario({ playerX: 7.5, enemyHealth: 8, ammo: 1 });
      state = api.fireTestShot();
      check("15. La llave sólo aparece al vencer al jefe", state.enemy.active === false &&
        state.mission.keyDropped === true && state.mission.keyCollected === false &&
        state.mission.keyPosition.x === state.enemy.x && state.mission.keyPosition.y === state.enemy.y,
        "La llave se materializa exactamente donde cayó el jefe y no se recoge automáticamente.");

      api.configureScenario();
      state = api.attemptExitForTest();
      check("16. La salida permanece bloqueada sin derrotar al jefe", state.mission.exitLocked === true &&
        state.mission.keyDropped === false && state.combat.victory === false &&
        state.lastMessage.includes("SALIDA BLOQUEADA"),
        "No hay llave disponible ni se puede salir mientras el jefe siga vivo.");

      state = api.configureScenario({ playerX: 7.5, enemyHealth: 8, ammo: 1 });
      api.fireTestShot();
      state = api.collectKeyForTest();
      check("17. Recoger la llave que dejó el jefe", state.mission.keyCollected === true &&
        state.mission.keyDropped === true && state.score >= 250,
        "Después de derrotarlo, el jugador debe acercarse a su ubicación para recoger la llave; así se desbloquea la salida.");
      state = api.attemptExitForTest();
      check("18. La extracción exige la llave del jefe", state.mission.keyCollected === true &&
        state.combat.victory === true && state.combat.defeated === true,
        "La victoria sólo se activa después de derrotar al jefe, recoger su llave y alcanzar la puerta.");
      api.configureScenario();
      state = api.spawnEnemyForTest();
      check("19. Llegada de refuerzos", state.enemies.active === 2 && state.enemies.totalSpawned === 1,
        "El sistema incorpora otro demonio mientras el hostil inicial sigue activo.");

      api.setDifficulty("operativo");
      state = api.configureScenario({ playerX: 7.5, ammo: 1 });
      state = api.fireTestShot();
      check("20. Jefe resistente y victoria por extracción", state.enemy.maxHealth === 260 &&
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
      check("21. Enemigo inicial fuera del frente", initialForwardDot <= Math.cos(Math.PI * 0.36),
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
      check("22. Lanzadores aparecen junto al jefe y fuera de la mira", state.enemies.active === 2 && Boolean(spawned) &&
        spawnForwardDot <= Math.cos(Math.PI * 0.1) && spawnedNearBoss <= 5.5,
        "Los villanos salen dentro del radio local del jefe y evitan aparecer directamente en el centro de la mira.");

      state = api.configureScenario({ playerX: 1.5, playerY: 13.5, enemyX: 1.5, enemyY: 9.5 });
      const bossDistanceBefore = Math.hypot(state.enemy.x - state.player.x, state.enemy.y - state.player.y);
      state = api.advanceBossForTest(.7);
      const bossDistanceAfter = Math.hypot(state.enemy.x - state.player.x, state.enemy.y - state.player.y);
      check("23. El jefe huye y no ataca directamente", state.enemy.mode === "retreat" &&
        state.enemy.decision === "HUIR" && bossDistanceAfter > bossDistanceBefore &&
        state.thrownProjectiles.length === 0,
        "El jefe se aleja del jugador y no dispara proyectiles: su función es ganar tiempo para invocar villanos.");

      state = api.configureScenario();
      api.spawnThrowerForTest();
      state = api.advanceReinforcementsForTest(.1);
      check("24. Los villanos lanzan objetos", state.thrownProjectiles.length === 1 &&
        state.thrownProjectiles[0].damage === 6 && state.thrownProjectiles[0].source === "refuerzo",
        "Un refuerzo con línea de visión lanza un objeto hacia el jugador y causa el daño de su dificultad.");

      state = api.advanceThrownProjectilesForTest(.8);
      check("25. El objeto lanzado puede alcanzar al jugador", state.player.health === 94 &&
        state.thrownProjectiles.length === 0 && state.lastMessage.includes("OBJETO LANZADO"),
        "El objeto recorre el mapa, choca con paredes o impacta al jugador; en Operativo resta 6 HP.");

      state = api.configureScenario({ playerX: 7.5, enemyHealth: 8, ammo: 1 });
      api.fireTestShot();
      state = api.spawnEnemyForTest();
      api.advanceBossProductionForTest(20);
      state = api.getState();
      check("26. La muerte del jefe detiene los refuerzos", state.enemy.active === false &&
        state.enemies.active === 0 && state.enemies.totalSpawned === 0,
        "Al eliminar al jefe, no se crean villanos nuevos ni siquiera cuando transcurre otro intervalo.");

      const cadetDelay = api.setDifficulty("cadete");
      const standardDelay = api.setDifficulty("operativo");
      const nightmareDelay = api.setDifficulty("pesadilla");
      check("27. Los villanos aparecen más seguido", cadetDelay.spawnInterval === 8 &&
        standardDelay.spawnInterval === 5 && nightmareDelay.spawnInterval === 3 &&
        cadetDelay.maxEnemies === 3 && standardDelay.maxEnemies === 4 && nightmareDelay.maxEnemies === 5,
        "Los intervalos bajan a 8, 5 y 3 segundos, y aumenta el máximo de hostiles simultáneos.");

      api.setDifficulty("operativo");
      api.configureScenario();
      api.advanceBossProductionForTest(4.9);
      const beforeProduction = api.getState();
      state = api.advanceBossProductionForTest(.2);
      check("28. El jefe genera villanos al cumplirse el intervalo", beforeProduction.enemies.totalSpawned === 0 &&
        state.enemies.totalSpawned === 1 && state.enemies.active === 2,
        "En Operativo no aparece antes de tiempo; al cumplir 5 segundos el jefe genera un nuevo villano.");

      state = api.configureScenario({ playerX: 1.5, playerY: 1.5, enemyX: 10.5, enemyY: 1.5 });
      api.spawnEnemyForTest();
      state = api.spawnEnemyForTest();
      const allNearBoss = state.reinforcements.length === 2 && state.reinforcements.every((foe) =>
        Math.hypot(foe.x - state.enemy.x, foe.y - state.enemy.y) <= 5.5
      );
      check("29. Todos los villanos aparecen alrededor del jefe", state.enemies.totalSpawned === 2 && allNearBoss,
        "Incluso cuando genera varios seguidos, el jefe sólo puede invocar villanos en su zona cercana.");
      api.configureScenario();
      state = api.getState();
      check("30. La llave no está disponible al iniciar", state.mission.keyDropped === false &&
        state.mission.keyCollected === false && state.mission.keyPosition === null,
        "La posición de la llave permanece oculta hasta que el jugador derrota al jefe.");

      state = api.configureScenario();
      check("31. La sugerencia contextual aparece en una incursión normal",
        document.getElementById("player-advice-title").textContent === "PRESIONA AL JEFE" &&
        document.getElementById("player-advice-reason").textContent.includes("El jefe sigue activo"),
        "Con salud completa y munición disponible, recomienda presionar al jefe y explica el motivo.");
      check("33. La sugerencia inicial muestra lo que el sistema no sabe",
        document.getElementById("player-advice-limit").textContent.includes("No puede anticipar los movimientos del jefe"),
        "Junto al consejo inicial aparece una aclaración sobre lo que el sistema no puede anticipar.");
      state = api.configureScenario({ ammo: 0 });
      check("32. La sugerencia cambia cuando se agota la munición",
        document.getElementById("player-advice-title").textContent === "RECARGA" &&
        document.getElementById("player-advice-reason").textContent.includes("cargador está vacío"),
        "Al dejar el cargador en cero, la recomendación cambia a recargar y explica cómo hacerlo.");
      check("34. El límite cambia cuando la sugerencia es recargar",
        document.getElementById("player-advice-limit").textContent.includes("Solo comprueba cuántas balas tienes"),
        "El límite corresponde a la recomendación actual y aclara que el sistema no sabe si es seguro recargar.");

      state = api.configureScenario({ playerX: 1.5, playerY: 1.5, enemyX: 10.5, enemyY: 1.5 });
      api.setLineOfSightModeForTest(true);
      const lineOfSightButton = document.getElementById("line-of-sight-toggle");
      check("45. La visualización identifica una visión despejada",
        api.getBossLineOfSightStateForTest() === "clear" && lineOfSightButton.getAttribute("aria-pressed") === "true" && lineOfSightButton.textContent.includes("ON"),
        "En un pasillo sin paredes entre el jugador y el jefe, el estado es despejado y el modo queda activado.");
      state = api.configureScenario({ playerX: 1.5, playerY: 1.5, enemyX: 5.5, enemyY: 5.5 });
      api.setLineOfSightModeForTest(false);
      check("46. La visualización identifica una pared que bloquea la visión",
        api.getBossLineOfSightStateForTest() === "blocked" && lineOfSightButton.getAttribute("aria-pressed") === "false" && lineOfSightButton.textContent.includes("OFF"),
        "Cuando una pared queda entre el jugador y el jefe, la visión se marca como bloqueada y el modo puede apagarse.");

      adviceEvaluationCases.forEach((testCase) => {
        const result = api.evaluateAdviceForTest(testCase.input);
        check((34 + testCase.id) + ". Proyecto 3: " + testCase.name,
          result.title === testCase.expected,
          "Esperado: " + testCase.expected + ". Resultado del sistema: " + result.title + ".");
      });
    } catch (error) {
      total += 1;
      addResult("Error de ejecución de la suite", false, error instanceof Error ? error.message : String(error));
    }

    summary.textContent = passed + " de " + total + " pruebas aprobadas.";
    runButton.disabled = false;
  }

  runButton.addEventListener("click", runSuite);
  evaluateButton.addEventListener("click", runAdviceEvaluation);

  function runAdviceEvaluation() {
    if (!api || typeof api.evaluateAdviceForTest !== "function" || !evaluationRows || !evaluationSummary) {
      if (evaluationSummary) evaluationSummary.textContent = "No se pudo iniciar la evaluación.";
      return;
    }
    evaluateButton.disabled = true;
    evaluationRows.replaceChildren();
    let systemCorrect = 0;
    let baselineCorrect = 0;

    adviceEvaluationCases.forEach((testCase) => {
      const systemDecision = api.evaluateAdviceForTest(testCase.input).title;
      const baselineDecision = fixedBaseline;
      const systemMatch = systemDecision === testCase.expected;
      const baselineMatch = baselineDecision === testCase.expected;
      if (systemMatch) systemCorrect += 1;
      if (baselineMatch) baselineCorrect += 1;

      const row = document.createElement("tr");
      const values = [
        String(testCase.id),
        testCase.name + " — " + testCase.detail,
        testCase.expected,
        systemDecision + (systemMatch ? " ✓" : " ✕"),
        baselineDecision + (baselineMatch ? " ✓" : " ✕")
      ];
      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index === 3) cell.className = systemMatch ? "eval-correct" : "eval-error";
        if (index === 4) cell.className = baselineMatch ? "eval-correct" : "eval-error";
        row.appendChild(cell);
      });
      evaluationRows.appendChild(row);
    });

    const total = adviceEvaluationCases.length;
    evaluationSummary.textContent =
      "Sugerencias del juego: " + systemCorrect + "/" + total + " aciertos (" + (total - systemCorrect) + " errores). " +
      "Línea base fija: " + baselineCorrect + "/" + total + " aciertos (" + (total - baselineCorrect) + " errores).";
    evaluateButton.disabled = false;
  }

  })();
