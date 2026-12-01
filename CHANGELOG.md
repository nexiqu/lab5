# Changelog — DEMON PROTOCOL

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