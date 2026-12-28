// ==========================================================
//  Pantalla del programa (dentro de Entrenar › Rutinas)
//  - Tarjeta «Hoy te toca» encima de la lista de rutinas
//  - Vista del programa: semanas × días, con lo hecho marcado
//  - Cargar un programa desde Ajustes
//  La lógica (qué toca, marcar, importar) está en programa.js.
// ==========================================================

const programaHoyEl = document.getElementById("programa-hoy");
const rutinasNormalEl = document.getElementById("rutinas-normal");
const programaVistaEl = document.getElementById("programa-vista");
const programaSemanasEl = document.getElementById("programa-semanas");
const dlgDia = document.getElementById("dialogo-dia");

let viendoPrograma = false; // la lista de rutinas muestra el programa entero
let _diaElegido = null;     // día abierto en el diálogo

const LETRA_DIVISION = { "Full Body": "FB", "Torso": "T", "Pierna": "P" };

// "Fuerza Torso 3" -> "T3"; si no hay número, las iniciales
function nombreCortoRutina(rutina) {
  if (!rutina) return "?";
  const num = (rutina.nombre.match(/\d+$/) || [""])[0];
  const letra = LETRA_DIVISION[rutina.division] || (rutina.division || rutina.nombre).slice(0, 2);
  return letra + num;
}

function textoDia(d) {
  return `Semana ${d.semana} · Día ${d.dia}`;
}

// ---- Tarjeta «Hoy te toca» ----

function pintarProgramaHoy() {
  const p = programaActivo();
  programaHoyEl.hidden = !p || viendoPrograma;
  if (!p || viendoPrograma) return;

  const toca = siguienteDiaPrograma();
  const av = avanceDelPrograma();
  const porc = av.entrenosTotal ? Math.round((av.entrenosHechos / av.entrenosTotal) * 100) : 0;
  const totalSemanas = p.semanas.length;

  let cuerpo;
  if (!toca) {
    cuerpo = `
      <span class="programa-hoy-que">¡Programa terminado! 🎉</span>
      <span class="tarjeta-nota">${av.entrenosHechos} entrenos en ${totalSemanas} semanas.</span>
      <div class="programa-hoy-botones">
        <button class="boton-primario" data-accion="reiniciar">Empezar de nuevo</button>
      </div>`;
  } else {
    const rutina = obtenerRutina(toca.routineId);
    const n = rutina ? rutina.items.length : 0;
    const enCurso = sesionActiva() && sesionActiva().routineId === toca.routineId;
    cuerpo = `
      <span class="tarjeta-nota">Semana ${toca.semana} de ${totalSemanas} · Día ${toca.dia}</span>
      <div class="tarjeta-encabezado">
        <span class="programa-hoy-que">${escaparHtml(rutina ? rutina.nombre : "(rutina borrada)")}</span>
        ${htmlEtiquetaDivision(rutina && rutina.division)}
      </div>
      <span class="tarjeta-nota">${n === 1 ? "1 ejercicio" : n + " ejercicios"}</span>
      <div class="programa-hoy-botones">
        <button class="boton-secundario" data-accion="ver">Ver rutina</button>
        <button class="boton-primario" data-accion="empezar" ${rutina ? "" : "disabled"}>${enCurso ? "Seguir" : "Empezar"}</button>
      </div>`;
  }

  programaHoyEl.innerHTML = `
    <button class="programa-hoy-cab" data-accion="programa">
      <span class="programa-hoy-titulo">${escaparHtml(p.nombre)}</span>
      <span class="programa-hoy-enlace">Ver programa ›</span>
    </button>
    <div class="programa-barra"><div style="width:${porc}%"></div></div>
    <div class="programa-hoy-cuerpo">${cuerpo}</div>`;
}

programaHoyEl.addEventListener("click", async (ev) => {
  const boton = ev.target.closest("[data-accion]");
  if (!boton) return;
  const toca = siguienteDiaPrograma();
  switch (boton.dataset.accion) {
    case "programa": return abrirVistaPrograma();
    case "ver": return toca && abrirDetalle(toca.routineId);
    case "empezar": return toca && empezarDiaPrograma(toca);
    case "reiniciar": return pedirReiniciarPrograma();
  }
});

// Empieza el entreno de un día del programa (mismo aviso que desde una rutina)
async function empezarDiaPrograma(dia) {
  const rutina = obtenerRutina(dia.routineId);
  if (!rutina || rutina.items.length === 0) return;
  const rel = conflictoDeSesion(sesionActiva(), rutina.id);
  if (rel === "otra") {
    const ok = await confirmar(
      `Ya tienes un entreno en curso de «${sesionActiva().routineNombre}». ¿Descartarlo y empezar «${rutina.nombre}»?`,
      { aceptar: "Descartar y empezar", peligro: true }
    );
    if (!ok) return;
    descartarSesionActiva();
  }
  if (!sesionActiva()) {
    empezarSesion(rutina.id, { programaDia: dia.clave });
  } else if (!sesionActiva().programaDia) {
    // ya estaba en curso esa misma rutina: que cuente para este día
    sesionActiva().programaDia = dia.clave;
    guardarSesionActiva({ inmediato: true });
  }
  mostrarPanelEntreno();
}

// ---- Vista del programa ----

function abrirVistaPrograma() {
  if (!programaActivo()) return;
  viendoPrograma = true;
  pintarVistaPrograma();
  window.scrollTo(0, 0);
}

function cerrarVistaPrograma() {
  viendoPrograma = false;
  pintarVistaPrograma();
}

function pintarVistaPrograma() {
  const p = programaActivo();
  if (!p) viendoPrograma = false;
  programaVistaEl.hidden = !viendoPrograma;
  rutinasNormalEl.hidden = viendoPrograma;
  pintarProgramaHoy();
  if (!viendoPrograma) return;

  const av = avanceDelPrograma();
  const toca = siguienteDiaPrograma();
  document.getElementById("programa-nombre").textContent = p.nombre;
  document.getElementById("programa-avance").textContent =
    `${av.entrenosHechos} de ${av.entrenosTotal} entrenos · ${p.semanas.length} semanas`;
  document.getElementById("programa-barra-relleno").style.width =
    (av.entrenosTotal ? Math.round((av.entrenosHechos / av.entrenosTotal) * 100) : 0) + "%";

  programaSemanasEl.innerHTML = p.semanas.map((s) => {
    // Cómo va esta semana: la actual (donde está lo que toca) se ilumina,
    // las terminadas se apagan un poco
    const entrenos = s.dias.filter((d) => d.routineId);
    const hechos = entrenos.filter((d) => p.hechos[claveDia(s.semana, d.dia)]).length;
    const actual = !!toca && toca.semana === s.semana;
    const completa = entrenos.length > 0 && hechos === entrenos.length;
    const estado = actual ? " semana-actual" : completa ? " semana-completa" : "";
    return `
    <div class="programa-semana${estado}">
      <div class="programa-semana-cab">
        <span>Semana ${s.semana}${actual ? ' <span class="semana-aqui">Vas aquí</span>' : ""}</span>
        <span class="programa-semana-info">
          ${s.nivel ? `<span class="programa-nivel">★ Nivel ${s.nivel}</span>` : ""}
          <span class="semana-cuenta">${completa ? "✓ " : ""}${hechos}/${entrenos.length}</span>
        </span>
      </div>
      <div class="programa-dias">${s.dias.map((d) => {
        const clave = claveDia(s.semana, d.dia);
        const hecho = !!p.hechos[clave];
        const esHoy = toca && toca.clave === clave;
        const rutina = d.routineId ? obtenerRutina(d.routineId) : null;
        const clases = ["programa-dia", d.routineId ? "es-entreno" : "es-descanso",
          hecho ? "hecho" : "", esHoy ? "hoy" : ""].join(" ");
        const etiqueta = d.routineId ? nombreCortoRutina(rutina) : "—";
        if (!d.routineId) {
          // descanso: solo guía, no se marca
          return `<div class="${clases}" title="${escaparHtml(d.nota || "Descanso")}"><small>D${d.dia}</small><b>—</b></div>`;
        }
        return `<button class="${clases}" data-clave="${clave}"
            ${rutina ? `data-division="${escaparHtml(rutina.division)}"` : ""}
            aria-label="${textoDia({ semana: s.semana, dia: d.dia })}: ${escaparHtml(rutina ? rutina.nombre : "descanso")}${hecho ? ", hecho" : ""}">
          <small>D${d.dia}</small><b>${hecho ? "✓" : escaparHtml(etiqueta)}</b></button>`;
      }).join("")}</div>
    </div>`;
  }).join("");

  // que se vea la semana en la que vas
  const hoyEl = programaSemanasEl.querySelector(".programa-dia.hoy");
  if (hoyEl && hoyEl.scrollIntoView) {
    requestAnimationFrame(() => hoyEl.closest(".programa-semana").scrollIntoView({ block: "center" }));
  }
}

document.getElementById("btn-volver-de-programa").addEventListener("click", cerrarVistaPrograma);

programaSemanasEl.addEventListener("click", (ev) => {
  const b = ev.target.closest(".programa-dia");
  if (!b) return;
  const dia = diasDelPrograma().find((d) => d.clave === b.dataset.clave);
  if (dia) abrirDialogoDia(dia);
});

// ---- Diálogo de un día ----

function abrirDialogoDia(dia) {
  _diaElegido = dia;
  const rutina = dia.routineId ? obtenerRutina(dia.routineId) : null;
  const hecho = diaHecho(dia.semana, dia.dia);
  const fecha = hecho ? programaActivo().hechos[dia.clave] : null;
  const toca = siguienteDiaPrograma();

  document.getElementById("dia-titulo").textContent =
    `${textoDia(dia)} — ${rutina ? rutina.nombre : "Descanso"}`;
  document.getElementById("dia-texto").textContent = hecho
    ? `Hecho el ${new Date(fecha).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}.`
    : rutina
      ? `${rutina.items.length} ejercicios.${toca && toca.clave === dia.clave ? " Es el que te toca." : ""}`
      : (dia.nota || "Descanso o cardio opcional.");

  document.getElementById("dia-ver").hidden = !rutina;
  document.getElementById("dia-empezar").hidden = !rutina || hecho;
  document.getElementById("dia-marcar").textContent = hecho ? "Desmarcar" : "Marcar como hecho";
  dlgDia.showModal();
}

document.getElementById("dia-cerrar").addEventListener("click", () => dlgDia.close());
dlgDia.addEventListener("click", (ev) => { if (ev.target === dlgDia) dlgDia.close(); });

document.getElementById("dia-ver").addEventListener("click", () => {
  dlgDia.close();
  if (_diaElegido && _diaElegido.routineId) abrirDetalle(_diaElegido.routineId);
});

document.getElementById("dia-empezar").addEventListener("click", () => {
  dlgDia.close();
  if (_diaElegido) empezarDiaPrograma(_diaElegido);
});

document.getElementById("dia-marcar").addEventListener("click", () => {
  const d = _diaElegido;
  dlgDia.close();
  if (!d) return;
  if (diaHecho(d.semana, d.dia)) desmarcarDiaPrograma(d.semana, d.dia);
  else marcarDiaPrograma(d.semana, d.dia);
  pintarVistaPrograma();
});

// ---- Empezar de nuevo / quitar ----

async function pedirReiniciarPrograma() {
  const ok = await confirmar(
    "¿Empezar el programa otra vez desde la semana 1? Tu historial no se borra.",
    { aceptar: "Empezar de nuevo" }
  );
  if (!ok) return;
  reiniciarPrograma();
  pintarVistaPrograma();
}

document.getElementById("btn-reiniciar-programa").addEventListener("click", pedirReiniciarPrograma);

document.getElementById("btn-quitar-programa").addEventListener("click", async () => {
  const p = programaActivo();
  if (!p) return;
  const ok = await confirmar(
    `¿Quitar «${p.nombre}»? Se borran sus rutinas; tu historial de entrenos se queda.`,
    { aceptar: "Quitar", peligro: true }
  );
  if (!ok) return;
  quitarPrograma();
  cerrarVistaPrograma();
  pintarRutinas();
});

// ---- Cargar programa (Ajustes) ----

const inputPrograma = document.getElementById("input-programa");
document.getElementById("btn-cargar-programa").addEventListener("click", () => inputPrograma.click());

inputPrograma.addEventListener("change", () => {
  const archivo = inputPrograma.files[0];
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = async () => {
    inputPrograma.value = "";
    if (programaActivo()) {
      const ok = await confirmar(
        `Ya tienes «${programaActivo().nombre}». ¿Sustituirlo? Se borran sus rutinas y lo que llevabas marcado; tu historial se queda.`,
        { aceptar: "Sustituir", peligro: true }
      );
      if (!ok) return;
    }
    const r = importarPrograma(String(lector.result));
    if (!r.ok) {
      await avisar(r.error);
      return;
    }
    await avisar(
      `«${r.programa.nombre}» cargado: ${r.rutinas} rutinas y ${r.programa.semanas.length} semanas` +
      (r.ejerciciosNuevos ? ` (${r.ejerciciosNuevos} ejercicios nuevos).` : ".")
    );
    viendoPrograma = false;
    irA("entrenar");
    if (typeof irAVistaRutinas === "function") irAVistaRutinas();
    pintarRutinas();
    window.scrollTo(0, 0);
  };
  lector.readAsText(archivo);
});

// Primer pintado (pintarRutinas también llama a pintarVistaPrograma)
pintarVistaPrograma();
