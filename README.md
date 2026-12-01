# DEMON PROTOCOL

**Laboratorio 5 — Proyecto 3 | Oponente de juego controlado por reglas**

DEMON PROTOCOL es un prototipo de *first-person shooter* (FPS) retro para navegador. El jugador explora una instalación industrial, recupera una llave de acceso y debe llegar a la puerta de extracción mientras el sistema envía refuerzos demoníacos de forma periódica. Los enemigos pueden eliminarse para obtener puntos, pero derrotar a uno no termina la partida.

El objetivo académico es hacer visible y comprobable una decisión automática, no recrear DOOM completo. La simulación utiliza datos inventados, no necesita APIs, claves ni servicios de pago y no interviene en decisiones reales de salud, trabajo, dinero o castigos.

## Estado de entrega

**BUILD 017: el jefe ahora huye del jugador y genera villanos periódicamente; los villanos son quienes lanzan objetos a distancia. Se mantienen las mejoras de rendimiento, los refuerzos espaciados, la munición infinita y la página dedicada al juego.** La implementación contiene movimiento FPS, combate, tres dificultades, minimapa, pausa, ratón opcional, controles táctiles, sonido opcional, puntuación, récord local, cronómetro, soporte PWA offline y una suite de veintisiete pruebas. La condición de victoria es recuperar la llave y alcanzar la salida; los enemigos reaparecen como refuerzos y no se agotan al derrotar al primero. La interfaz separa entrada, sugerencia, explicación y límite/decisión humana.

> **Validación:** GitHub Actions ejecutó `npm test` sobre BUILD 012 y aprobó las comprobaciones de sintaxis y las 13 verificaciones estáticas del proyecto. La suite contiene 27 escenarios de prueba (incluidos llave, puerta y aparición de refuerzos), pero todavía no se ha ejecutado en un navegador real. La inspección visual, el balance de partida, la instalación PWA y el funcionamiento offline deben confirmarse en un navegador servido por HTTPS o localhost. BUILD 016 reduce las llamadas de dibujo de sprites, reutiliza la cámara por fotograma y limita el trabajo del HUD.

### Parte 7 — integración y QA

Se integró la interfaz académica con el motor del juego: el panel distingue las variables de entrada, la sugerencia, la explicación y el límite del sistema junto con la decisión del jugador. Los indicadores de distancia, salud, visibilidad y recarga se mantienen sincronizados durante la partida. El modo de pruebas sigue aislado y no activa sus controles en la versión normal.

La documentación, el changelog y la guía de respuestas están en el repositorio. La versión mejorada está identificada en el enlace al commit incluido abajo. Queda comprobar visualmente el juego, probar la instalación PWA y el modo offline en un navegador real e insertar las capturas en la tarjeta oficial.

**Historial de versiones:** https://github.com/nexiqu/lab5/commits/main

### BUILD 008–010 — expansión integral de la experiencia

- Materiales industriales de 128×128 px, cuatro variantes de paneles metálicos, iluminación ambiental, sombras, partículas de polvo, halos de energía y sprites detallados del jefe y del arma.
- Tres dificultades: Cadete, Operativo y Pesadilla, que cambian la resistencia, daño, alcance de detección y velocidad del oponente.
- Minimapa en tiempo real con paredes, jugador, demonios, llave, salida y zonas peligrosas.
- Pausa con P o con el botón correspondiente; reanudar o volver al menú.
- Control opcional de cámara con ratón mediante Pointer Lock; las flechas siguen disponibles.
- Controles táctiles para movimiento, giro, disparo y recarga en pantallas pequeñas.
- Sonido procedural opcional generado localmente con Web Audio; comienza desactivado y no usa archivos ni servicios externos.
- Puntuación por bajas, recuperación de llave y extracción; récord persistente local y cronómetro de sesión.
- Aplicación web progresiva con manifest, icono vectorial y service worker para abrir el juego y las pruebas sin conexión después de la primera carga.
- Ajustes responsive y accesibles con controles visibles, etiquetas y estados.
- Suite ampliada a veintisiete escenarios: IA, combate, validación, dificultad, llave, puerta, extracción y refuerzos.

## Objetivo de la incursión

1. **Encuentra la llave dorada** en el sector inferior de la instalación (marcada en el minimapa mientras siga pendiente).
2. **Sobrevive a los refuerzos.** Los demonios persiguen al jugador por rutas transitables. El sistema genera nuevos enemigos cada cierto intervalo; eliminar uno da 100 puntos, pero no activa la victoria.
3. **Regresa a la puerta de extracción** del sector superior derecho. La puerta permanece bloqueada hasta recoger la llave. Acercarse con la llave activa la extracción y completa el nivel.

La llave suma 150 puntos y completar la extracción suma 500. La munición es ilimitada: cargador de 8 disparos y recarga manual con R. El jefe huye para ganar distancia y generar nuevos villanos. Los villanos persiguen al jugador y le lanzan objetos cuando tienen línea de visión. Si el jefe muere, no se generan más; los que ya estaban activos permanecen.

| Dificultad | Refuerzo cada | Máximo simultáneo | Salud inicial de refuerzo | Daño por contacto |
|---|---:|---:|---:|---:|
| **Cadete** | 14 s | 2 | 28 HP | 4 HP |
| **Operativo** | 10 s | 3 | 34 HP | 6 HP |
| **Pesadilla** | 7 s | 4 | 40 HP | 8 HP |

Los refuerzos aumentan gradualmente su resistencia durante una partida larga. Cada vez que eliminas uno, el reloj vuelve a cero y empieza a contar el intervalo completo antes de que pueda aparecer otro. El minimapa distingue al demonio principal, refuerzos, llave y puerta.

## Las cuatro partes de la pantalla

| Parte | Qué muestra DEMON PROTOCOL |
|---|---|
| **Entrada** | Distancia entre jugador y enemigo, salud del oponente, línea de visión y estado de recarga del jugador. |
| **Sugerencia** | La acción que el jefe elige: HUIR para mantener distancia del jugador. |
| **Por qué** | Una explicación textual de la condición que activó esa acción; el panel también guarda un historial reciente. |
| **Límite y quién decide** | El oponente sólo evalúa las variables programadas. El jugador decide cómo responder: moverse, atacar, recargar, ignorar la sugerencia o salir de la arena. |

## El jefe y los villanos que genera

El jefe no lanza proyectiles ni busca combatir de frente. Su objetivo es alejarse del jugador para sobrevivir y ganar tiempo mientras genera nuevos villanos. Los refuerzos aparecen preferentemente cerca de él, respetando el límite de enemigos simultáneos.

Los villanos persiguen al jugador hasta tener línea de visión y entonces le lanzan objetos. Los objetos recorren el escenario, se detienen al chocar contra una pared e infligen el daño definido por la dificultad.

| Dificultad | Daño por objeto | Intervalo de lanzamiento | Generación de villanos |
|---|---:|---:|---:|
| **Cadete** | 4 HP | 2,8 s | 14 s |
| **Operativo** | 6 HP | 2,45 s | 10 s |
| **Pesadilla** | 8 HP | 2,1 s | 7 s |

## Cómo se comporta el jefe y los refuerzos

| Dificultad | Salud del jefe | Salud del villano | Daño por objeto | Lanzamiento cada | Nuevo villano cada |
|---|---:|---:|---:|---:|---:|
| **Cadete** | 180 HP | 28 HP | 4 HP | 2,8 s | 14 s |
| **Operativo** | 260 HP | 34 HP | 6 HP | 2,45 s | 10 s |
| **Pesadilla** | 360 HP | 40 HP | 8 HP | 2,1 s | 7 s |

El jefe no ataca directamente. Su regla principal es **HUIR**: calcula rutas por las zonas transitables y se mantiene alejado del jugador mientras su reloj de generación crea nuevos villanos. Los refuerzos aparecen preferentemente cerca del jefe y respetan el límite de hostiles simultáneos.

Los villanos persiguen al jugador cuando no tienen línea de visión. Cuando lo tienen dentro de su alcance de 7,2 m, dejan de acercarse y le lanzan objetos. Los objetos son visibles, avanzan por el mapa, se detienen al chocar con paredes y hacen daño al impactar.

| Condición | Acción | Explicación |
|---|---|---|
| El jefe sigue activo | **HUIR** | Evita el combate directo y busca aumentar la distancia con el jugador. |
| El jefe sigue activo y hay espacio bajo el límite de hostiles | **GENERAR VILLANO** | Aparece un nuevo refuerzo después del intervalo de la dificultad. |
| Un villano no tiene línea de visión o está fuera de alcance | **PERSEGUIR** | Calcula una ruta por celdas transitables para acercarse. |
| Un villano ve al jugador dentro de 7,2 m | **LANZAR OBJETO** | Ataca a distancia con daño y cadencia definidos por la dificultad. |
| La salud del jefe llega a cero | **GENERACIÓN DETENIDA** | No aparecen más villanos; los que ya estaban activos siguen atacando. |

Cada disparo acertado resta 8 HP al jefe principal y 10 HP a los refuerzos. El jugador comienza con 100 HP, un cargador de 8 disparos con reserva infinita; la recarga dura 1,05 s. Cada blanco opcional destruido suma 50 puntos, eliminar un demonio suma 100, recuperar la llave suma 150 y completar la extracción suma 500. Eliminar enemigos nunca es la condición de victoria.

## Tres pruebas guardadas

Estas entradas se pueden repetir para comprobar la decisión esperada:

| Prueba | Entrada | Sugerencia esperada |
|---|---|---|
| **1. Detección** | Distancia 9,0 m; fuera del radio de 8,5 m; enemigo con 60 HP; jugador no recargando. | **PATRULLAR** |
| **2. Cambio de una condición** | Distancia 3,8 m; línea de visión sí; enemigo con 60 HP. Primero jugador no recargando; después se cambia únicamente a recargando. | **PERSEGUIR** sin recarga; **ATACAR** con recarga. |
| **3. Salud baja** | Distancia 2,0 m; línea de visión sí; salud del enemigo igual o inferior al 40% de su máximo; jugador no recargando. | **RETIRARSE** |

En la segunda prueba se mantiene la distancia, la salud del oponente y la línea de visión. La única condición que cambia es el estado de recarga del jugador. El alcance de ataque pasa de 3,15 m a 4,15 m, por lo que a 3,8 m la sugerencia cambia de PERSEGUIR a ATACAR.

## Suite de pruebas

Abre `tests.html` o usa el enlace «ABRIR SUITE DE PRUEBAS» en la página principal. Pulsa **EJECUTAR LAS 25 PRUEBAS**. En tu computadora, ejecuta `npm test` para validar sintaxis y coherencia estática antes de publicar.

1. Entrada, sugerencia y variables visibles.
2. Patrullaje fuera del radio de detección.
3. Persecución cuando detecta al jugador.
4. Cambio de una sola condición (recarga).
5. Retirada con salud crítica.
6. Rechazo de disparo sin munición.
7. Disparo válido: consume una bala y resta 8 HP al jefe.
8. Repetición del mismo escenario.
9. Recarga y reserva.
10. Parámetros de las tres dificultades.
11. Restauración de Operativo.
12. Eliminar al hostil principal no completa la misión.
13. Rechazo de coordenadas inválidas en la configuración de prueba.
14. Recuperación segura cuando se selecciona una dificultad desconocida.
15. Recoger la llave y actualizar la puntuación.
16. La puerta permanece bloqueada si falta la llave.
17. La extracción con llave completa la misión.
18. Aparición de un refuerzo mientras sigue activo el hostil inicial.

El caso de entrada inválida consiste en disparar con el cargador vacío. El juego muestra «CARGADOR VACÍO: PRESIONA R PARA RECARGAR», mantiene el cargador en cero y no causa daño con ese intento. La suite comprueba esos resultados.

El modo que configura escenarios controlados sólo se habilita al cargar el juego desde `tests.html`; no queda habilitado en la página principal. Los refuerzos sólo aparecen mientras el jefe principal siga vivo. Al derrotarlo, no se generan enemigos nuevos; los que ya estaban activos continúan en combate. Los controles de audio requieren una acción del usuario y se mantienen apagados por defecto. El control de ratón necesita un navegador que admita Pointer Lock y se activa explícitamente con el botón. El juego puede abrirse directamente como archivo, pero la instalación y el modo sin conexión del service worker requieren HTTPS o localhost y una primera carga completa.

## Caso obligatorio del filtro de spam (clases 23 y 24)

El mensaje es **«¡Oferta urgente! Últimos boletos»**. El filtro cuenta estas señales: «¡!» como una señal conjunta, «oferta» como otra y «urgente» como otra. En total hay **3 señales**. Como la regla entrenada es «spam si tiene 3 señales o más», el modelo predice **SPAM**.

No se puede confiar por completo en esa predicción aunque el modelo supere a la línea base: en la prueba de la Clase 24 se equivocó en 3 de 10 mensajes, frente a 5 errores de la línea base «nunca es spam». Eso significa que todavía cometió errores en el 30 % de esa muestra. Además, el conteo de palabras y signos no entiende el contexto: este mensaje anuncia un festival al que la persona sí quiere ir. El filtro puede producir un falso positivo y ocultar un aviso legítimo. Ganarle a la línea base no garantiza que una predicción individual sea correcta ni demuestra cómo funcionará con todos los mensajes futuros.

## Instalación y modo sin conexión

En GitHub Pages o cualquier servidor HTTPS, abre el juego una vez con conexión y el service worker almacenará la aplicación. Después puede abrirse desde el icono instalado y cargar los archivos guardados cuando no haya conexión. El estado ONLINE/OFFLINE aparece en la cabecera. Para trabajar localmente, usa un servidor como `npx http-server .` o `python -m http.server 8000`; el service worker requiere HTTPS o localhost.

La primera carga debe completarse para llenar el caché. Si se publica una versión nueva, el service worker usa una nueva versión de caché cuando se actualice su constante `CACHE_NAME`.

## Personas afectadas y límites

La persona afectada directamente es quien juega. Si el oponente interpreta mal la situación, puede atacar o retirarse en un momento poco útil y hacer que la partida parezca injusta o frustrante. El jugador conserva el control de sus movimientos, disparos, recarga y salida de la arena.

El sistema no comprende intenciones, no conoce el contexto fuera de las variables que recibe y no aprende de las partidas. Sólo ejecuta reglas programadas. Antes de confiar más en su comportamiento habría que probar muchos más casos: límites exactos de distancia, obstáculos que bloquean la visión, combinaciones de salud y recarga, tiempos de ataque, reinicios y diferentes tamaños de pantalla. También se debe volver a ejecutar la suite en el navegador elegido para la entrega.

## Controles

| Tecla / acción | Función |
|---|---|
| W / S | Avanzar / retroceder |
| A / D | Desplazarse lateralmente |
| Flechas izquierda / derecha | Girar la cámara |
| Shift | Caminar más rápido |
| Espacio o clic izquierdo | Disparar |
| R | Recargar |
| P | Pausar / reanudar |
| M | Activar / desactivar sonido |
| Esc | Volver al menú |
| Enter después de terminar | Reiniciar la simulación |

## Archivos

- `index.html`: interfaz del juego y panel de decisión.
- `style.css`: interfaz adaptable y estilo visual retro.
- `game.js`: raycasting, movimiento, dificultad, controles, audio, combate y reglas del oponente.
- `tests.html` y `tests.js`: entorno y batería de dieciocho escenarios reproducibles.
- `package.json` y `scripts/validate.js`: comando `npm test` sin dependencias externas.
- `.github/workflows/quality.yml`: comprobaciones automáticas en GitHub Actions.
- `.gitignore`: exclusión de archivos temporales locales.
- `LAB5-CARD-GUIDE.md`: respuestas redactadas para trasladar a la tarjeta oficial.
- `CHANGELOG.md`: resumen de cambios de la versión 1.0.0.
- `manifest.webmanifest`, `sw.js` e `icon.svg`: instalación PWA y caché offline.

## Preparación de la tarjeta oficial

La tarjeta del Laboratorio 5 se completa en el [editor oficial de la tarjeta](https://cursos-202610-estudiantes.pavel-alba.chatgpt.site/cursos/cmp1001/recorrido/recursos/lab5/tarjeta-laboratorio-5.html). Debe incluir las dos capturas tomadas en el navegador: (1) entrada válida con sugerencia, explicación, límite y quién decide; (2) comparación donde cambia una sola condición. También debe incluir la entrada inválida, la repetición de una prueba guardada, la respuesta del filtro de spam y las personas afectadas.

**Entrega indicada por la consigna:** descargar un único PDF desde el editor oficial y subir únicamente ese PDF a la carpeta Laboratorio 5 de D2L. No subir el código, capturas sueltas ni un ZIP. El archivo `LAB5-CARD-GUIDE.md` es material de apoyo y no sustituye la tarjeta oficial.

---

*DEMON PROTOCOL — Un prototipo de FPS retro para explorar decisiones basadas en reglas.*
