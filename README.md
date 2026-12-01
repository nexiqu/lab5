# DEMON PROTOCOL

**Laboratorio 5 — Proyecto 3 | Oponente de juego controlado por reglas**

DEMON PROTOCOL es un prototipo de *first-person shooter* (FPS) retro para navegador. El jugador explora una instalación industrial, derrota al jefe para obtener la llave que deja caer y debe llegar a la puerta de extracción mientras los lanzadores que invocó siguen atacando. Los enemigos pueden eliminarse para obtener puntos, pero derrotar a uno no termina la partida.

El objetivo académico es hacer visible y comprobable una decisión automática, no recrear DOOM completo. La simulación utiliza datos inventados, no necesita APIs, claves ni servicios de pago y no interviene en decisiones reales de salud, trabajo, dinero o castigos.

## Estado de entrega

**BUILD 020: la arena recibe una mejora gráfica de alta definición: suelo con perspectiva ligada al mapa, paneles metálicos con microdetalle nativo, haces de luz volumétricos y renderizado más nítido. Se conserva la misión de la llave: ya no está disponible desde el inicio. El jefe la deja caer al ser derrotado y el jugador debe recogerla donde cayó para desbloquear la extracción.** La implementación contiene movimiento FPS, combate, tres dificultades, minimapa, pausa, ratón opcional, controles táctiles, sonido opcional, puntuación, récord local, cronómetro, soporte PWA offline y una suite de treinta y dos pruebas. La condición de victoria es recuperar la llave y alcanzar la salida; los enemigos reaparecen como refuerzos y no se agotan al derrotar al primero. La interfaz incluye una sugerencia contextual para el jugador, su explicación y un recordatorio de que la decisión final es humana. La recomendación usa reglas transparentes sobre salud, munición, hostiles y estado de la misión.

> **Validación:** GitHub Actions ejecuta comprobaciones de sintaxis e integridad del proyecto. La suite contiene 30 escenarios registrados, incluidos derrota del jefe, aparición y recogida de la llave, puerta y extracción; la suite de navegador no se considera ejecutada hasta abrir `tests.html` y pulsar su botón. La inspección visual, el balance, la instalación PWA y el modo offline deben confirmarse en un navegador real.

### Parte 7 — integración y QA

Se integró la interfaz académica con el motor del juego: el panel distingue las variables de entrada, la sugerencia, la explicación y el límite del sistema junto con la decisión del jugador. Los indicadores de distancia, salud, visibilidad y recarga se mantienen sincronizados durante la partida. El modo de pruebas sigue aislado y no activa sus controles en la versión normal.

La documentación, el changelog y la guía de respuestas están en el repositorio. La versión mejorada está identificada en el enlace al commit incluido abajo. Queda comprobar visualmente el juego, probar la instalación PWA y el modo offline en un navegador real e insertar las capturas en la tarjeta oficial.

**Historial de versiones:** https://github.com/nexiqu/lab5/commits/main

### BUILD 008–010 — expansión integral de la experiencia

- Materiales industriales de 256×256 px con cuatro variantes, micrograbados, señalética y remaches; suelo con juntas proyectadas según la posición y orientación del jugador, haces de luz suaves, sombras, partículas de polvo y halos de energía.
- Tres dificultades: Cadete, Operativo y Pesadilla, que cambian la resistencia, daño, alcance de detección y velocidad del oponente.
- Minimapa en tiempo real con paredes, jugador, demonios, llave, salida y zonas peligrosas.
- Pausa con P o con el botón correspondiente; reanudar o volver al menú.
- Control opcional de cámara con ratón mediante Pointer Lock; las flechas siguen disponibles.
- Controles táctiles para movimiento, giro, disparo y recarga en pantallas pequeñas.
- Sonido procedural opcional generado localmente con Web Audio; comienza desactivado y no usa archivos ni servicios externos.
- Puntuación por bajas, recuperación de llave y extracción; récord persistente local y cronómetro de sesión.
- Aplicación web progresiva con manifest, icono vectorial y service worker para abrir el juego y las pruebas sin conexión después de la primera carga.
- Ajustes responsive y accesibles con controles visibles, etiquetas y estados.
- Suite ampliada a treinta escenarios: IA, combate, validación, dificultad, llave, puerta, extracción y refuerzos.

## Objetivo de la incursión

1. **Derrota al jefe.** Al caer, deja la llave de acceso en el lugar donde fue eliminado.
2. **Recoge la llave del jefe** acercándote al punto donde cayó. La llave aparece en el minimapa sólo después de derrotarlo. Los lanzadores que ya generó siguen atacando; eliminar otros enemigos da puntos, pero no sustituye este objetivo.
3. **Regresa a la puerta de extracción** del sector superior derecho. La puerta permanece bloqueada hasta recoger la llave. Acercarse con la llave activa la extracción y completa el nivel.

Derrotar al jefe hace aparecer la llave; recogerla suma 150 puntos y completar la extracción suma 500. La munición es ilimitada: cargador de 8 disparos y recarga manual con R. El jefe huye para ganar distancia y generar nuevos villanos. Los villanos aparecen sólo en un radio máximo de 5,5 m alrededor del jefe, con un diseño encapuchado azul/cian claramente distinto. Persiguen al jugador y le lanzan objetos cuando tienen línea de visión. Si el jefe muere, no se generan más; los que ya estaban activos permanecen.

| Dificultad | Villano nuevo cada | Máximo simultáneo | Salud inicial del villano | Daño por objeto |
|---|---:|---:|---:|---:|
| **Cadete** | 8 s | 3 | 28 HP | 4 HP |
| **Operativo** | 5 s | 4 | 34 HP | 6 HP |
| **Pesadilla** | 3 s | 5 | 40 HP | 8 HP |

Los refuerzos aumentan gradualmente su resistencia durante una partida larga. Cada vez que eliminas uno, el reloj vuelve a cero y empieza a contar el intervalo completo antes de que pueda aparecer otro. El minimapa distingue al jefe y a los lanzadores desde el inicio; la llave sólo aparece allí después de derrotar al jefe.

## Las cuatro partes de la pantalla

| Parte | Qué muestra DEMON PROTOCOL |
|---|---|
| **Entrada** | Distancia entre jugador y enemigo, salud del oponente, línea de visión y estado de recarga del jugador. |
| **Sugerencia** | La acción que el jefe elige: HUIR para mantener distancia del jugador. |
| **Por qué** | Una explicación textual de la condición que activó esa acción; el panel también guarda un historial reciente. |
| **Límite y quién decide** | El oponente sólo evalúa las variables programadas. El jugador decide cómo responder: moverse, atacar, recargar, ignorar la sugerencia o salir de la arena. |

## El jefe y los lanzadores que genera

El jefe no lanza proyectiles ni combate de frente. Su objetivo es **HUIR** del jugador, mantener distancia y ganar tiempo para invocar nuevos villanos.

Los villanos aparecen únicamente en las inmediaciones del jefe: el punto de aparición está a un máximo de 5,5 m de él. El sistema evita colocarlos en el centro exacto de la mira, sobre zonas peligrosas o encima de otro personaje. No recurre a puntos aleatorios del resto del mapa.

Los lanzadores tienen una apariencia completamente distinta: son figuras encapuchadas de túnica azul petróleo, máscara con visor cian, núcleo de energía y un orbe luminoso en la mano. El jefe conserva su aspecto demoníaco rojo con cuernos. Las barras de salud y las auras también distinguen a ambos: rojo para el jefe y cian para los lanzadores.

Los lanzadores persiguen al jugador cuando no tienen línea de visión. Cuando lo tienen dentro de su alcance de 7,2 m, se detienen y le arrojan objetos visibles. Los objetos viajan por el escenario, se detienen al chocar con una pared e infligen daño al impactar.

| Dificultad | Salud del jefe | Salud del lanzador | Daño por objeto | Lanzamiento cada | Nuevo lanzador cada | Máximo de hostiles |
|---|---:|---:|---:|---:|---:|---:|
| **Cadete** | 180 HP | 28 HP | 4 HP | 2,8 s | 8 s | 3 |
| **Operativo** | 260 HP | 34 HP | 6 HP | 2,45 s | 5 s | 4 |
| **Pesadilla** | 360 HP | 40 HP | 8 HP | 2,1 s | 3 s | 5 |

El máximo incluye al jefe. Al llegar a ese límite no se invoca otro lanzador hasta que haya espacio. Cuando se elimina uno, el reloj de generación vuelve a empezar. Si el jefe muere, la generación se detiene definitivamente durante esa incursión, pero los lanzadores que ya estaban activos continúan atacando.

| Condición | Acción | Explicación |
|---|---|---|
| El jefe sigue activo | **HUIR** | Busca rutas transitables para aumentar la distancia con el jugador. |
| El jefe sigue activo y hay espacio | **GENERAR LANZADOR** | Invoca un villano alrededor de sí mismo al cumplirse el intervalo de dificultad. |
| Un lanzador no tiene línea de visión o está fuera de alcance | **PERSEGUIR** | Calcula una ruta para acercarse al jugador. |
| Un lanzador ve al jugador dentro de 7,2 m | **LANZAR OBJETO** | Ataca a distancia con daño y cadencia según la dificultad. |
| La salud del jefe llega a cero | **GENERACIÓN DETENIDA** | No aparecen más lanzadores; los existentes siguen atacando. |

Cada disparo acertado resta 8 HP al jefe principal y 10 HP a los refuerzos. El jugador comienza con 100 HP, un cargador de 8 disparos con reserva infinita; la recarga dura 1,05 s. Cada blanco opcional destruido suma 50 puntos, eliminar un enemigo suma 100, derrotar al jefe libera la llave, recogerla suma 150 y completar la extracción suma 500. Eliminar enemigos nunca es la condición de victoria.

## Tres escenarios principales

| Escenario | Qué ocurre | Resultado esperado |
|---|---|---|
| **1. El jugador se acerca al jefe** | El jefe calcula una ruta hacia una zona más alejada. | **HUIR**; no lanza objetos. |
| **2. Un villano ve al jugador a 7,2 m o menos** | El villano deja de acercarse y lanza un objeto que atraviesa el espacio libre y choca con paredes. | **LANZAR OBJETO**; el daño depende de la dificultad. |
| **3. El jugador elimina al jefe** | El jefe deja de generar refuerzos. | **GENERACIÓN DETENIDA**; los villanos existentes siguen atacando. |

## Suite de pruebas

Abre `tests.html` o usa el enlace «ABRIR SUITE DE PRUEBAS» en la página principal. Pulsa **EJECUTAR LAS 32 PRUEBAS**. En tu computadora, ejecuta `npm test` para validar sintaxis e integridad estática antes de publicar.

La suite conserva escenarios para movimiento, disparo, recarga, dificultad, llave y extracción; también comprueba que el jefe huya, que los villanos lancen objetos con daño correcto, que los objetos puedan impactar al jugador y que el jefe deje de generar refuerzos al ser eliminado. Las dos pruebas nuevas verifican que la sugerencia contextual aparezca y cambie cuando se agota la munición.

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
