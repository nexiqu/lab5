# Changelog — DEMON PROTOCOL

## 1.14.0 — BUILD 024

### Visualización de línea de visión
- Se añade un botón para activar o desactivar la visualización de la línea de visión del jefe.
- El minimapa dibuja una línea verde cuando el camino está despejado y roja cuando una pared bloquea la visión.
- Se reutiliza la misma comprobación de visibilidad que alimenta el indicador del juego.
- Se agregan dos pruebas para escenarios con visión despejada y bloqueada; la suite crece de 44 a 46 pruebas.


## 1.13.0 — BUILD 023

### Evaluación de las sugerencias al jugador — Proyecto 3
- Se define la sugerencia contextual al jugador como la única decisión evaluada del Proyecto 3; la conducta del jefe permanece como parte del juego.
- La lógica de sugerencias se separa en una función compartida por la partida y las pruebas controladas.
- Se agregan diez situaciones y una comparación con una línea base fija que siempre recomienda «PRESIONA AL JEFE».
- Se ajusta la prioridad después de derrotar al jefe: si quedan refuerzos, la sugerencia invita a eliminarlos antes de recoger la llave.
- La suite crece de 34 a 44 pruebas.


## 1.12.0 — BUILD 022

### Límites de las sugerencias contextuales
- Cada recomendación al jugador muestra un límite específico sobre lo que el sistema no puede saber o anticipar.
- El texto del límite cambia junto con la recomendación: recarga, supervivencia, enemigos cercanos, línea de tiro y objetivos de misión.
- Se agregan dos pruebas para verificar que el límite aparezca y corresponda a la sugerencia actual; la suite pasa de 32 a 34 pruebas.


## 1.11.0 — BUILD 021

### Sugerencias contextuales al jugador
- Se añade un panel de sugerencias dentro de la partida, separado de la decisión automática del jefe.
- Las recomendaciones se basan en salud, munición, cantidad de hostiles, llave y estado de la salida.
- Cada sugerencia incluye una explicación breve y deja explícito que el jugador conserva la decisión final.
- Se agregan dos pruebas deterministas para comprobar la sugerencia inicial y el cambio al agotarse la munición; la suite pasa de 30 a 32 escenarios.

## 1.10.0 — BUILD 020

### Renovación gráfica
- Se duplican a 256×256 px las texturas de pared y se agregan micrograbados, señalética técnica, remaches y marcas de desgaste a resolución nativa.
- El suelo utiliza una rejilla proyectada en coordenadas del mapa, por lo que sus juntas siguen la perspectiva y orientación de la cámara.
- Las luminarias incorporan haces volumétricos suaves para dar profundidad al corredor.
- Aumenta la densidad de rayos hasta 720 y se activa el suavizado de muestreo; se conserva un límite de resolución para proteger el rendimiento.
- Se refina el acabado visual del lienzo, minimapa, mira, notificaciones y HUD.

## 1.9.0 — BUILD 019

### Llave y objetivo de misión
- La llave deja de estar colocada en el mapa al inicio.
- Al derrotar al jefe, la llave aparece exactamente en las coordenadas donde cayó.
- El jugador debe acercarse a ese punto para recogerla; la recogida suma 150 puntos.
- El minimapa y el render 3D muestran la llave sólo después de que el jefe la deja caer.
- El HUD diferencia «DERROTA AL JEFE», «EN SUELO» y «OBTENIDA».
- La salida informa que hay que derrotar al jefe y recoger su llave; la extracción sigue requiriendo llave + puerta.
- La suite se amplía a 30 escenarios para comprobar el drop, la recogida y el bloqueo inicial de la llave.

## 1.8.0 — BUILD 018

### Lanzadores y aparición
- Los villanos se generan exclusivamente en un radio de hasta 5,5 m alrededor del jefe, sin fallback a puntos aleatorios del mapa.
- La selección distribuye las posiciones alrededor del jefe y evita el centro exacto de la mira, las zonas peligrosas y los puntos ocupados.
- Cadencia de generación: 8 s en Cadete, 5 s en Operativo y 3 s en Pesadilla.
- Aumenta el máximo de hostiles simultáneos a 3, 4 y 5, respectivamente.
- Los lanzadores tienen sprite propio: figura encapuchada azul petróleo, máscara/visor cian, capa larga y orbe de energía. El jefe conserva el demonio rojo original.
- Barras de salud, auras y etiquetas identifican al JEFE y a los LANZADORES.
- Suite ampliada a 28 pruebas para comprobar cercanía al jefe, cadencia y generación consecutiva.

## 1.7.0 — BUILD 017

### Jefe y refuerzos
- El jefe deja de atacar directamente: su comportamiento principal es huir del jugador y mantener distancia.
- Mientras sigue activo, genera nuevos villanos según el intervalo de dificultad: 14 s, 10 s y 7 s.
- Los villanos aparecen preferentemente cerca del jefe, fuera del cono frontal del jugador.
- Los refuerzos persiguen al jugador y, al tener línea de visión, le lanzan objetos que viajan por el mapa, chocan con paredes e infligen daño.
- Eliminar al jefe detiene la generación; los villanos ya creados siguen combatiendo.
- La suite se amplía a 27 pruebas, incluyendo huida del jefe, ataque a distancia de refuerzos y generación por intervalo.

## 1.6.0 — BUILD 016

### Rendimiento
- Los sprites de demonios y objetivos se dibujan con una sola llamada, conservando la oclusión con paredes mediante una máscara de recorte basada en el z-buffer.
- Se elimina el filtro gráfico costoso durante el destello de impacto y se limita el tamaño de los sprites cercanos.
- La cámara/proyección se calcula una vez por fotograma y se reutiliza en partículas, demonios, objetivos y proyectiles.
- Se reduce la cantidad de rayos y se limita la resolución interna a 1,5× DPR para evitar renderizar píxeles innecesarios.
- El HUD se actualiza a 10 Hz y la página principal omite los cálculos del panel de IA que no está presente.
- La selección del objetivo al disparar evita cálculos angulares innecesarios.

## 1.5.0 — BUILD 015

### Jefe y combate
- El jefe lanza esferas infernales hacia la posición actual del jugador cuando lo tiene a la vista.
- Los proyectiles se desplazan por el escenario, chocan con paredes y restan salud al impactar.
- La muerte del jefe bloquea la aparición de refuerzos nuevos durante esa incursión.
- Eliminar un refuerzo reinicia el reloj para que el siguiente espere el intervalo completo.

### Ritmo de la partida
- Refuerzos cada 14 s en Cadete, 10 s en Operativo y 7 s en Pesadilla.
- Disparos del jefe cada 2,8 s, 2,45 s y 2,1 s, respectivamente.
- Suite ampliada a 25 pruebas para lanzamientos, impactos, bloqueo de refuerzos e intervalos.

## 1.4.0 — BUILD 014

### Juego
- Munición infinita: cargador de 8 disparos y reserva ilimitada; sólo es necesario recargar.
- El enemigo inicial se reubica fuera del campo frontal del jugador.
- Los refuerzos se seleccionan fuera de un cono frontal de 129,6°; el filtro también se aplica a la selección alternativa.
- Suite ampliada a 21 pruebas, incluidas reservas infinitas y apariciones fuera del frente.

### Página
- La página principal ahora contiene únicamente el menú del juego y la partida.
- Se retiran la cabecera de proyecto, el resumen académico, el panel de análisis de IA, el estado de desarrollo y los enlaces de documentación.
- La arena ocupa toda la ventana y conserva el HUD y los controles de juego.
- Caché PWA actualizada a v5.

# Changelog — DEMON PROTOCOL

## 1.3.0 — BUILD 013

### Gráficos y atmósfera
- Texturas industriales 128×128 con cuatro variantes: paneles de energía, advertencias, rejillas de ventilación y módulos de control.
- Iluminación ambiental en techo y suelo, vigas, losas, sombreado por distancia y viñeta cinematográfica.
- Partículas de polvo, resplandor de zonas peligrosas, llave y puerta de extracción con iluminación animada.
- Sprite del demonio aumentado a 128×160 con armadura, espinas, costillas, garras y núcleo luminoso.
- Mira holográfica y detalles mecanizados del arma; minimapa, HUD y paneles con nuevo acabado metálico.
- Caché PWA actualizada a v4.

## 1.2.0 — BUILD 012

### Jefe y condición de victoria
- Jefe principal con 180 HP en Cadete, 260 HP en Operativo y 360 HP en Pesadilla.
- Los disparos infligen 8 HP al jefe y 10 HP a los refuerzos; derrotarlo no termina la misión.
- La función de victoria valida que la llave esté recogida y que el jugador esté junto a la puerta de extracción.
- Suite ampliada a 19 pruebas, incluida una regresión de resistencia del jefe y salida por llave.
- Service worker usa caché v3 para distribuir esta versión.

## 1.1.0 — BUILD 011

### Juego y experiencia
- Objetivo de misión con llave y puerta de extracción; la victoria depende de recoger la llave y alcanzar la salida.
- Sistema de refuerzos periódicos con enemigos simultáneos, persecución por rutas transitables y presión creciente.
- HUD y minimapa para llave, salida, hostiles activos, refuerzos y bajas.
- Derrotar a un hostil suma puntos, pero no termina la partida.
- Suite ampliada a 18 pruebas para validar la extracción, la puerta bloqueada y el spawn de enemigos.

### Dificultad
- Cadete: dos enemigos simultáneos y refuerzos cada 11 segundos.
- Operativo: tres enemigos simultáneos y refuerzos cada 7,5 segundos.
- Pesadilla: cuatro enemigos simultáneos y refuerzos cada 5 segundos.

## 1.0.0 — BUILD 010

### Juego y experiencia
- Tres niveles de dificultad con valores diferentes de salud, daño, intervalo, detección y velocidad del enemigo.
- Minimapa en vivo con paredes, jugador, oponente, objetivos y zonas peligrosas.
- Pausa/reanudación con P, overlay de pausa y regreso al menú.
- Control opcional de cámara con ratón (Pointer Lock).
- Controles táctiles para movimiento, giro, disparo y recarga.
- Efectos de sonido sintetizados localmente con Web Audio; desactivados por defecto.
- Puntuación por objetivos y victoria, cronómetro y récord guardado en el dispositivo.
- HUD actualizado con puntuación, tiempo y récord local.

### Instalación y calidad
- Manifest PWA, icono SVG y service worker con caché offline.
- Indicador de conexión en la cabecera.
- Suite ampliada a 14 pruebas funcionales.
- Script `npm test` y workflow de GitHub Actions para sintaxis e integridad.
- README y guía de la tarjeta actualizados.

### Límites de verificación
- Suite funcional ejecutada en un entorno DOM/Canvas simulado: 14/14 aprobadas.
- Validación estática simulada de `scripts/validate.js`: 11/11 aprobadas.
- Pendiente: prueba visual real, instalación PWA y navegación offline en Chromium/Firefox/Safari.