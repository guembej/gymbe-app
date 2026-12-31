// @ts-check
// ==========================================================
//  Temporizador de series
//  Configuracion guardada, tramos (prepara/serie/descanso) y avisos.
// ==========================================================

function obtenerTempConfig() {
  return { ...DATOS.temporizador };
}

// Guarda solo las claves que se pasen (mezcla con lo que ya hay)
function guardarTempConfig(parcial) {
  DATOS.temporizador = Object.assign(DATOS.temporizador, parcial);
  guardar();
}

// Construye la lista de tramos: prep + (serie, descanso) x numSeries.
// El último descanso se omite. Devuelve [{ fase, seg, serie }].
function construirSegmentos({ prepSeg, serieSeg, descansoSeg, numSeries }) {
  const segmentos = [];
  if (prepSeg > 0) segmentos.push({ fase: "prep", seg: prepSeg, serie: 0 });
  for (let i = 1; i <= numSeries; i++) {
    segmentos.push({ fase: "serie", seg: serieSeg, serie: i });
    if (i < numSeries && descansoSeg > 0) {
      segmentos.push({ fase: "descanso", seg: descansoSeg, serie: i });
    }
  }
  return segmentos;
}

// Siguiente valor del descanso al tocar - o +.
// Por debajo del minuto interesa afinar (de 5 en 5); por encima, moverse rapido
// (de 15 en 15). Al bajar se para EN 60 en vez de saltarselo (70 -> 60, no 55),
// para que el minuto siempre se pueda alcanzar y el control sea reversible:
// 55 -> 60 -> 75 subiendo, y 75 -> 60 -> 55 bajando.
/**
 * @param {number} valor
 * @param {boolean} subiendo
 * @returns {number}
 */
function siguienteDescanso(valor, subiendo) {
  if (subiendo) return valor + (valor < 60 ? 5 : 15);
  if (valor > 60) return Math.max(60, valor - 15);
  return valor - 5;
}

// Cuenta atrás sonora: un tic corto por segundo durante los últimos SEG_CUENTA.
const SEG_CUENTA = 5;

// Final del tramo: tres notas SUBIENDO (la, re, sol). Un patrón se reconoce sin
// mirar el móvil; un pitido más fuerte, no.
const REMATE = [880, 1175, 1568];

// Empieza una SERIE (al acabar PREPÁRATE o un descanso): dos notas AGUDAS,
// las dos por encima de los tics de la cuenta atrás (1320 Hz), y la última
// larga. Así se distingue a oído de «empieza el descanso», que remata en grave.
// Lo pidió Javier: en el arranque de la serie no se enteraba.
const SALIDA = [1760, 2093];

// Avisos de sonido de un tramo, como offsets (segundos) desde ahora.
//  - cuenta atrás: un tic flojo por segundo en los últimos 5
//  - al acabar, según lo que viene (siguienteFase):
//      "serie"    -> SALIDA, dos notas agudas (¡a trabajar!)
//      "descanso" -> dos primeras notas del REMATE (más graves)
//      nada       -> el REMATE entero, tres notas: se acabó el entreno
//    (true se toma como "descanso" y false como fin, por compatibilidad)
//
// Se programan por adelantado con Web Audio, que cumple la cita aunque el móvil
// esté bloqueado y la app dormida. Por eso NO se usa la voz del sistema para la
// cuenta atrás: hay que pedirsela en el momento, y en ese momento la app puede
// no estar despierta.
//
// "vol" es relativo (0-1) y lo escala el volumen elegido en Ajustes: los tics
// van flojos para que el remate destaque de verdad.
function avisosDelTramo(finEnSeg, siguienteFase) {
  if (siguienteFase === true) siguienteFase = "descanso";
  const avisos = [];
  for (let k = SEG_CUENTA; k >= 1; k--) {
    if (finEnSeg - k > 0.05) avisos.push({ freq: 1320, enSeg: finEnSeg - k, vol: 0.35, dur: 0.07 });
  }
  if (finEnSeg > 0.05) {
    const notas = siguienteFase === "serie" ? SALIDA
      : siguienteFase ? REMATE.slice(0, 2)
      : REMATE;
    const larga = siguienteFase === "serie" ? 0.5 : 0.35;
    notas.forEach((freq, i) => {
      const ultima = i === notas.length - 1;
      avisos.push({ freq, enSeg: finEnSeg + i * 0.16, vol: 1, dur: ultima ? larga : 0.14 });
    });
  }
  return avisos;
}

// Ajustes -> factor de volumen. "alto" es el de por defecto: en un gimnasio con
// musica, el aviso tiene que ganarle al ruido.
const VOLUMEN_AVISO = { bajo: 0.3, medio: 0.6, alto: 1 };
function factorVolumen(nivel) {
  return VOLUMEN_AVISO[nivel] || VOLUMEN_AVISO.alto;
}
