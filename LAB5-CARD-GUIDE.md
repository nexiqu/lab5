# Contenido para completar la tarjeta del Laboratorio 5

> **Borrador de respuestas.** Traslada estos textos al editor oficial, inserta las dos capturas reales del navegador y descarga el PDF oficial. Este archivo no sustituye la tarjeta que se entrega en D2L.

## Para quién es la aplicación y cómo decide

DEMON PROTOCOL es un prototipo FPS retro. Para el Proyecto 3, la decisión que se evalúa es la sugerencia contextual dirigida al jugador, no el comportamiento automático del jefe. El sistema recomienda qué hacer según la salud y munición del jugador, la cantidad de enemigos, la visibilidad del jefe y el avance de la misión. El jefe sigue actuando dentro del juego, pero su decisión no forma parte de esta evaluación.

## Decisión seleccionada para el Proyecto 3

La decisión evaluada es la recomendación que el sistema muestra al jugador. Se prepararon diez situaciones nuevas y se comparó la recomendación obtenida con una respuesta fija como línea base: «PRESIONA AL JEFE» en todos los casos. La tabla de comparación y los resultados se generan en `tests.html`; deben ejecutarse allí antes de copiar los resultados a la tarjeta. El minimapa tiene además un modo visual opcional: verde significa visión despejada entre jugador y jefe, y rojo indica que una pared bloquea la visión.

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

**Entrada guardada:** salud del jugador = 100 HP; cargador vacío = 0 balas; un hostil activo; jefe activo; jugador no recargando.

**Sugerencia esperada:** RECARGA.

**Por qué:** el sistema comprueba que el cargador está en cero y que el jugador no está recargando. Por eso recomienda recargar antes de volver a disparar.

**Límite:** sólo comprueba la cantidad de balas. No sabe si los enemigos están a punto de atacar mientras el jugador recarga.

**Quién decide:** el jugador decide si sigue el consejo. Puede moverse, buscar cobertura, recargar o ignorar la sugerencia.

**Captura 1 pendiente:** toma una captura del juego donde se vean la sugerencia RECARGA, su explicación, el límite y la indicación «TÚ DECIDES».

## 2. Cambia una sola condición

Se conserva la misma situación: salud completa, un hostil activo, jefe visible y jugador sin recargar. Sólo cambia la cantidad de balas.

- **Prueba inicial:** 16 balas en el cargador → sugerencia PRESIONA AL JEFE.
- **Prueba modificada:** 0 balas en el cargador → sugerencia RECARGA.

**Qué cambió:** únicamente la munición, de 16 a 0 balas.

**Qué se mantuvo:** salud del jugador, cantidad de enemigos, estado del jefe, visibilidad y estado de recarga.

**Qué produjo el cambio:** al quedarse sin balas, se activa la regla que recomienda recargar.

**Captura 2 pendiente:** captura la comparación de las dos situaciones en la suite o en la interfaz, mostrando qué condición cambió y cómo cambió la sugerencia.

## 3. Prueba una entrada inválida y repite una prueba guardada

**Entrada inválida:** intentar disparar cuando el cargador está en cero.

**Respuesta de la aplicación:** muestra «CARGADOR VACÍO: PRESIONA R PARA RECARGAR». El cargador permanece en cero y el disparo no produce daño.

**Prueba guardada repetida:** se ejecuta dos veces el caso «Cargador vacío» de la evaluación. En ambas ejecuciones se espera RECARGA, con la misma explicación y el mismo límite.

## 4. Caso del filtro de spam (clases 23 y 24)

**Predicción:** el modelo clasifica «¡Oferta urgente! Últimos boletos» como SPAM.

**Por qué:** el mensaje tiene tres señales: «¡!» cuenta como una señal conjunta, «oferta» es una segunda señal y «urgente» es una tercera. La regla entrenada dice «spam si tiene 3 señales o más», así que alcanza el corte de 3.

**Por qué no confiar del todo:** aunque el modelo se equivoca en 3 de 10 mensajes de prueba y la línea base «nunca es spam» se equivoca en 5, el modelo aún falla en el 30 % de la muestra. Además, sólo cuenta palabras y signos; no entiende que el mensaje es un aviso legítimo de un festival al que la persona quiere ir. Puede marcar como spam algo que sí interesa (falso positivo). Una mejor tasa que la línea base no garantiza que cada predicción sea correcta ni asegura el resultado con otros mensajes.

## 5. Personas afectadas y qué falta comprobar

**A quién afecta si la sugerencia se equivoca:** principalmente a la persona que juega. Un consejo inadecuado puede llevarla a gastar munición, exponerse a ataques o perder tiempo durante la misión. El jugador mantiene el control y puede ignorar la recomendación.

**Qué falta comprobar antes de confiar más:** probar las sugerencias con más combinaciones y con personas que jueguen partidas completas; revisar si los consejos son útiles en situaciones reales de combate y comprobar el juego en distintos navegadores y tamaños de pantalla. Las diez situaciones son pruebas controladas y no representan todas las partidas posibles.

## Enlaces que pide la tarjeta

- Repositorio: https://github.com/nexiqu/lab5
- Commit de esta versión: https://github.com/nexiqu/lab5

- Historial de commits: https://github.com/nexiqu/lab5/commits/main

## Capturas que faltan

1. **Captura 1:** pantalla del juego con entrada válida y sugerencia, explicación, límite y decisión humana.
2. **Captura 2:** comparación de la sugerencia al jugador manteniendo iguales la salud, los enemigos y el estado de la misión; cambia únicamente la munición (16 balas frente a 0) y la recomendación pasa de PRESIONA AL JEFE a RECARGA. Incluye la explicación y el límite de cada sugerencia.

No entregar este borrador como PDF oficial. Completar la tarjeta en el editor del curso y descargar el PDF único desde allí.
