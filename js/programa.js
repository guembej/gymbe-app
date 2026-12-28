// ==========================================================
//  Programas: un plan de varias semanas (p. ej. «Ganar músculo»)
//  Cada día del programa es una rutina o un descanso.
//
//  DATOS.programa = {
//    id, nombre, fuente,
//    semanas: [{ semana, nivel, dias: [{ dia, routineId | null, nota }] }],
//    hechos: { "3-2": "2027-01-14T18:00:00.000Z", ... }  // clave "semana-día"
//  }
//
//  Qué te toca = el PRIMER ENTRENO que no está hecho, en orden («en rueda»).
//  No se mira el calendario: si haces dos seguidos, o te vas dos semanas de
//  viaje, sigues donde lo dejaste. Los días de descanso del plan son solo una
//  guía (se ven en «Ver programa») y no hay que marcarlos: descansas cuando
//  quieras.
// ==========================================================

// Clave de un día dentro de "hechos"
function claveDia(semana, dia) {
  return `${semana}-${dia}`;
}

function programaActivo() {
  return DATOS.programa || null;
}

// Todos los días en orden, con su semana: [{ semana, dia, routineId, nota, clave }]
function diasDelPrograma(programa = programaActivo()) {
  if (!programa) return [];
  const lista = [];
  programa.semanas.forEach((s) => {
    s.dias.forEach((d) => {
      lista.push({ ...d, semana: s.semana, clave: claveDia(s.semana, d.dia) });
    });
  });
  return lista;
}

// Nombre del apartado en la lista de Rutinas («FuertaFit»). Si el archivo no
// trae "categoria", sale de la fuente ("FuertaFit · archivo.pptx") o del nombre.
function categoriaDelPrograma(programa = programaActivo()) {
  if (!programa) return "";
  if (programa.categoria) return programa.categoria;
  const deFuente = (programa.fuente || "").split("·")[0].trim();
  return deFuente || programa.nombre;
}

// Las rutinas del programa en el orden del calendario, con el día en que caen:
// [{ rutina, semana, dia, hecho }]. Una rutina que sale dos veces, solo la primera.
function rutinasDelPrograma() {
  const p = programaActivo();
  if (!p) return [];
  const vistas = new Set();
  const lista = [];
  diasDelPrograma(p).forEach((d) => {
    if (!d.routineId || vistas.has(d.routineId)) return;
    const rutina = obtenerRutina(d.routineId);
    if (!rutina) return;
    vistas.add(d.routineId);
    lista.push({ rutina, semana: d.semana, dia: d.dia, hecho: !!p.hechos[d.clave] });
  });
  return lista;
}

function diaHecho(semana, dia) {
  const p = programaActivo();
  return !!(p && p.hechos[claveDia(semana, dia)]);
}

// El entreno que toca ahora (el primero sin hacer, saltando descansos),
// o null si ya están todos hechos
function siguienteDiaPrograma() {
  const p = programaActivo();
  if (!p) return null;
  return diasDelPrograma(p).find((d) => d.routineId && !p.hechos[d.clave]) || null;
}

// Cuánto llevas: { hechos, total, entrenosHechos, entrenosTotal }
function avanceDelPrograma() {
  const p = programaActivo();
  const dias = diasDelPrograma(p);
  const entrenos = dias.filter((d) => d.routineId);
  return {
    hechos: dias.filter((d) => p.hechos[d.clave]).length,
    total: dias.length,
    entrenosHechos: entrenos.filter((d) => p.hechos[d.clave]).length,
    entrenosTotal: entrenos.length,
  };
}

function marcarDiaPrograma(semana, dia, fecha = new Date().toISOString()) {
  const p = programaActivo();
  if (!p) return;
  p.hechos[claveDia(semana, dia)] = fecha;
  guardar();
}

function desmarcarDiaPrograma(semana, dia) {
  const p = programaActivo();
  if (!p) return;
  delete p.hechos[claveDia(semana, dia)];
  guardar();
}

// Vuelve a empezar el mismo programa desde la semana 1 (las rutinas se quedan)
function reiniciarPrograma() {
  const p = programaActivo();
  if (!p) return;
  p.hechos = {};
  guardar();
}

// Quita el programa y SUS rutinas. El historial no se toca: cada entreno
// guardado lleva copia del nombre de la rutina, así que sigue leyéndose bien.
function quitarPrograma() {
  const p = programaActivo();
  if (!p) return;
  DATOS.rutinas = DATOS.rutinas.filter((r) => r.programaId !== p.id);
  if (DATOS.sesionActiva && DATOS.sesionActiva.programaDia) {
    delete DATOS.sesionActiva.programaDia;
  }
  DATOS.programa = null;
  guardar();
}

// Al terminar un entreno: ¿qué día del programa cuenta como hecho?
//  - si se empezó desde «Hoy te toca», ese día
//  - si no, el día que toca ahora, pero solo si es justo esa rutina
// Devuelve la clave del día marcado, o null.
function marcarEntrenoEnPrograma(sesionEnCurso, fecha) {
  const p = programaActivo();
  if (!p || !sesionEnCurso) return null;
  const dias = diasDelPrograma(p);
  let dia = null;
  if (sesionEnCurso.programaDia) {
    dia = dias.find((d) => d.clave === sesionEnCurso.programaDia) || null;
  }
  if (!dia) {
    const siguiente = siguienteDiaPrograma();
    if (siguiente && siguiente.routineId === sesionEnCurso.routineId) dia = siguiente;
  }
  if (!dia) return null;
  p.hechos[dia.clave] = fecha;
  return dia.clave;
}

// ---- Cargar un programa desde archivo ----
// Formato que genera Deporte/FuertaFit/ganar-musculo/construir.py:
//   { programa: { nombre, fuente }, semanas: [...], rutinas: [...], ejercicios: [...] }
//   rutinas[]: { id, nombre, division, ejercicios: [{ ejercicio, series, reps, nota }] }
//   semanas[].dias[]: { dia, rutina: <id de rutinas[]> | null, nota }
//
// Los ejercicios se buscan por nombre (sin mirar mayúsculas ni tildes): si ya
// tienes uno igual se usa el tuyo, así su progreso sigue en la misma gráfica.
// Si ya había un programa, se sustituye (junto con sus rutinas).
// Devuelve { ok, programa, ejerciciosNuevos, rutinas } o { ok:false, error }.

const DESCANSO_POR_DEFECTO = 90; // el plan no dice descansos

function _revisarArchivoPrograma(obj) {
  if (!obj || typeof obj !== "object") return "El archivo no parece un programa.";
  if (!obj.programa || typeof obj.programa.nombre !== "string") return "Al programa le falta el nombre.";
  if (!Array.isArray(obj.semanas) || obj.semanas.length === 0) return "El programa no tiene semanas.";
  if (!Array.isArray(obj.rutinas) || obj.rutinas.length === 0) return "El programa no tiene rutinas.";
  const ids = new Set();
  for (const r of obj.rutinas) {
    if (!r || typeof r.id !== "string" || typeof r.nombre !== "string" || !Array.isArray(r.ejercicios)) {
      return "Hay rutinas con un formato que no reconozco.";
    }
    if (!r.ejercicios.every((e) => e && typeof e.ejercicio === "string" && e.ejercicio.trim())) {
      return `La rutina «${r.nombre}» tiene ejercicios sin nombre.`;
    }
    ids.add(r.id);
  }
  for (const s of obj.semanas) {
    if (!s || !Array.isArray(s.dias)) return "Hay semanas con un formato que no reconozco.";
    for (const d of s.dias) {
      if (d.rutina && !ids.has(d.rutina)) return `El día ${d.dia} de la semana ${s.semana} apunta a una rutina que no existe.`;
    }
  }
  return null;
}

function importarPrograma(texto) {
  let obj;
  try {
    obj = JSON.parse(texto);
  } catch (e) {
    return { ok: false, error: "El archivo no es un JSON válido." };
  }
  const problema = _revisarArchivoPrograma(obj);
  if (problema) return { ok: false, error: problema };

  // Una sola escritura al final: crear 87 ejercicios y 44 rutinas guardando
  // uno a uno serializaría el almacén entero 131 veces.
  if (DATOS.programa) {
    const viejo = DATOS.programa.id;
    DATOS.rutinas = DATOS.rutinas.filter((r) => r.programaId !== viejo);
    if (DATOS.sesionActiva) delete DATOS.sesionActiva.programaDia;
  }

  const programaId = nuevoId();
  const grupoDe = {};
  (obj.ejercicios || []).forEach((e) => {
    if (e && typeof e.nombre === "string") grupoDe[_sinTildes(e.nombre.trim())] = e.grupo;
  });

  const porNombre = new Map(DATOS.ejercicios.map((e) => [_sinTildes(e.nombre.trim()), e]));
  let ejerciciosNuevos = 0;
  function ejercicioPara(nombre) {
    const clave = _sinTildes(nombre.trim());
    let ej = porNombre.get(clave);
    if (!ej) {
      const grupo = GRUPOS_MUSCULARES.includes(grupoDe[clave]) ? grupoDe[clave] : "Otro";
      ej = { id: nuevoId(), nombre: nombre.trim(), grupo, nota: "", medida: "reps" };
      DATOS.ejercicios.push(ej);
      porNombre.set(clave, ej);
      ejerciciosNuevos++;
    }
    return ej;
  }

  const idRutina = {}; // id del archivo -> id en Gymbe
  obj.rutinas.forEach((r) => {
    const rutina = {
      id: nuevoId(),
      nombre: r.nombre.trim(),
      division: DIVISIONES.includes(r.division) ? r.division : "",
      programaId,
      items: r.ejercicios.map((e) => _normalizarItem({
        exerciseId: ejercicioPara(e.ejercicio).id,
        series: e.series,
        reps: String(e.reps || ""),
        peso: 0,
        descansoSeg: DESCANSO_POR_DEFECTO,
        nota: e.nota || "",
      })),
    };
    DATOS.rutinas.push(rutina);
    idRutina[r.id] = rutina.id;
  });

  DATOS.programa = {
    id: programaId,
    nombre: obj.programa.nombre.trim(),
    fuente: obj.programa.fuente || "",
    categoria: typeof obj.programa.categoria === "string" ? obj.programa.categoria.trim() : "",
    semanas: obj.semanas.map((s, i) => ({
      semana: Number(s.semana) || i + 1,
      nivel: s.nivel || null,
      dias: s.dias.map((d, j) => ({
        dia: Number(d.dia) || j + 1,
        routineId: d.rutina ? idRutina[d.rutina] : null,
        nota: d.nota || "",
      })),
    })),
    hechos: {},
  };
  guardar();
  return {
    ok: true,
    programa: DATOS.programa,
    ejerciciosNuevos,
    rutinas: obj.rutinas.length,
  };
}
