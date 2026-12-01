# DEMON PROTOCOL

**Laboratorio 5 — Proyecto 3 | Oponente de juego controlado por reglas**

DEMON PROTOCOL es la propuesta de un mini *first-person shooter* (FPS) retro, inspirado en los shooters clásicos de los años noventa. El jugador debe sobrevivir en una arena mientras se enfrenta a un enemigo controlado por la aplicación.

El objetivo académico no es recrear DOOM completo, sino construir una experiencia pequeña en la que se pueda observar, probar y explicar cómo un oponente toma decisiones mediante reglas.

> **Estado del proyecto:** Partes 1 y 2 implementadas en el repositorio. La Parte 2 incorpora un escenario 2.5D por raycasting, movimiento en primera persona, giro de cámara y colisiones con paredes. El combate y el oponente todavía no están implementados.

## Estado actual: Parte 1 y Parte 2

### Parte 1 — estructura inicial

- `index.html`: estructura de la página, menú inicial, área de juego, HUD y estado de desarrollo.
- `style.css`: identidad visual retro y diseño adaptable.
- `game.js`: estado del prototipo y navegación entre el menú y la pantalla de juego.

### Parte 2 — perspectiva FPS y movimiento

La arena ahora utiliza **raycasting 2.5D** para proyectar las paredes del mapa en perspectiva desde la posición y dirección del jugador. Esta técnica crea una vista similar a los shooters clásicos sin requerir un motor 3D completo.

Incluye:

- Mapa de celdas con paredes y pasillos.
- Proyección de paredes mediante raycasting.
- Suelo y techo con líneas de perspectiva.
- Movimiento hacia delante y atrás.
- Desplazamiento lateral.
- Giro de cámara.
- Colisiones para impedir que el jugador atraviese paredes.
- Indicadores de posición y dirección.

**Controles**

| Tecla | Acción |
|---|---|
| W / S | Avanzar / retroceder |
| A / D | Desplazarse lateralmente |
| Flecha izquierda / derecha | Girar la cámara |
| Shift | Caminar más rápido |
| Esc | Volver al menú |

**Cómo probar:** abre `index.html` en un navegador, pulsa «Entrar a la arena» y utiliza el teclado para recorrer el mapa. Comprueba que el jugador puede girar, desplazarse y que las paredes bloquean el movimiento. Pulsa `Esc` para regresar al menú.

**Límites de esta versión:** todavía no hay disparos, armas, enemigos, sistema de vida ni inteligencia artificial. La vista es 2.5D por raycasting, no un entorno 3D poligonal.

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

- Distancia entre el jugador y el enemigo.
- Puntos de vida del enemigo.
- Estado del jugador (por ejemplo, si está recargando).
- Estado de la partida.

### Reglas iniciales propuestas

| Condición observada | Acción del enemigo | Explicación que verá el jugador |
|---|---|---|
| El jugador está dentro del rango de ataque | Atacar | «El jugador está dentro del rango de ataque». |
| El jugador está fuera del rango de ataque | Acercarse | «El jugador está demasiado lejos; voy a acercarme». |
| El enemigo tiene poca vida | Defenderse | «Tengo poca vida; priorizo defenderme». |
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

Las pruebas se ejecutarán en la aplicación y se guardarán con sus entradas y resultados. Los valores de esta tabla son escenarios previstos; se completarán con los resultados reales cuando la versión funcional esté lista.

| Prueba | Entrada / situación | Resultado esperado |
|---|---|---|
| 1. Entrada válida | Jugador dentro del rango y enemigo con vida suficiente | El enemigo ataca y explica que el jugador está dentro del rango. |
| 2. Cambiar una condición | Mantener todo igual y colocar al jugador fuera del rango | El enemigo se acerca; el cambio se debe únicamente a la distancia. |
| 3. Entrada inválida | Intentar disparar sin munición | El juego muestra un aviso y no ejecuta el disparo. |
| 4. Repetición | Restaurar exactamente el escenario de la prueba 1 | El enemigo vuelve a atacar por la misma regla. |

Para la comparación del paso 2 se modificará **una sola condición**: la distancia del jugador respecto del enemigo. Se mantendrán iguales las demás variables y las reglas.

## Relación con los requisitos del laboratorio

| Requisito | Cómo se abordará |
|---|---|
| Aplicación que decide | Oponente de juego controlado por reglas. |
| Entrada válida | Acciones permitidas del jugador en la arena. |
| Decisión y explicación | Acción elegida por el enemigo y condición que la activó. |
| Cambio de una condición | Variar únicamente la distancia para comprobar el cambio de acción. |
| Entrada inválida | Disparo sin munición u otra acción no permitida; mostrar aviso y no ejecutar. |
| Repetición de una prueba | Repetir el mismo estado inicial y verificar la decisión esperada. |
| Personas afectadas | Un comportamiento incorrecto puede frustrar al jugador o hacer que el combate sea injusto. |
| Qué falta comprobar | Que las reglas funcionen en distintos estados, que las entradas inválidas se rechacen y que las decisiones sean consistentes. |

**Importante:** el caso del filtro de spam de las clases 23 y 24 también debe responderse en la tarjeta del Laboratorio 5. Es una parte obligatoria del laboratorio, aunque el proyecto sea un videojuego.

## Alcance de la primera versión

Para mantener el proyecto realizable, la primera versión se limitará a:

1. Una arena.
2. Un jugador.
3. Un tipo de enemigo.
4. Tres acciones posibles del enemigo: atacar, acercarse y defenderse.
5. Indicadores de vida y munición.
6. Panel de explicación de decisiones.
7. Validación de entradas.
8. Escenarios de prueba reproducibles.

## Tecnologías previstas

- **HTML** para la estructura.
- **CSS** para la interfaz y la estética retro.
- **JavaScript** para el raycasting, el movimiento, las colisiones y la futura lógica del oponente.
- Ejecución local en un navegador, sin claves de API ni servicios de pago.

## Impacto y límites

El juego es una simulación de entretenimiento. El enemigo no comprende la situación como una persona: sigue las reglas programadas y sólo considera las variables que se hayan incluido. Por eso puede tomar decisiones repetitivas o inadecuadas cuando aparece una situación no contemplada.

Antes de confiar en el comportamiento del oponente, habrá que probar diferentes distancias, niveles de vida, estados del jugador y combinaciones de condiciones, además de comprobar que las entradas inválidas no alteren la partida.

## Autoría y entregables

Este repositorio corresponde al proyecto del Laboratorio 5. La tarjeta PDF de entrega deberá incluir las capturas solicitadas, las explicaciones de las pruebas, el enlace a este repositorio público y el enlace al commit de la versión probada.

---

*DEMON PROTOCOL — Un prototipo de FPS retro para explorar decisiones basadas en reglas.*
