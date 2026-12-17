# Invasores

Juego de naves espaciales para el navegador, hecho con **HTML, CSS y JavaScript** (canvas). Sin librerías ni instalación: se juega directamente en la web, también en el móvil.

**[▶ Jugar ahora](https://vini-cio.github.io/InvasoresEspaciales/)**

| Pantalla de inicio | Partida |
| --- | --- |
| ![Pantalla de inicio](docs/inicio.png) | ![Partida en curso](docs/captura.png) |

> En una constelación muy, muy lejana, debes derrotar a todas las naves enemigas para volver a tu planeta. ¿Podrás llegar sano y salvo?

## Cómo jugar

| Acción | Teclado | Móvil |
| --- | --- | --- |
| Moverse | `←` `→` o `A` `D` | Botones ◀ ▶ |
| Disparar | `Espacio` | Botón DISPARO |
| Empezar / reintentar | `Intro` | Tocar la pantalla |
| Pausa | `P` o `Esc` | Botón ⏸ |
| Sonido | `M` | Botón 🔊 |

Recoge las cápsulas que sueltan algunos enemigos:

- **3×**: disparo triple durante 10 segundos
- **E**: escudo que aguanta un impacto
- **♥**: vida extra (hasta 5)

## Características

- **Oleadas infinitas**: cada una empieza más abajo, la formación acelera al quedar menos enemigos y disparan más rápido.
- **Vidas e invulnerabilidad**: tienes 3 vidas y, tras un impacto, unos segundos de invulnerabilidad.
- **Puntuación por fila** y bonus al superar cada oleada; el récord se guarda en el navegador.
- **Efectos**: explosiones con partículas, temblor de pantalla y fondo de estrellas en paralaje.
- **Sonido sin archivos**: los efectos se generan con Web Audio.
- **Se pausa solo** al cambiar de pestaña.
- **Misma velocidad en cualquier pantalla** (60 Hz, 120 Hz, 144 Hz…): el movimiento se calcula con el tiempo real entre fotogramas.
- **Accesibilidad**: respeta `prefers-reduced-motion` (sin temblor y con menos partículas).

## Ejecutarlo en local

```bash
git clone https://github.com/Vini-cio/InvasoresEspaciales.git
cd InvasoresEspaciales
open index.html        # macOS · en Linux: xdg-open index.html
```

## Estructura

```
index.html      página del juego
estilos.css     diseño de la página y controles táctiles
js/juego.js     lógica del juego, dibujo y controles
js/sonido.js    efectos de sonido con Web Audio
src/            sprites de la nave y los ovnis
```

## Licencia

[MIT](LICENSE) © Vini-cio
