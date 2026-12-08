# Portafolio · Diego Eduardo Martínez Cruz

Ingeniería mecatrónica, robótica, inteligencia artificial y startups. Sitio estático en estilo de plano técnico, con una línea de manufactura 3D en el inicio, láminas de proyectos que se apilan al hacer scroll, un visor CAD con vista explosionada y una demo de AI Physics que aprende en vivo.

## Estructura

```
index.html              Página completa
assets/css/styles.css   Estilos (tema claro y oscuro)
assets/js/i18n.js       Idiomas (español, inglés, japonés y chino) y cambio de idioma
assets/js/main.js       Tema, menú con indicador deslizante, láminas apiladas, contadores y cuadrículas azules animadas
assets/js/hero.js       Motion design del inicio: nombre cinético, frase rotativa, demo de Qubiko, reloj
assets/js/cell.js       Escena 3D del inicio: línea de manufactura con cinco robots, sombras, cuadrícula azul y capa de visión artificial
assets/js/blueprint.js  Modelos CAD con vista explosionada y visor CAD (Three.js r128)
assets/js/physics.js    Demo de AI Physics: robot autobalanceado que aprende con CEM
```

No necesita compilación ni dependencias: Three.js y las fuentes se cargan desde CDN.

## Ver en local

```bash
python -m http.server 8000
```

Luego abre http://localhost:8000.

## Despliegue en Vercel

Importa este repositorio en Vercel con el preset **Other**, sin comando de build y con el directorio de salida en la raíz. Cada push a `main` publica una nueva versión.

Cuando cambies CSS o JS, sube el número de versión (`?v=2`) en `index.html` para que los navegadores descarguen los archivos nuevos.

## Editar los modelos CAD

Cada diseño está en el objeto `DESIGNS` de `assets/js/blueprint.js`. Cada pieza tiene número, nombre (`n`), material (`m`), proceso (`p`), cantidad (`q`) y dirección de explosión (`ex`). Los modelos de cohete, rover, brazo y robot de fútbol son estudios de diseño; el módulo HER-DS1 es conceptual.
