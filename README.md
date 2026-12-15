# Portafolio · Diego Eduardo Martínez Cruz

Ingeniería mecatrónica, robótica, inteligencia artificial y startups. Sitio estático en estilo de plano técnico, con una línea de manufactura 3D en el inicio, una pestaña por sección, un visor de proyectos con mini pestañas, un visor CAD con vista explosionada, una biblioteca CAD, una demo de AI Physics que aprende en vivo y un laboratorio de simulación con cuatro robots.

## Estructura

```
index.html              Página completa
assets/css/styles.css   Estilos (tema claro y oscuro)
assets/js/intro.js      Tarjeta de presentación (celular): un dron la entrega, dos brazos la sostienen, un pórtico la graba con láser y una cámara la inspecciona
assets/js/i18n.js       Idiomas (español, inglés, japonés y chino) y cambio de idioma
assets/js/main.js       Tema, pestañas con transición, menú con píldora elástica, apariciones al hacer scroll, láminas apiladas, contadores y cuadrículas azules animadas
assets/js/hero.js       Motion design del inicio: nombre cinético, frase rotativa, demo de Qubiko, reloj
assets/js/cell.js       Escena 3D del inicio: línea de manufactura con cinco robots, sombras, cuadrícula azul y capa de visión artificial
assets/js/blueprint.js  Modelos CAD con vista explosionada y visor CAD (Three.js r128)
assets/js/projects.js   Visor de proyectos: cada proyecto se abre en una mini pestaña con su ficha completa (#p-qubiko)
assets/js/cadlib.js     Biblioteca CAD: renders con «Ver más» y una ficha técnica por modelo
assets/js/physics.js    Demo de AI Physics: robot autobalanceado que aprende con CEM
assets/js/simlab.js     Laboratorio de simulación: bípedo, MicroDuck, perro robot y rover (Three.js r128)
assets/js/motion.js     Microinteracciones: relleno de botones desde el cursor, borde de luz en tarjetas, fotos con fundido y cinta de logos que sigue al scroll
assets/img/             Capturas de proyectos; cad/ tiene los renders de la biblioteca y sim/ las capturas del laboratorio
```

No necesita compilación ni dependencias: Three.js y las fuentes se cargan desde CDN.

## Navegación

Cada sección es una pestaña con su propio enlace (`#perfil`, `#startups`, `#ingenieria`, `#diseno`…). Los enlaces a un elemento dentro de una sección también funcionan: `#simlab` abre Ingeniería y baja al laboratorio, `#cad-lib` abre la biblioteca CAD.

El visor de proyectos abre cada proyecto en una mini pestaña con resumen, ficha técnica, cifras, cómo funciona, tecnologías y proyectos relacionados. Se pueden abrir varias pestañas, compararlas, minimizarlas y compartir el enlace de cada una (`#p-donrover`, `#p-sim-rover`).

## Ver en local

```bash
python -m http.server 8000
```

Luego abre http://localhost:8000.

## Despliegue en Vercel

Importa este repositorio en Vercel con el preset **Other**, sin comando de build y con el directorio de salida en la raíz. Cada push a `main` publica una nueva versión.

Cuando cambies CSS o JS, sube el número de versión (`?v=19`) en `index.html` para que los navegadores descarguen los archivos nuevos.

## Tarjeta de presentación

En celular, al abrir el portafolio en el inicio aparece primero una tarjeta de presentación que arma una pequeña línea robótica en unos 4.5 segundos:

1. **Entrega:** un dron trae la tarjeta en blanco colgando de cuatro cables y dos brazos colaborativos la toman con ventosas.
2. **Grabado:** los brazos la levantan y el pórtico de arriba graba el texto con láser, de izquierda a derecha.
3. **Inspección:** una cámara la revisa, aparece el recuadro de detección y el sello de calidad.
4. **Listo:** la cámara se acerca a la tarjeta y queda flotando; se puede inclinar con el dedo o con el giroscopio.

Tocar la tarjeta abre el portafolio con una transición de puertas. Un toque en el escenario adelanta el armado; **Saltar** o la tecla Escape la cierran en cualquier momento.

- Sale una vez por sesión, en pantallas de hasta 760 px de ancho (o celulares en horizontal) y solo si el enlace no apunta a otra sección.
- Con `?tarjeta` en la URL aparece siempre, también en computadora (`https://…/?tarjeta`).
- En Contacto, el botón **Ver mi tarjeta de presentación** la vuelve a mostrar.
- Con movimiento reducido aparece ya armada y sin animación.
- Si el script falla o tarda en cargar, la página se muestra igual: la tarjeta nunca deja a nadie atrapado.

El texto de la tarjeta está en `index.html` (dentro de `#iCard`); el puesto y el área se traducen con las claves `card.role` y `card.field` de `i18n.js`, y los textos del tablero con las claves `intro.*`. La línea de tiempo (`TL`) y las medidas de la escena están al inicio de `assets/js/intro.js`.

## Movimiento

Las curvas de movimiento viven en variables de `styles.css`: `--ease-x` para salidas suaves y `--spring`, `--spring-soft` y `--spring-pop` para resortes (curvas `linear()` calculadas a partir de un resorte amortiguado, con una curva de respaldo para navegadores sin soporte).

- **Cambio de pestaña:** View Transitions. La página anterior se encoge y se desenfoca sobre un fondo de escenario; la nueva entra de lado con un resorte (hacia la izquierda o la derecha según el orden de las pestañas).
- **Apariciones:** cada bloque sube, se enfoca y crece un poco al entrar en pantalla, en cascada; los títulos suben palabra por palabra desde una máscara (en japonés y chino, línea completa).
- **Visor de proyectos:** la ventana crece desde la tarjeta que lo abrió, se encoge hacia el dock al minimizar y baja con un fundido al cerrar.
- **Menú:** la píldora activa se estira hacia la pestaña nueva y se recoge al llegar; otra más tenue sigue al cursor.
- **Índice:** se abre en un círculo que nace en su botón.

Con movimiento reducido (`prefers-reduced-motion`) todo aparece sin animación.

## Editar los modelos CAD

Cada diseño está en el objeto `DESIGNS` de `assets/js/blueprint.js`. Cada pieza tiene número, nombre (`n`), material (`m`), proceso (`p`), cantidad (`q`) y dirección de explosión (`ex`). Los modelos de cohete, rover, brazo y robot de fútbol son estudios de diseño; el módulo HER-DS1 es conceptual.

## Editar los proyectos del visor

Cada proyecto es una entrada del arreglo `LIST` en `assets/js/projects.js`: `id`, grupo, pestaña, título, resumen, chips, enlaces, imagen, ficha técnica (`spec`), cifras (`metrics`), secciones (`secs`), tecnologías (`tags`) y relacionados (`rel`). Los textos van en los cuatro idiomas con `T('es', 'en', 'ja', 'zh')` o con una clave de `i18n.js` (`'@q.desc'`).

## Biblioteca CAD

Los modelos están en el arreglo `M` de `assets/js/cadlib.js`, con su render en `assets/img/cad/` (imagen completa y miniatura `-t`). Las fichas describen solo lo que se ve en cada render: no llevan cotas, masas ni materiales de ingeniería.

## Laboratorio de simulación

`assets/js/simlab.js` construye la escena la primera vez que el laboratorio entra en pantalla. Incluye:

- Cuatro robots: humanoide bípedo (19 GDL), MicroDuck (14 GDL), perro robot (12 GDL) y rover marciano (21 GDL), con marchas por fase, cinemática inversa analítica y recuperación ante empujones.
- Rover con suspensión rocker-bogie, dirección en las cuatro esquinas, ruta al estilo Nav2 y un brazo que planea su trayectoria, toma muestras y las guarda (al estilo MoveIt).
- LiDAR 3D de 16 anillos en el perro y LiDAR 2D en el rover; cámara a bordo con filtro Sobel y detecciones con distancia.
- HUD con tópicos estilo ROS 2 (`/clock`, `/odom`, `/imu`, `/scan`, `/points`, `/joint_states`), ejes TF, tema claro y oscuro, y pausa automática con movimiento reducido.

Es una réplica interactiva en el navegador: los valores que muestra son los del modelo simulado, no mediciones de un robot físico.
