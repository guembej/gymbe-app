# CLAUDE.md — Notas del proyecto

## Qué es esto
App personal (PWA) para registrar entrenamientos de gimnasio y seguir el progreso.
El usuario **no es programador profesional**: explicar las cosas en lenguaje llano,
ir por fases, no dar nada por sabido, confirmar antes de introducir complejidad.

## Principios
- Sencillez por encima de todo. HTML + CSS + JavaScript sin frameworks ni build.
- Offline y sin nube. Datos en `localStorage`. Copias por export/import de un `.json`.
- Interfaz en español. Peso en kg.
- Sin plantillas de ejercicios: el usuario los escribe a mano.
- Todo debe poder probarse abriendo el proyecto en el navegador del PC.

## Plan
Ver `ROADMAP.md`. Trabajar fase a fase; no avanzar hasta que la actual funcione
y el usuario la entienda. Marcar el progreso en la sección "Estado actual" de `ROADMAP.md`.

## Estructura
```
index.html          Punto de entrada (todas las pantallas y diálogos)
css/styles.css      Estilos
assets/             Iconos
js/
  version.js        APP_VERSION
  iconos.js         icono() / nodoIcono(): helper de los iconos SVG
  formato.js        texto, números y tiempo (funciones puras)
  grafica.js        matemática de los ejes de Progreso
  datos.js          el almacén: cargar/guardar, preferencias, tema, export/import
  temporizador.js   configuración, tramos y avisos del temporizador de series
  entidades.js      ejercicios · rutinas · entrenamientos (crear/editar/borrar)
  consultas.js      lecturas derivadas del historial (progreso, última marca)
  programa.js       programas de varias semanas: qué toca, marcar días, cargar
  ejemplos.js       rutinas iniciales
  dialogos.js       confirmar() / avisar()
  buscador-ejercicios.js  conectarBuscadorEjercicios(): el buscador con sugerencias
  ejercicios.js · rutinas.js · entrenar.js · historial.js · progreso.js · tiempo.js
  programa-vista.js  tarjeta «Hoy te toca» y vista del programa
  aviso-version.js  decidirActualizacion()
  ajustes.js
  app.js            navegación + service worker
```
El orden de los `<script>` en `index.html` importa: son scripts normales que
comparten ámbito global. `formato` y `grafica` van antes que `datos`, y `datos`
antes que `entidades`.

## Ajustes (v1.8.0+)
Grupos al estilo de los ajustes del móvil: encabezado gris pequeño (`.aj-titulo`)
y una tarjeta con las filas dentro (`.aj-tarjeta` / `.aj-fila`). El texto va antes
que el control y la fila entera (52px) es el área táctil.
- Los interruptores son `<input type="checkbox">` normales: la pastilla es solo
  el aspecto (`.aj-switch`), así que `conectarPref()` no cambia.
- El tema es un `.conmutador` de tres botones `[data-tema]`, no radios. Ojo: el
  manejador genérico de `.conmutador-boton` en `app.js` sale pronto si no hay
  `data-vista`, por eso no chocan.
- "Borrar todos mis datos" vive en su propio bloque `.aj-peligro`, separado de
  Exportar/Importar. El botón se deja pequeño a propósito.
- El smoke test comprueba que siguen existiendo los id que `ajustes.js` engancha:
  si se renombra uno al retocar el maquetado, la preferencia deja de guardarse
  sin dar ningún error.

## Registro simple por defecto (v1.18.4+)
`prefs.registroSimple` viene a `true` (una fila por ejercicio en Entrenar):
decisión de Javier. `_prefsCompletas()` en `datos.js` lo enciende **una sola vez**
en datos y copias de versiones anteriores (marca `registroSimpleV2`); si luego
lo apaga en Ajustes, se respeta.

## Avisos del temporizador (v1.9.0+)
`avisosDelTramo()` en `temporizador.js` devuelve `{freq, enSeg, dur, vol}`:
un tic flojo (1320 Hz) por segundo en los **últimos 5**, y de remate según lo que
viene (`siguienteFase`): **empieza serie** → `SALIDA` 1760/2093, agudo y la
última larga (v1.18.3, Javier no oía el arranque); **empieza descanso** →
880/1175; **fin del entreno** → 880/1175/1568. La muestra de Ajustes toca
serie y luego descanso.
- La onda es **cuadrada** con un paso bajo, no senoidal: una senoidal es un tono
  puro sin armónicos, la forma de onda que menos se oye, y en un gimnasio con
  música se perdía entera.
- El paso del descanso **no es fijo** (`siguienteDescanso()`): de 5 en 5 por
  debajo del minuto, de 15 en 15 por encima, y al bajar se para EN 60 en vez de
  saltárselo, para que el minuto siempre se alcance y sea reversible
  (55→60→75 subiendo, 75→60→55 bajando). Los `data-paso` del HTML solo
  aportan el signo.
- `volumenAviso` en prefs (`bajo`/`medio`/`alto`, por defecto **alto**) escala el
  volumen. Al cambiarlo en Ajustes suena una muestra (`sonarMuestraAviso`).
- **No se usa la voz del sistema** para la cuenta atrás. Los tonos se programan
  por adelantado con Web Audio, que cumple la cita con el móvil bloqueado; la voz
  hay que pedirla en el momento, y en ese momento la app puede estar dormida.

## Decisiones tomadas (no volver a proponerlas)
- **El temporizador NO arranca solo** al anotar una serie. Se propuso (la app
  sabe que has terminado la serie y cuanto descanso pide la rutina, y la pildora
  flotante ya se ve sin salir de Entrenar) y **el usuario lo rechazo**. Arrancar
  el descanso es una decision suya, no de la app.

## Ventana flotante (PiP) (v1.9.0+)
Se dibuja en un canvas de `ANCHO_PIP x ALTO_PIP` (320x134, 2,39:1 es lo más plano
que Chrome-Android permite) pero a `ESCALA_PIP` = 3. Android estira la ventana:
a tamaño 1x se veía una imagen pequeña ampliada, con los bordes blandos.
- La familia de letra se **lee del `.tiempo-display` de la pantalla**
  (`_familiaPiP`), no se repite a mano: así no pueden separarse.
- `_numeroTabular()` dibuja cada dígito en una casilla del mismo ancho. El canvas
  no tiene `tabular-nums` (el CSS del cronómetro sí), y según la letra que
  resuelva el móvil el número se movería solo cada segundo.

**La ventana sirve para las dos pantallas (v1.16.0+).** El temporizador de series
y el cronómetro tienen cada uno su botón, pero **la ventana es una sola**: el
navegador solo deja un Picture-in-Picture abierto a la vez. `_modoPiP`
(`"temp"` / `"crono"`) dice qué se está mirando y lo fija el botón que la abrió.
Con la ventana ya abierta, el botón de la **otra** pantalla no la cierra: le
**cambia el contenido**. Cerrarla y volver a abrirla sería el gesto equivocado —
y además `requestPictureInPicture()` exige un toque reciente, así que reabrir no
siempre saldría bien.
- El botón del cronómetro (`#crono-flotante`) **aparece al pulsar "Empezar"** y
  se esconde al "Reiniciar": con el cronómetro a cero, la ventanita sería un
  00:00 clavado.
- En la ventanita el cronómetro va **sin décimas** aunque las tengas puestas en
  la pantalla: el vídeo del PiP va a 8 imágenes por segundo y las décimas
  saldrían a trompicones. El rótulo de arriba pone CRONÓMETRO o EN PAUSA.

## Buscador de ejercicios
`conectarBuscadorEjercicios()` en `js/buscador-ejercicios.js`. Lo usan **tres**
sitios: el editor de rutinas, elegir/añadir ejercicio en el entreno, y el
selector de Progreso (que dejó de ser un `<select>` en la v1.13.0: con 47
ejercicios, escribir es mucho más rápido que desplegar y desplazar).
Opciones: `alElegir`, `alCrear`, `alEscribir`, `cuandoVacio`, `ocultarAlSalir`,
`limite` y `etiqueta` (el texto gris de la derecha; en Progreso marca "sin datos"
en vez del grupo muscular).

**El tope de resultados (`limite`) existe solo para los diálogos**, donde la lista
flota ENCIMA de un formulario y taparía los campos de debajo. **En Progreso va sin
tope** (`Infinity`): ahí la lista no tapa ningún formulario, es lo único que miras,
y no estás autocompletando un nombre que ya sabes sino buscando entre los tuyos.
Se envió con tope de 12 en la v1.13.0 y solo se veían 12 de 47; el smoke lo vigila.

## Navegación (v1.2.0+)
4 pestañas: **Entrenar · Historial · Progreso · Tiempo**. "Entrenar" reúne lo que
antes eran Rutinas + Entrenar: sub-conmutador Rutinas|Ejercicios; tocar una rutina
abre su detalle en modo "ver" (ejercicios en solo lectura + botón "Empezar
entrenamiento" + enlace "Editar rutina"); "Editar rutina" pasa a modo edición
(`#rutina-detalle.modo-edicion`). Al empezar, el panel `#entrenar-activo` sustituye
a la lista dentro de esa vista. Barra `#barra-entreno` ("entreno en curso") en las
demás pestañas para volver. `.oculta` y `[hidden]` llevan `display:none!important`.

## El botón del logo (v1.15.1+)
Lleva al inicio **sin recargar**: pestaña Entrenar, sub-vista Rutinas, arriba del
todo. Con un entreno en curso, "el inicio" es el propio panel del entreno.

**Si ya estabas en el inicio** —o sea, si tocarlo no fuera a cambiar nada—
**entonces sí recarga**. Así el botón nunca se siente muerto y el "botón de
pánico" de toda la vida sigue en el mismo sitio, a dos toques en vez de uno.

Medido: ir al inicio **1,8 ms**; `location.reload()` **1143 ms** más 150 de
pantalla de inicio (vuelve a descargar y ejecutar los 20 scripts y rearranca el
service worker). Antes hacía la recarga **siempre**.

`yaEnElInicio()` en `app.js` es quien lo decide. El smoke comprueba el camino
blando; el segundo toque no se prueba porque recargaría la página y tumbaría el
propio smoke.

## Iconos (v1.6.0+)
No hay emojis en la interfaz: cada uno se ve distinto según el sistema y no se
puede colorear. Los iconos son `<symbol id="ico-...">` definidos una sola vez en
`index.html` (rejilla 24x24, solo trazo) y colocados con
`<svg class="ico"><use href="#ico-NOMBRE" /></svg>`. Desde JavaScript, `icono("editar")`.
El grosor y el tamaño los fija `.ico` en `styles.css`; el color lo heredan del
texto (`stroke: currentColor`), por eso se tiñen solos de naranja al activarse.
El smoke test comprueba que ningún `<use>` apunta a un `<symbol>` inexistente
(el navegador no avisa: solo deja el hueco vacío).

## Logo (v1.14.0+)
Una **G dentro de una mancuerna**: dos discos naranjas por lado, barra y G en
`currentColor` (asi el logo se adapta solo al tema claro y al oscuro).
Rejilla **104x40** (2,6:1), que es la proporcion del hueco de la cabecera (44x17).
- El `<symbol id="gymbe-iso">` vive en `index.html`; `assets/isotipo.svg` es la
  version suelta para documentacion.
- **El icono de la app NO lleva mancuerna, solo la G.** El icono se ve sin ningun
  texto al lado, y una G rotunda se reconoce mucho mejor que una mancuerna en
  miniatura. Aguanta hasta 28px.
- **Los PNG llevan `.v2` en el nombre a proposito.** El service worker sirve
  primero lo cacheado, asi que con el mismo nombre se podian seguir entregando
  los bytes del icono viejo. Si el logo vuelve a cambiar, subir a `.v3`.
  (Aun asi, el icono del lanzador de Android **solo cambia reinstalando la app**:
  lo cachea el sistema al instalar. Los datos no se pierden, viven en el navegador.)
- Los PNG (192, 512, maskable y favicon) se generan con
  `node scripts/generar-iconos.mjs`, que usa el Playwright de las pruebas. **No
  es un paso de compilacion**: se ejecuta a mano solo cuando cambia el logo.
- Ojo al recortar la G: su caja CON el trazo es `x 34,30..69,75 / y 1,08..36,58`,
  que **no** coincide con el circulo teorico. Con un viewBox ajustado a ojo se
  cortaba plana por arriba.

## Pantalla de inicio (v1.15.0+)
**Ojo: hay DOS pantallas de inicio.** Al estar instalada como app, Android pinta
la suya antes de que se ejecute una linea nuestra (marino + el icono + el nombre,
todo del manifiesto), y luego aparece la de `#splash`. Eran casi identicas, una
detras de otra.

- **Al salir** (siempre): el logo crece un 6% mientras se disuelve. Cuesta 0 ms,
  pasa durante el desvanecimiento que ya existia.
- **Al entrar** (solo la **primera apertura del dia**): la G ya esta puesta —
  continuando la pantalla de Android en vez de repetirla— y **los discos entran
  deslizandose** desde los lados, como cargando una mancuerna. Luego el texto.
  El resto de aperturas se va enseguida (150 ms), como antes.
- La decision se toma en el **script de la cabecera de `index.html`**, no en
  `app.js`: tiene que estar antes del primer pintado o la animacion arrancaria
  tarde. Marca `gym.splash.dia` en localStorage y pone `data-splash="anima"`.
- `app.js` espera 650 ms en vez de 150 cuando hay animacion.
- Solo salen el logo (130x50) y el nombre (`--t-splash`, 30px). Son tamanos de
  "display", fuera de la escala de la interfaz, igual que `--t-crono`: aqui no
  compiten con nada. El ancho del logo se eligio para que iguale al del texto.

**Por que el logo esta partido en piezas:** desde fuera no se puede mover una
parte de un `<use>`, solo el `<use>` entero. Asi que el logo se define en tres
grupos (`#gymbe-discos-izq`, `#gymbe-discos-der`, `#gymbe-g`) y `#gymbe-iso` los
compone; la pantalla de inicio los coloca por separado para poder animarlos.

**Principio:** una pantalla de inicio esta para tapar una espera, no para que la
admires. Gymbe se abre entre serie y serie. Una animacion bonita la primera vez
es un estorbo la cuadragesima: por eso va una vez al dia.

## Colores (v1.7.0+)
**Hay dos naranjas y no son intercambiables.** Es el error facil de cometer:
- `--acento` (#d1440f) **rellena**: botones, barras, la pildora. Encima va
  `--sobre-acento` (blanco), que da 4,6:1. El #ff5722 de antes solo daba 3,16:1
  con blanco y obligaba a texto casi negro, que se leia como una advertencia.
- `--acento-texto` **se escribe** sobre el fondo: enlaces, pestana activa,
  etiqueta PUSH, la linea de la grafica. En oscuro es mas claro (#f97043, 5,7:1
  sobre las tarjetas); en claro es mas oscuro (#c2410c). El de relleno usado como
  texto sobre el fondo oscuro se queda en 3,5:1.

Los grises salen del azul marino de la marca (`--marca-marino`), no de una paleta
generica: asi la cabecera y el cuerpo son la misma familia de color.

Los colores de la ventana flotante estan aparte, en `COLOR_FASE_PIP` de
`js/tiempo.js`: van sobre canvas, no heredan CSS, y el texto siempre es blanco,
asi que cada uno tiene que dar 4,5:1 con el blanco.

Dos pruebas de `tests/tests.js` vigilan todo esto en los dos temas; si tocas un
color y bajas de 4,5:1, fallan.

## Escalas visuales (v1.6.0+)
Ninguna regla de `styles.css` elige ya un numero a ojo: todo sale de las
variables de `:root`.
- Letra: `--t-xs` 11 · `--t-s` 13 · `--t-m` 15 · `--t-l` 18 · `--t-xl` 22 (+ `--t-crono` 54).
- Espacio: `--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 24 · `--e-6` 32.
- Redondeo: `--r-s` 8 · `--r-m` 12 · `--r-l` 16 · `--r-full` (pastilla).
- Profundidad: `--sombra-1` (tarjetas) y `--sombra-2` (diálogos), mas suaves en tema claro.
- Movimiento: una sola duración, `--transicion` (150 ms).
Los 2-3px sueltos que quedan son ajustes ópticos de un sitio concreto, no huecos
de maquetación. **Al añadir estilos, usar la escala; no inventar valores nuevos.**

## Modelo de datos (real, clave localStorage `gym.datos.v1`)
- `ejercicios`: [{ id, nombre, grupo, nota, medida }]
  - `grupo` de lista fija `GRUPOS_MUSCULARES` (Pecho, Espalda, Pierna, Hombro, Bíceps, Tríceps, Core, Otro)
  - `medida`: `"reps"` (por defecto) o `"tiempo"` — ver "Unidad de un ejercicio"
- `rutinas`: [{ id, nombre, division, items: [{ exerciseId, series, reps, peso, descansoSeg, nota }] }]
  - `division` opcional, lista fija `DIVISIONES` (Full Body, Push, Pull, Pierna, Torso, Superior, Inferior, Otro); "" = sin división
  - `reps` es texto libre corto: "10" o rango "8-12"
- `sesiones`: [{ id, routineId, fecha, sets: [{ exerciseId, serie, pesoReal, repsReal }] }]

### Unidad de un ejercicio (v1.9.0+)
Un ejercicio se anota en **repeticiones** o en **segundos** (dead hang, plancha).
`medida` vive en el EJERCICIO, no en el item de la rutina. Dos motivos:
1. Un dead hang se mide en segundos siempre, en todas las rutinas.
2. **Los `sets` del historial solo guardan `exerciseId`**, no de qué rutina
   salieron (a propósito: borrar o editar una rutina no debe romper el
   historial). Si la unidad viviera en la rutina, Progreso no podría saber
   nunca si está mirando segundos o repeticiones.

El número se sigue guardando en `repsReal`: el campo dice *cuántas unidades* y
`medida` dice *de qué*. Así no hay que migrar nada. `empezarSesion` **copia** la
unidad a `sesionActiva.ejercicios[].porTiempo`, igual que el nombre, para que
editar la ficha a mitad de entreno no cambie lo que estás anotando.

Los textos salen todos de `formato.js`: `seMidePorTiempo`, `textoObjetivo`,
`textoUltimaSerie`, `conUnidad`.

### Métricas de Progreso (v1.9.0+)
`metricasDeEjercicio(exerciseId)` en `consultas.js` decide qué botones salen,
mirando dos cosas: si el ejercicio es por tiempo (su ficha) y si **alguna vez se
ha anotado peso** (se deduce del historial, no de un flag: el día que lastres los
fondos, el peso aparece solo).

| Caso | Botones |
|---|---|
| Con peso | Peso máx. · Volumen · 1RM est. |
| Sin peso, por reps | Reps máx. · Reps totales |
| Por tiempo | Tiempo máx. · Tiempo total (+ Peso máx. si lo lastras) |

**Por qué existía el problema:** las tres métricas de siempre se calculan a partir
del peso. Con peso 0 las tres valen 0 **para siempre**, así que Progreso era una
raya en el cero para toda la calistenia aunque pasaras de 6 a 12 dominadas.
Máximo tres botones: es lo que cabe en el conmutador de un móvil.

### Cambiar de ejercicio a mitad de entreno (v1.10.0+)
"La máquina está ocupada, hago un equivalente". Botón **"Cambiar ejercicio"** en
el pie de cada bloque del entreno → `cambiarEjercicioDeSesion()` en `entidades.js`.

**Solo cambia el entreno de HOY; la rutina no se toca.** La rutina es lo que
quieres hacer y el entreno es lo que hiciste: si el botón editara la rutina,
la semana siguiente seguirías con el sustituto por un atasco de un martes.

| Situación | Qué hace |
|---|---|
| Sin nada anotado | Sustituye el bloque en el sitio |
| Con series anotadas | Conserva las hechas y mete el nuevo justo debajo con las que quedaban |

Reemplazar sin más en el segundo caso **borraría series que sí hiciste**, y además
"hice 2 de press banca y 2 de mancuernas" es lo que pasó: las dos cosas tienen
que llegar al historial.

Del objetivo se mantienen `series` y `reps` (la intención de entrenamiento para
ese hueco) pero **no el peso**: otra máquina es otra carga. La línea
"última: ..." sale sola del historial del sustituto, que es el dato útil.
La unidad (`porTiempo`) se recoge del ejercicio nuevo: cambiar Dominadas por
Dead hang tiene que pasar la columna de REPS a SEG.

El buscador es el mismo de siempre (`conectarBuscadorEjercicios`), con dos
ajustes para este caso: con el campo en blanco propone los del **mismo grupo
muscular** (`ejerciciosParecidos`), porque con la máquina ocupada no sabes el
nombre del sustituto y quieres ver opciones; y al crear al vuelo **hereda el
grupo** del que sustituyes, sin preguntarlo.

### El bloque de un ejercicio en el entreno (v1.11.0+)
```
Press banca                                    [⇄]   <- .bloque-cabecera
objetivo: 4 × 6-8 reps · 50 kg · descanso 2:30 min
última: 50 kg × 8
 1  [ kg ] [ reps ]  ×                               <- .serie-fila
                              [+] [⏱]                <- .bloque-pie
```
- **Arriba, con el nombre:** cambiar ejercicio. Actúa sobre EL EJERCICIO.
- **Abajo, a la derecha:** añadir serie y temporizador. Actúan sobre LAS SERIES.
- **El número de serie va en un círculo** que se rellena de naranja al anotarla
  (`.serie-num` / `.serie-hecha .serie-num`): de un vistazo, sin leer nada y con
  el móvil en el suelo, ves por cuántas series vas.
- **El descanso se marca con el reloj, no con la palabra "descanso".** Es más
  corto (con la letra del sistema grande la línea pasaba a dos) y evita una
  ambigüedad real en los isométricos: `3 × 40 s · 1:30 min` son dos tiempos
  seguidos y no se sabe cuál es cuál.
- **No hay fila de cabeceras `# PESO REPS`.** La unidad va de `placeholder`
  dentro de cada campo (`kg` / `reps` / `seg` según la unidad del ejercicio).
  Esa fila ocupaba tanto como los datos, sobre todo con "registro simple", que
  deja una sola fila por ejercicio.

**Por qué son iconos y no texto:** eran tres botones de texto ("+ serie",
"Cambiar ejercicio", "⏱ Temporizador") y con el tamaño de letra del sistema un
poco más grande (Samsung suele venir así) se partían en dos líneas cada uno.
Un icono no se parte nunca. Medido: el pie pasa de 48px roto a 42px fijo, y el
bloque entero se acorta ~20px por ejercicio.

Al maquetarlo se descartó subir **los dos** iconos junto al nombre: con dos, el
nombre del ejercicio se parte en dos líneas y el bloque sale más alto (269px
frente a 250px). Con uno solo, no.

Se probaron y se descartaron, con medidas: meter el `+` y el reloj **dentro de la
fila** (los campos de peso y reps bajan de 117 a 80px, un 32%, y la última fila
acumula tres botones pegados); y subirlos **junto al nombre** (el temporizador,
que es el botón más usado, acaba siendo un icono pequeño lejos del pulgar).

Ojo: la clase `.objetivo` se reutiliza como "texto gris pequeño" en el historial
y en el temporizador, así que al comprobarla hay que acotar a `#activo-ejercicios`.

El smoke test arranca un entreno de mentira para mirar este panel: los iconos de
`+`, `cambiar` y `temporizador` **no se pintan en ningún otro sitio**, así que un
`<symbol>` que falte no lo vería nadie hasta estar en el gimnasio.

### Añadir un ejercicio suelto al entreno (v1.13.0+)
Botón **"Añadir ejercicio"** al final de la lista → `anadirEjercicioASesion()`.
Igual que el cambio de ejercicio, **solo toca el entreno de hoy**.

Empieza con `extra: true`, `objetivo.series = 0` y **una sola fila**. `extra` es
lo que hace que no se pinte la línea de objetivo, así que de un vistazo
distingues lo planificado de lo improvisado. No se piden series/reps/peso porque
cuando lo añades sobre la marcha **no lo has planificado**: sería un formulario
en mitad del gimnasio para inventarse datos.

No hace falta un "quitar ejercicio": una serie solo se guarda si tiene
repeticiones, así que un ejercicio añadido y no rellenado no llega al historial.

El diálogo `#dialogo-elegir` sirve para las **dos** cosas (cambiar y añadir):
es el mismo gesto, solo cambian el título y el texto. `_modoElegir` decide.

### Qué cuenta como serie hecha (v1.8.0+)
`serieRegistrada(fila)` en `consultas.js`: **una serie cuenta en cuanto tiene
repeticiones**. El peso es opcional y se guarda como 0 si está en blanco.

El peso NO entra en la cuenta a propósito: las repeticiones son lo que dice que
la serie ha ocurrido, el peso es un dato de esa serie. Si se exigieran los dos,
los ejercicios de peso corporal (fondos, dominadas, toda la calistenia) se
perderían en silencio al terminar el entreno.

Hasta la v1.7.0 había además una casilla para marcar cada serie a mano. Se quitó:
si rellenas la fila ya está hecha, y nadie la tocaba nunca. El campo `hecha` que
quede en datos antiguos se ignora. La red de seguridad es el recuento del aviso
al pulsar "Terminar" ("Se guardarán N series"): si hiciste 19 y pone 12, es que
en 7 filas faltan las repeticiones.

## Programas (v1.17.0+)
Un plan de varias semanas (el primero: «Ganar músculo» de FuertaFit, 12 semanas,
44 rutinas). Lógica en `js/programa.js`, pantalla en `js/programa-vista.js`.
- `DATOS.programa = { id, nombre, fuente, semanas: [{ semana, nivel, dias: [{ dia, routineId|null, nota }] }], hechos: { "semana-día": fecha } }`.
  Solo hay **un** programa a la vez; cargar otro sustituye al anterior y a sus rutinas.
- **Va en rueda (v1.18.0+): qué toca = el primer ENTRENO sin hacer, en orden.**
  No se mira el calendario: si haces dos seguidos o te vas de viaje, sigues
  donde lo dejaste. **Los descansos del plan no se marcan ni bloquean**: salen en
  «Ver programa» como guía (no pulsables). Decisión de Javier: quiere que al
  terminar un entreno salga el siguiente sin pasos de por medio.
- Al terminar un entreno (v1.18.2+) **no sale ningún aviso**: vuelve directo al
  menú principal, arriba, donde «Hoy te toca» ya enseña el siguiente. Decisión
  de Javier. Solo se felicita al acabar el programa entero.
- Desde la vista del programa se puede marcar/desmarcar cualquier entreno
  (para ponerse al día o deshacer).
- Las rutinas del programa llevan `programaId` y no se mezclan con las tuyas:
  van en un **apartado plegable** de la lista de Rutinas con el nombre de la
  categoría (`categoriaDelPrograma()`: «FuertaFit»), en el orden del calendario
  y con las hechas marcadas. Plegado por defecto: son 44. Se pueden
  editar como cualquier otra (para poner pesos y descansos, que el plan no trae:
  se cargan con 90 s).
- Al terminar un entreno se marca el día si se empezó desde el programa
  (`sesionActiva.programaDia`) **o** si es justo la rutina que tocaba aunque se
  empezara desde su detalle. Cualquier otra rutina no toca el programa.
- Se carga desde Ajustes › Programa con el `programa.json` que genera
  `~/Documents/Deporte/FuertaFit/ganar-musculo/construir.py`. Los ejercicios se
  emparejan por nombre (sin mayúsculas ni tildes) con los que ya tengas.
  **El plan de FuertaFit no va en el repositorio** (es de pago): vive en ese archivo.
- El programa entra en la copia de seguridad (`CLAVES_EXPORTABLES`); las copias
  antiguas sin programa se siguen importando.

## Cómo probar
- App: `node server.js` y abrir http://localhost:5173
- Pruebas: abrir http://localhost:5173/tests/tests.html — deben pasar todas (verde).
  Runner casero sin dependencias (`tests/mini-test.js`); las pruebas están en `tests/tests.js`.
  Usan la clave `gymbe.pruebas` (vía `window.GYM_CLAVE_ALMACEN`), no tocan datos reales.
  `_reiniciarDatos()` en datos.js deja los datos a cero entre pruebas.

## Convenciones
- Comentarios en español, breves.
- Nombres de variables en español o inglés simple, coherentes con el archivo.
- Un commit por cada paso con sentido; mensajes en español.
- **Cada cambio en la lógica de datos añade o actualiza pruebas en `tests/tests.js`.**
  Ejecutar tests.html antes de dar un paso por terminado.
- **Cada fase nueva amplía `js/ejemplos.js`** con un par de ejemplos de esa función,
  para poder ver cómo queda. Se cargan solos en la primera apertura (o tras "Borrar
  todos mis datos" + recargar). Guardar con flag propio para no duplicar.

## Al publicar (checklist)
- Subir la versión en **dos sitios** (deben coincidir):
  `js/version.js` → `APP_VERSION` y `sw.js` → `const CACHE = "gymbe-v<versión>"`.
  El `CACHE` nuevo hace que el navegador vea un `sw.js` distinto: el service
  worker nuevo se activa solo (`skipWaiting` + `clients.claim`) y `js/app.js`
  recarga la página al tomar el control (o muestra la barra "Actualizar" si hay
  un entreno a medias). Si no cambias el `CACHE`, la actualización no se detecta.
- `npm test` en verde antes de mergear (incluye el smoke test: la app tiene que
  arrancar sin ningún error de consola).
- `npm run tipos` también en verde. Revisa los archivos marcados con `// @ts-check`
  (ahora `datos.js` y `aviso-version.js`). No compila nada: la app sigue siendo JS
  normal. `npm run comprobar` hace las dos cosas.
