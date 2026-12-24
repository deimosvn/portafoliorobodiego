# Luces con DiscoDMX 6.11: guía de configuración

Equipo que se ve en las fotos: 4 cabezas móviles "BEAM / BEAM & SPOT", 4 Thor PAR 54x3w RGBW I e interfaz USB-DMX Disco.

**Marcas de confianza:** ✅ visto en tus fotos o tu manual · 🔎 de manuales de equipos parecidos, hay que probarlo · ❓ no confirmado

## 0. Antes de encender

- **No conectes todo a la misma barra.** Cada PAR consume 180 W ✅ y un beam 230 suele consumir más de 300 W 🔎. Los ocho juntos rondan los 2,000 W, demasiado para una barra común de 15 A a 127 V. Reparte en dos circuitos distintos y revisa el consumo en la etiqueta de cada beam.
- En la foto hay clavijas de corriente sueltas junto a la barra: comprueba que los 4 PAR tengan corriente.
- Quita el seguro mecánico de giro (pan) e inclinación (tilt), si lo tienen, y deja libre el espacio alrededor de la cabeza.
- El beam no debe apuntar a personas ni a objetos cercanos. La etiqueta pide al menos 0.20 m a materiales inflamables, indica hasta 120 °C en la superficie y muestra un icono de 12 m ✅. Aléjalos de los tenis y las gorras.
- Si es de lámpara de descarga: apaga la lámpara y deja los ventiladores trabajando 10 minutos antes de cortar la corriente.

## 1. Cableado

    Laptop --USB--> caja Disco --> Beam 1 --> Beam 2 --> Beam 3 --> Beam 4 --> PAR 1 --> PAR 2 --> PAR 3 --> PAR 4 --> terminador 120 ohm

- Una sola cadena: DMX OUT de un aparato al DMX IN del siguiente. No uses cables "Y".
- La caja tiene dos conectores XLR. Usa la salida DMX del universo 1 (lee la etiqueta de la caja).
- El terminador es un conector XLR macho con una resistencia de 120 ohm entre los pines 2 y 3. Ayuda si hay parpadeos.

## 2. Dirección en cada aparato

| Aparato | Modo | Dirección | Canales que ocupa |
|---|---|---|---|
| Beam 1 | 16 canales | **001** | 1-16 |
| Beam 2 | 16 canales | **017** | 17-32 |
| Beam 3 | 16 canales | **033** | 33-48 |
| Beam 4 | 16 canales | **049** | 49-64 |
| PAR 1 | 8 canales | **A065** | 65-72 |
| PAR 2 | 8 canales | **A073** | 73-80 |
| PAR 3 | 8 canales | **A081** | 81-88 |
| PAR 4 | 8 canales | **A089** | 89-96 |

**Beam:** MENU, busca la dirección DMX (*DMX address* / *Set up*) con UP/DOWN, ENTER, cambia el número, ENTER. En *Channel mode* elige *Standard 16CH*, no *20CH* 🔎. El modo debe ser DMX, no *Auto* ni *Sound*.

**PAR Thor:** 8 canales ✅. En la pantalla, busca la opción que empieza con **A** (A001) y cámbiala con UP/DOWN 🔎. Otras opciones suelen ser modos automáticos o de audio y no obedecen a la PC.

Si un beam solo funciona en 20 canales, usa 1, 21, 41, 61 y los PAR en 81, 89, 97, 105.

## 3. Registrar las luces en el programa (Patch)

Ya existen los perfiles `Beam 230.FIX` y `thor led.FIX` ✅, así que **pruébalos antes de crear otros**.

1. Conecta la caja al USB y abre DiscoDMX. El título debe decir *USB TO DMX Activated* ✅.
2. **save**: guarda una copia del show actual con otro nombre. Luego **new** para empezar uno limpio.
3. **patch** > **Load/Patch New Fixture**.
4. En la lista elige la carpeta donde están los dos perfiles y luego `Beam 230.FIX`. Agrega 4, con inicio en 1, 17, 33 y 49.
5. Repite con `thor led.FIX`: 4 aparatos, con inicio en 65, 73, 81 y 89.
6. Comprueba que las direcciones del programa sean iguales a las de cada aparato.
7. **save** y usa un nombre nuevo, por ejemplo `luces-4beam-4par`.

## 4. Revisar o crear los perfiles

En **patch** se abre el *Fixture Editor*. Carga el perfil y compara sus canales con estas tablas. Si están mal, corrige y usa **Update Loaded Fixture Profile**; si no hay perfil, **Create New Fixture Profile**.

### Thor PAR (8 canales)

El manual que fotografiaste confirma los 8 canales, pero la tabla no aparece en esa página. **Búscala en las hojas siguientes: manda sobre esta.** Esta es de otros PAR 54x3 🔎:

| Canal | Función | Valor inicial |
|---|---|---|
| 1 | Dimmer general | 255 |
| 2 | Estrobo | 0 |
| 3 | Programas (0 = control manual) | **0** |
| 4 | Velocidad de programas | 0 |
| 5 | Rojo | 0 |
| 6 | Verde | 0 |
| 7 | Azul | 0 |
| 8 | Blanco | 0 |

Channels used: `8` · Beam Angle: `25` ✅ · Pan/Tilt: `0`

### Beam (16 canales, orden más común)

🔎 Hay otras versiones con Pan en el canal 1. Se confirma con la prueba del paso 5.

| Canal | Función | Valor inicial |
|---|---|---|
| 1 | Color (0 = blanco) | 0 |
| 2 | Obturador / estrobo | 255 (abierto) |
| 3 | Dimmer | 0 (súbelo para ver luz) |
| 4 | Gobo (0 = abierto) | 0 |
| 5 | Prisma | 0 |
| 6 | Rotación del prisma | 0 |
| 7 | Macros / efectos | 0 |
| 8 | Frost | 0 |
| 9 | Foco | 128 |
| 10 | Pan (giro) | 128 |
| 11 | Pan fino | 0 |
| 12 | Tilt (inclinación) | 128 |
| 13 | Tilt fino | 0 |
| 14 | Función / macros | 0 |
| 15 | Reset | **0** |
| 16 | Lámpara | **0** |

Channels used: `16` · Pan Range: `540` · Tilt Range: `270` 🔎 (corrige si tu manual dice otra cosa)

**Cuidado con 15 y 16:** los valores de encendido, apagado y reset cambian según el fabricante. Déjalos en 0 y enciende la lámpara desde el menú del beam (*Manual* > *Lamp on*). No los subas a ciegas.

**Valores INIT:** en el editor, al valor inicial de cada función se le escribe `INIT` en su cuadro de texto 🔎. Los importantes son el obturador abierto y el canal 3 del PAR en 0.

## 5. Probar uno por uno

Conecta **solo un aparato** con dirección 001. Usa **Test Fixture Profile** con *On Start Channel* `1`, o los *Faders*.

- [ ] PAR: canal 1 al máximo y canal 5 al máximo: debe verse rojo. Luego 6 verde, 7 azul, 8 blanco.
- [ ] Beam: el LED *DMX* del panel indica señal. Mueve el canal 10: debe girar. El 12: debe inclinarse.
- [ ] Beam con lámpara encendida: canal 2 en 255 y canal 3 al máximo: debe salir luz.
- [ ] Mueve los canales 1, 4 y 5: color, gobo y prisma.
- [ ] Anota aquí qué hace cada canal si no coincide.
- [ ] Devuelve cada aparato a su dirección y conecta la cadena completa.

## 6. Primer show

El nombre exacto de algunos botones puede variar ❓.

1. **Programming Mode**, selecciona los 4 PAR y crea un grupo en **Groups**. Haz otro con los beams.
2. **Color** > **Create New**: rojo, azul, verde, blanco.
3. **Position**: público, centro, cruzado, techo. **Joystick** para mover los beams.
4. **Gobo** y **Shutter**: abierto, estrobo, cerrado.
5. Guarda escenas combinando lo anterior y pásate a **Playback Mode** para usarlas en vivo.

Sugerencia: "Ambiente" (PAR azul tenue, beams cerrados), "Pista" (PAR de colores, beams en movimiento), "Drop" (estrobo breve, beams blancos). Avisa al público si usas estrobos.

## 7. Si algo falla

| Síntoma | Revisa |
|---|---|
| Nada responde | Botón **Blackout** apagado, caja Disco detectada, cable en la salida DMX |
| Windows no ve la caja | Otro cable o puerto USB; reinstala el controlador USB-DMX que viene con el instalador de Disco |
| PAR hace colores solo | No está en modo A, o el canal 3 no está en 0 |
| Beam se mueve pero no da luz | Lámpara apagada, obturador cerrado o dimmer en 0 |
| LED *ERR* encendido | Lee el error en la pantalla del beam y reinícialo |
| Dos luces hacen lo mismo | Tienen la misma dirección |
| Funciones cruzadas | Modo de canales distinto al del perfil |
| Parpadeos o fallan las últimas | Cable malo o falta el terminador |

## 8. Para continuar en la PC

Abre esta misma sesión en claude.ai/code y sube:

1. Foto de la **tabla de canales** del manual Thor (hojas siguientes).
2. Foto del menú del beam en dirección DMX y modo de canales, y de su etiqueta trasera. Si hay manual, la tabla de canales.
3. Captura del *Fixture Editor* con `Beam 230.FIX` cargado y otra con `thor led.FIX`. También sirven los dos archivos `.FIX`.
4. El resultado del paso 5.

Con eso se corrigen los perfiles con datos reales.

## Fuentes

Consultadas mediante resultados de búsqueda; los documentos completos no se pudieron abrir desde el entorno. No se encontró un manual específico de DiscoDMX 6.11.

- [Manual de Disco, MEGA Console](https://www.megacontrolsolutions.com/Manuals/MEGA%20console-Disco.pdf): patch, perfiles e INIT. **El más útil para abrir en la PC.**
- [Knight TotalControl D2](https://goknight.com/content/documentation/TotalControlD2%20quick%20Start%20(1).pdf): instalación, controladores y patch de Disco
- [Manual R7 230 Beam](https://community.etcconnect.com/cfs-file/__key/communityserver-discussions-components-files/15/R7-230-Beam-Moving-Head-Light-Manual.pdf): menú y canales
- [Lite-Tek Beam 230](https://open-fixture-library.org/lite-tek/beam-230) y [tabla de Beam 7R](https://forum.asmslit.net/thread-372-1-1.html)
- [Alienpro PAR 54x3 I](https://alienpro.com.mx/wp-content/uploads/Manual-Par-54x3-I.pdf): canales de un PAR parecido
