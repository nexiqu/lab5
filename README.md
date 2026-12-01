# DEMON PROTOCOL

**Laboratorio 5 — Proyecto 3 | Oponente de juego controlado por reglas**

DEMON PROTOCOL es la propuesta de un mini *first-person shooter* (FPS) retro, inspirado en los shooters clásicos de los años noventa. El jugador debe sobrevivir en una arena mientras se enfrenta a un enemigo controlado por la aplicación.

El objetivo académico no es recrear DOOM completo, sino construir una experiencia pequeña en la que se pueda observar, probar y explicar cómo un oponente toma decisiones mediante reglas.

> **Estado del proyecto:** Partes 1 a 6 implementadas en el repositorio. La Parte 6 incorpora una suite de pruebas reproducibles en `tests.html` y `tests.js`; el modo de escenarios controlados sólo se activa en esa página y no altera la experiencia normal del juego.

## Estado actual: Partes 1 a 6

### Parte 1 — estructura inicial

- `index.html`: estructura de la página, menú inicial, área de juego, HUD y estado de desarrollo.
- `style.css`: identidad visual retro y diseño adaptable.
- `game.js`: estado del prototipo y navegación entre el menú y la pantalla de juego.

### Parte 2 — perspectiva FPS y movimiento

La arena utiliza **raycasting 2.5D** para proyectar paredes en perspectiva. Incluye mapa de celdas, movimiento hacia delante y atrás, desplazamiento lateral, giro de cámara y colisiones con paredes.

### Parte 3 — sistema de combate

Se incorporó un sistema básico de combate de práctica:

- **Disparo hitscan:** la acción de disparar comprueba si el centro de la mira apunta a un objetivo visible y dentro de la línea de visión.
- **Objetivos estáticos:** hay tres objetivos de entrenamiento; cada uno soporta tres impactos antes de desaparecer.
- **Arma y efecto de disparo:** se dibuja un arma provisional en pantalla y un destello al disparar.
- **Munición:** cargador de 8 disparos y reserva inicial de 32.
- **Recarga:** presiona R; la recarga tarda aproximadamente 1,05 segundos.
- **Salud del jugador:** comienza con 100 HP.
- **Zonas peligrosas:** dos áreas marcadas en rojo causan daño mientras el jugador permanezca sobre ellas.
- **Derrota y reinicio:** al llegar a 0 HP, la simulación termina; presiona Enter para reiniciar.

**Controles**

| Tecla / acción | Función |
|---|---|
| W / S | Avanzar / retroceder |
| A / D | Desplazarse lateralmente |
| Flecha izquierda / derecha | Girar la cámara |
| Shift | Caminar más rápido |
| Espacio o clic izquierdo sobre la arena | Disparar |
| R | Recargar |
| Esc | Volver al menú |
| Enter (tras la derrota) | Reiniciar la práctica |

**Cómo probar:** abre `index.html` en un navegador, entra a la arena, acércate a un objetivo y alinea la mira en el centro antes de disparar. Dispara tres veces para destruirlo. Usa R para recargar. Camina sobre una zona roja para comprobar la pérdida de salud. Al llegar a 0 HP puedes reiniciar con Enter.

**Límite de la Parte 3:** sus objetivos de práctica siguen siendo estáticos. La conducta dinámica del oponente se incorpora en la Parte 4.



### Parte 4 — oponente controlado por reglas

Se añadió un demonio que actúa como oponente del jugador. No utiliza servicios externos ni una API: sus acciones se seleccionan mediante condiciones programadas y observables. Al iniciar está fuera de su radio de detección (8,5 m), por lo que comienza patrullando; al acercarte y entrar en su campo de visión, te detecta.

**Información que utiliza**
- Distancia entre jugador y enemigo.
- Línea de visión calculada usando el mapa.
- Salud actual del enemigo.
- Estado de recarga del jugador.
- Distancia de ataque y tiempos de espera entre ataques.

**Acciones y reglas**

| Situación observada | Acción | Explicación |
|---|---|---|
| No detecta al jugador | Patrullar | No tiene línea de visión; continúa recorriendo su zona. |
| Detecta al jugador, pero está lejos | Perseguir | Calcula una ruta por celdas libres para acercarse. |
| Jugador a 3,15 m o menos y visible | Atacar | Intenta causar 8 HP de daño; el ataque tiene un intervalo de 1,3 s. Si el jugador está recargando, el alcance de ataque aumenta a 4,15 m. |
| Salud del enemigo igual o inferior a 24 HP y jugador visible | Retirarse | Busca una celda transitable más alejada del jugador y retrocede durante un periodo limitado. |
| Salud del enemigo llega a cero | Derrotado | La simulación termina con una pantalla de victoria. |

**Panel táctico:** el panel «Análisis del oponente» muestra estado, distancia, salud, explicación de la decisión y un historial reciente.

**Cómo probar la Parte 4**
1. Entra a la arena y observa el panel. El enemigo comienza patrullando.
2. Avanza hacia el enemigo: al entrar en su radio de detección de 8,5 m y mantener línea de visión debe cambiar de «PATRULLAR» a «PERSEGUIR».
3. Espera a que se acerque: a 3,15 m o menos y con línea de visión debe cambiar a «ATACAR» y reducir la salud del jugador en 8 HP por ataque. Si recargas dentro de 4,15 m, puede aprovechar ese momento para atacar.
4. Dispara al enemigo cuando esté en la mira: cada impacto resta 10 HP. Al quedar con 24 HP o menos, si detecta al jugador, debe retirarse.
5. Reduce su salud a cero para completar la arena. Enter reinicia la simulación.

**Pruebas manuales reproducibles para el laboratorio**
- **Prueba válida:** enemigo visible, a más de 4,15 m y con salud superior a 24 HP → «PERSEGUIR».
- **Cambio de una condición:** mantén la distancia (por ejemplo, 3,8 m), salud y línea de visión; cambia únicamente el estado de recarga del jugador de no recargando a recargando → la decisión cambia de «PERSEGUIR» a «ATACAR».
- **Otra condición:** reduce la salud del enemigo a 24 HP o menos, manteniendo al jugador visible → «RETIRARSE».
- **Repetición:** reinicia la simulación y repite el escenario inicial; debe volver a patrullar y después perseguir al detectar al jugador.

Los escenarios anteriores describen el comportamiento esperado; las capturas y los resultados finales deben obtenerse ejecutando el juego y documentarse en la tarjeta del laboratorio.



### Parte 5 — mejoras visuales y animación

Esta etapa mejora la presentación sin cambiar las reglas de decisión del enemigo.

- **Paredes industriales:** texturas procedurales de paneles metálicos, pernos, nervaduras y luces; se proyectan por columnas usando el raycasting.
- **Suelo:** juntas y líneas en perspectiva para reforzar la profundidad de la arena.
- **Demonio animado:** sprites dibujados por código con poses de reposo, desplazamiento y ataque; el ciclo cambia según el comportamiento actual.
- **Daño al enemigo:** destello visual cuando recibe un impacto y barra de salud más visible.
- **Arma en primera persona:** modelo geométrico más detallado, con manos, cañón, mira, cargador, marcas de desgaste y destello de disparo.
- **Movimiento del arma:** balanceo al caminar, retroceso al disparar y giro durante la recarga.
- **Daño al jugador:** breve viñeta roja en los bordes de la pantalla al recibir daño.
- **Interfaz:** nuevos acabados del HUD y del panel táctico, y avance visual del proyecto a la Parte 5.

**Cómo probar:** abre el juego en el navegador y entra a la arena. Gira y camina para observar el relieve de las paredes y el movimiento del arma. Acércate al demonio para ver sus distintas poses; dispara para comprobar el destello y la reacción al impacto; deja que ataque para observar la viñeta roja. Recarga con R para ver la animación del arma.

Los recursos visuales de esta etapa se generan mediante Canvas y CSS; no requieren descargar imágenes ni conectarse a servicios externos.

### Parte 6 — evaluación y pruebas reproducibles

Se incorporó una página independiente para probar el comportamiento del oponente sin depender de movimientos manuales ni de esperar a que la partida llegue a una situación concreta.

**Archivos**
- `tests.html`: interfaz de la batería de pruebas.
- `tests.js`: ejecuta los casos, compara los resultados esperados y muestra el detalle de cada prueba.
- `game.js`: expone métodos de configuración determinista únicamente cuando se carga desde `tests.html` (modo de prueba). La página principal no habilita esos métodos y conserva el comportamiento normal.

**Pruebas incluidas**
1. El enemigo patrulla cuando el jugador está fuera del radio de detección.
2. El enemigo persigue cuando detecta al jugador, pero aún no puede atacar.
3. Se modifica una sola condición —la recarga del jugador— manteniendo la distancia en 3,8 m: la decisión debe pasar de perseguir a atacar.
4. El enemigo se retira cuando su salud llega a 24 HP y ve al jugador.
5. El disparo sin munición se rechaza y no reduce el cargador.
6. Un disparo válido consume una bala y resta 10 HP al enemigo.
7. La repetición del mismo escenario genera la misma decisión y explicación.
8. La recarga restaura el cargador y descuenta la reserva correspondiente.

**Cómo ejecutar**
1. Abre `tests.html` en un navegador moderno (también está enlazado desde el pie de la página principal).
2. Presiona **EJECUTAR LAS 8 PRUEBAS**.
3. Revisa el resultado individual de cada caso y el resumen final.
4. Para la entrega, toma una captura de la página con el resumen de resultados y otra del juego mostrando el panel táctico.

La suite prepara escenarios con coordenadas y valores explícitos, pero no sustituye la inspección visual del videojuego en el navegador. En una ejecución del motor y de `tests.js` dentro de un entorno DOM/Canvas simulado, los **8 de 8 casos aprobaron**. Esta comprobación no equivale a una inspección visual real; las pruebas deben volver a ejecutarse en el navegador usado para la entrega y acompañarse de capturas.

## Objetivo

Crear un juego de navegador en el que el enemigo evalúe el estado de la partida y seleccione una acción. La aplicación debe explicar qué condición produjo cada decisión para que el comportamiento pueda comprobarse con pruebas reproducibles.

## Idea de juego

- Vista en primera persona, con estética retro de ciencia ficción.
- Una arena pequeña y un enemigo controlado por la aplicación.
- El jugador puede moverse y disparar.
- El jugador y el enemigo tienen puntos de vida.
- El arma tiene munición limitada.
- El enemigo puede **atacar**, **acercarse** o **defenderse**.
- Un panel de análisis muestra la decisión del enemigo y la razón que la activó.

## ¿Cómo decide el enemigo?

La primera versión utilizará un sistema de reglas explícitas, no una API ni un servicio externo. En cada ciclo de decisión, el enemigo revisará variables del juego, como:

- Distancia y línea de visión entre jugador y enemigo.
- Puntos de vida del enemigo.
- Estado de recarga del jugador.
- Estado de la partida y temporizadores de ataque o retirada.

### Reglas iniciales propuestas

| Condición observada | Acción del enemigo | Explicación que verá el jugador |
|---|---|---|
| El jugador está dentro del rango de ataque | Atacar | «El jugador está dentro del rango de ataque». |
| El jugador está fuera del rango de ataque, pero visible | Perseguir | «Detecté al jugador; calculo una ruta libre para acercarme». |
| El enemigo tiene 24 HP o menos y ve al jugador | Retirarse | «Mi salud es baja; busco distancia para protegerme». |
| El jugador está recargando y el enemigo puede atacar | Atacar | «El jugador está recargando y no puede disparar en este momento». |

Las reglas tendrán un orden de prioridad definido para resolver situaciones en las que más de una condición sea verdadera. Los valores exactos (por ejemplo, el rango de ataque y el umbral de poca vida) se fijarán en el código y se documentarán para poder probarlos.

## Entradas y validación

**Entradas válidas previstas**
- Movimiento permitido dentro de la arena.
- Disparo cuando el jugador tiene munición.
- Recarga cuando corresponda.

**Entradas inválidas previstas**
- Disparar cuando no queda munición.
- Ejecutar una acción no reconocida o no permitida.
- Intentar una acción incompatible con el estado actual del juego.

Ante una entrada inválida, el juego mostrará un aviso claro, no aplicará una acción imposible y conservará un estado consistente.

## Plan de pruebas del Laboratorio 5

La suite automatizada disponible en `tests.html` prepara los escenarios de forma determinista y muestra el resultado de cada comprobación. Además, antes de entregar se recomienda repetir las pruebas desde un navegador y conservar capturas de los resultados.

| Prueba | Entrada / situación | Resultado esperado |
|---|---|---|
| 1. Entrada válida | Jugador dentro del rango y enemigo con vida suficiente | El enemigo ataca y explica que el jugador está dentro del rango. |
| 2. Cambiar una condición | Mantener al jugador a 3,8 m y activar únicamente el estado de recarga | La decisión cambia de perseguir a atacar porque el alcance se amplía mientras el jugador recarga. |
| 3. Entrada inválida | Intentar disparar sin munición | El juego muestra un aviso y no ejecuta el disparo. |
| 4. Repetición | Restaurar exactamente el escenario de la prueba 1 | El enemigo vuelve a atacar por la misma regla. |

Para la comparación de la prueba 2 se modificará **una sola condición**: el estado de recarga del jugador. La distancia (3,8 m), la salud del enemigo y la línea de visión se mantienen iguales; sólo cambia `reloading` de `false` a `true`.

## Relación con los requisitos del laboratorio

| Requisito | Cómo se abordará |
|---|---|
| Aplicación que decide | Oponente de juego controlado por reglas. |
| Entrada válida | Acciones permitidas del jugador en la arena. |
| Decisión y explicación | Acción elegida por el enemigo y condición que la activó. |
| Cambio de una condición | Cambiar únicamente el estado de recarga, manteniendo distancia, salud y línea de visión. |
| Entrada inválida | Disparo sin munición u otra acción no permitida; mostrar aviso y no ejecutar. |
| Repetición de una prueba | La suite restaura el mismo escenario y compara decisión y explicación. |
| Personas afectadas | Un comportamiento incorrecto puede frustrar al jugador o hacer que el combate sea injusto. |
| Qué falta comprobar | Ejecutar la suite en el navegador de entrega, inspeccionar la experiencia visual y guardar las capturas solicitadas. |

**Importante:** el caso del filtro de spam de las clases 23 y 24 también debe responderse en la tarjeta del Laboratorio 5. Es una parte obligatoria del laboratorio, aunque el proyecto sea un videojuego.

## Alcance de la primera versión

Para mantener el proyecto realizable, la primera versión se limitará a:

1. Una arena.
2. Un jugador.
3. Un oponente controlado por reglas.
4. Cuatro comportamientos: patrullar, perseguir, atacar y retirarse.
5. Indicadores de vida y munición.
6. Panel de explicación de decisiones.
7. Validación de entradas.
8. Escenarios de prueba reproducibles.

## Tecnologías previstas

- **HTML** para la estructura.
- **CSS** para la interfaz y la estética retro.
- **JavaScript** para el raycasting, el movimiento, las colisiones, el sistema de combate, los sprites procedurales y la lógica del oponente basada en reglas.
- Ejecución local en un navegador, sin claves de API ni servicios de pago.

## Impacto y límites

El juego es una simulación de entretenimiento. El enemigo no comprende la situación como una persona: sigue las reglas programadas y sólo considera las variables que se hayan incluido. Por eso puede tomar decisiones repetitivas o inadecuadas cuando aparece una situación no contemplada.

Antes de confiar en el comportamiento del oponente, habrá que probar diferentes distancias, niveles de vida, estados del jugador y combinaciones de condiciones, además de comprobar que las entradas inválidas no alteren la partida.

## Autoría y entregables

Este repositorio corresponde al proyecto del Laboratorio 5. La tarjeta PDF de entrega deberá incluir las capturas solicitadas, las explicaciones de las pruebas, el enlace a este repositorio público y el enlace al commit de la versión probada.

---

*DEMON PROTOCOL — Un prototipo de FPS retro para explorar decisiones basadas en reglas.*
