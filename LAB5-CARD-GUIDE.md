# Contenido para completar la tarjeta del Laboratorio 5

> **Borrador de respuestas.** Traslada estos textos al editor oficial, inserta las dos capturas reales del navegador y descarga el PDF oficial. Este archivo no sustituye la tarjeta que se entrega en D2L.

## Para quién es la aplicación y cómo decide

DEMON PROTOCOL es un prototipo FPS retro. Para el Proyecto 3, la decisión que se evalúa es la sugerencia contextual dirigida al jugador, no el comportamiento automático del jefe. El sistema recomienda qué hacer según la salud y munición del jugador, la cantidad de enemigos, la visibilidad del jefe y el avance de la misión. El jefe sigue actuando dentro del juego, pero su decisión no forma parte de esta evaluación.

## Decisión seleccionada para el Proyecto 3

La decisión evaluada es la recomendación que el sistema muestra al jugador. Se prepararon diez situaciones nuevas y se comparó la recomendación obtenida con una respuesta fija como línea base: «PRESIONA AL JEFE» en todos los casos. La tabla de comparación y los resultados se generan en `tests.html`; deben ejecutarse allí antes de copiar los resultados a la tarjeta.

| Situación | Recomendación esperada |
|---|---|
| Salud y munición normales | PRESIONA AL JEFE |
| Cargador vacío | RECARGA |
| Quedan dos balas | ADMINISTRA TU MUNICIÓN |
| Salud crítica | PRIORIZA SOBREVIVIR |
| Tres hostiles activos | EVITA QUEDAR RODEADO |
| Jefe derrotado con refuerzos activos | ELIMINA LOS REFUERZOS |
| Obstáculo bloquea al jefe | BUSCA LÍNEA DE TIRO |
| Llave en el suelo sin hostiles | RECOGE LA LLAVE |
| Llave recogida | DIRÍGETE A LA SALIDA |
| Salud crítica y cargador vacío | PRIORIZA SOBREVIVIR |

## 1. Prueba una entrada válida

**Entrada guardada:** jugador y enemigo separados por 9,0 m; el radio de detección es 8,5 m; el enemigo tiene 60 HP; el jugador no está recargando.

**Sugerencia esperada:** PATRULLAR.

**Por qué:** el jugador está fuera del radio de detección, así que el oponente no lo detecta y continúa patrullando.

**Límite:** el oponente sólo utiliza distancia, línea de visión, salud y estado de recarga. No comprende las intenciones del jugador ni el contexto externo al juego.

**Quién decide:** el jugador decide cómo responder. Puede moverse, atacar, recargar, ignorar la sugerencia o salir de la arena con Esc.

**Captura 1 pendiente:** toma una captura de la pantalla del juego donde se vean la entrada, la sugerencia y la explicación, junto con el límite y quién decide.

## 2. Cambia una sola condición

Se conserva exactamente la misma entrada de base: distancia de 3,8 m, línea de visión despejada y enemigo con 60 HP.

- **Prueba inicial:** jugador no recargando → sugerencia PERSEGUIR, porque 3,8 m supera el alcance de ataque normal de 3,15 m.
- **Prueba modificada:** jugador recargando → sugerencia ATACAR, porque el alcance de ataque aumenta a 4,15 m durante la recarga.

**Qué cambió:** únicamente el estado de recarga del jugador, de NO a SÍ.

**Qué se mantuvo:** distancia, línea de visión, salud del enemigo y reglas.

**Qué produjo el cambio:** la condición de recarga amplía el alcance de ataque. A 3,8 m el jugador queda dentro del nuevo alcance, por lo que el oponente cambia de PERSEGUIR a ATACAR.

**Captura 2 pendiente:** captura la comparación de ambos estados en la suite de pruebas o en la interfaz que permita ver la distancia, la recarga y la sugerencia. No uses una imagen simulada como evidencia.

## 3. Prueba una entrada inválida y repite una prueba guardada

**Entrada inválida:** intentar disparar cuando el cargador está en cero.

**Respuesta de la aplicación:** muestra «SIN MUNICIÓN: PRESIONA R PARA RECARGAR». El cargador permanece en cero y el disparo no produce daño. La acción se rechaza, por lo que no se ejecuta un disparo imposible.

**Prueba guardada repetida:** se restaura la entrada de la prueba 1 (distancia de 9,0 m, enemigo con 60 HP, jugador no recargando). La sugerencia vuelve a ser PATRULLAR y se conserva la explicación de que el oponente no detecta al jugador.

## 4. Caso del filtro de spam (clases 23 y 24)

**Predicción:** el modelo clasifica «¡Oferta urgente! Últimos boletos» como SPAM.

**Por qué:** el mensaje tiene tres señales: «¡!» cuenta como una señal conjunta, «oferta» es una segunda señal y «urgente» es una tercera. La regla entrenada dice «spam si tiene 3 señales o más», así que alcanza el corte de 3.

**Por qué no confiar del todo:** aunque el modelo se equivoca en 3 de 10 mensajes de prueba y la línea base «nunca es spam» se equivoca en 5, el modelo aún falla en el 30 % de la muestra. Además, sólo cuenta palabras y signos; no entiende que el mensaje es un aviso legítimo de un festival al que la persona quiere ir. Puede marcar como spam algo que sí interesa (falso positivo). Una mejor tasa que la línea base no garantiza que cada predicción sea correcta ni asegura el resultado con otros mensajes.

## 5. Personas afectadas y qué falta comprobar

**A quién afecta si la sugerencia se equivoca:** principalmente a la persona que juega. Una decisión inadecuada del oponente puede hacer que el combate sea injusto, frustrante o poco entretenido. El jugador mantiene el control de sus acciones y puede ignorar la sugerencia o salir de la arena.

**Qué falta comprobar antes de confiar más:** probar más combinaciones de distancia, línea de visión y obstáculos, salud del oponente, recarga y tiempos de ataque; revisar los límites exactos de cada regla, repetir los reinicios y comprobar el comportamiento en distintos navegadores y tamaños de pantalla. La suite incluye nueve casos, pero no cubre todas las situaciones posibles.

## Enlaces que pide la tarjeta

- Repositorio: https://github.com/nexiqu/lab5
- Commit de esta versión: https://github.com/nexiqu/lab5

- Historial de commits: https://github.com/nexiqu/lab5/commits/main

## Capturas que faltan

1. **Captura 1:** pantalla del juego con entrada válida y sugerencia, explicación, límite y decisión humana.
2. **Captura 2:** comparación con distancia 3,8 m donde sólo cambia el estado de recarga y la sugerencia cambia de PERSEGUIR a ATACAR.

No entregar este borrador como PDF oficial. Completar la tarjeta en el editor del curso y descargar el PDF único desde allí.
