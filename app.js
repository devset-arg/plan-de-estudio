/* =========================================================
   APP — DevSet plan de estudio
   ---------------------------------------------------------
   JavaScript puro, sin librerías. Ideas que aparecen acá y
   que van a aprender en el plan:
   - DOM y eventos (semana 15)
   - localStorage (semana 16)
   - fetch y async/await (semanas 17–18)
   - map / filter / reduce (semana 11)
   ========================================================= */

const STORAGE_KEY = "devset-plan-v1";

/* ---------- 1. Datos derivados del plan ---------- */

// Lista plana de todas las clases, en orden: [{ id, semana, idx, texto, fase }]
const CLASES = FASES.flatMap((fase) =>
  fase.semanas.flatMap((sem) =>
    sem.clases.map((texto, i) => ({
      id: `w${sem.n}c${i + 1}`,
      semana: sem.n,
      idx: i + 1,
      texto,
      fase,
      semTitulo: sem.titulo,
    }))
  )
);
const TOTAL = CLASES.length;

/* ---------- 2. Estado y guardado ---------- */
// Cada dato guarda la hora en que se modificó (t). Al fusionar
// el progreso de dos personas gana el cambio más reciente.

function estadoVacio() {
  return {
    settings: { members: ["Integrante 1", "Integrante 2", "Integrante 3"], inicio: "", t: 0 },
    done: {},  // { "w1c1": { "0": [true, t], "1": [false, t] } }
    notes: {}, // { "w1": ["texto", t] }
    log: {},   // { id: { fecha, horas, clase, asistentes, notas, t, del } }
  };
}

let state = cargar();

function cargar() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...estadoVacio(), ...JSON.parse(raw) } : estadoVacio();
  } catch {
    return estadoVacio();
  }
}

// Guarda en el navegador y, si hay sincronización, sube solo lo que cambió.
// cambios = { "done/w1c1/0": [true, t], "settings": {...} }
function guardar(cambios) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (cambios) Sync.subir(cambios);
}

// Convierte todo el estado en rutas sueltas, para subirlo sin pisar
// datos de otros que no estén en este navegador.
function aplanar(st) {
  const out = { settings: st.settings };
  for (const [id, ms] of Object.entries(st.done)) {
    for (const [m, v] of Object.entries(ms || {})) if (v) out[`done/${id}/${m}`] = v;
  }
  for (const [k, v] of Object.entries(st.notes)) out[`notes/${k}`] = v;
  for (const [k, v] of Object.entries(st.log)) out[`log/${k}`] = v;
  return out;
}

// Fusiona dos estados quedándose con el cambio más reciente de cada cosa.
function fusionar(a, b) {
  const out = estadoVacio();
  out.settings = (b.settings?.t || 0) > (a.settings?.t || 0) ? b.settings : a.settings;

  const ids = new Set([...Object.keys(a.done || {}), ...Object.keys(b.done || {})]);
  for (const id of ids) {
    out.done[id] = {};
    for (const m of ["0", "1", "2"]) {
      const x = a.done?.[id]?.[m];
      const y = b.done?.[id]?.[m];
      const ganador = !x ? y : !y ? x : y[1] > x[1] ? y : x;
      if (ganador) out.done[id][m] = ganador;
    }
  }

  for (const campo of ["notes", "log"]) {
    const todos = { ...(a[campo] || {}) };
    for (const [k, v] of Object.entries(b[campo] || {})) {
      const tLocal = campo === "notes" ? todos[k]?.[1] : todos[k]?.t;
      const tRemoto = campo === "notes" ? v[1] : v.t;
      if (todos[k] === undefined || tRemoto > tLocal) todos[k] = v;
    }
    out[campo] = todos;
  }
  return out;
}

/* ---------- 3. Utilidades ---------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Escapa texto del usuario antes de meterlo en HTML (evita romper la página).
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function iniciales() {
  const nombres = state.settings.members;
  const corta = (n) => {
    const p = n.trim().split(/\s+/);
    return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : p[0][0] || "?").toUpperCase();
  };
  const base = nombres.map(corta);
  // Si dos iniciales se repiten, usar las 2 primeras letras.
  return base.map((ini, i) =>
    base.filter((x) => x === ini).length > 1 && nombres[i].trim().split(/\s+/).length === 1
      ? nombres[i].trim().slice(0, 2).toUpperCase()
      : ini
  );
}

const hecho = (id, m) => state.done[id]?.[m]?.[0] === true;
const hechoPorTodos = (id) => [0, 1, 2].every((m) => hecho(id, m));
const pctMiembro = (m) => Math.round((CLASES.filter((c) => hecho(c.id, m)).length / TOTAL) * 100);
const clasesGrupo = () => CLASES.filter((c) => hechoPorTodos(c.id)).length;
const proximaClase = () => CLASES.find((c) => !hechoPorTodos(c.id));

function marcar(id, m, valor) {
  state.done[id] = state.done[id] || {};
  state.done[id][m] = [valor, Date.now()];
  guardar({ [`done/${id}/${m}`]: state.done[id][m] });
}

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2200);
}

const fmtFecha = (iso) =>
  new Date(iso + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });

/* ---------- 4. Inicio ---------- */

function renderInicio() {
  const ini = iniciales();
  const nombres = state.settings.members;
  const prox = proximaClase();

  // Tarjeta "próxima clase"
  const next = $("#next-card");
  if (!prox) {
    next.innerHTML = `<span class="label">Estado</span><h2>¡Terminaron el plan completo! 🎉</h2><p>Hora de elegir especialización.</p>`;
  } else {
    const profe = (CLASES.indexOf(prox)) % 3;
    const faltan = [0, 1, 2].filter((m) => !hecho(prox.id, m)).map((m) => nombres[m]);
    next.innerHTML = `
      <span class="label">Próxima clase · Semana ${prox.semana} · Clase ${prox.idx}/3</span>
      <h2>${esc(prox.texto)}</h2>
      <p>${esc(prox.fase.nombre)} — ${esc(prox.semTitulo)}</p>
      <span class="profe">🎓 Prepara: <b>${esc(nombres[profe])}</b></span>
      ${faltan.length < 3 ? `<p style="margin:.75rem 0 0">Falta: ${faltan.map(esc).join(", ")}</p>` : ""}
      <br><a class="btn" href="#cronograma:w${prox.semana}">Ir a la semana ${prox.semana} →</a>`;
  }

  // Estadísticas
  const grupo = clasesGrupo();
  const logs = Object.values(state.log).filter((l) => !l.del);
  const horas = logs.reduce((acc, l) => acc + Number(l.horas || 0), 0);
  let ritmo = { valor: "—", texto: "Definí la fecha de inicio en Ajustes" };
  let fin = { valor: "—", texto: "Fin estimado" };
  if (state.settings.inicio) {
    const dias = Math.max(0, (Date.now() - new Date(state.settings.inicio + "T00:00:00")) / 86400000);
    const semanas = dias / 7;
    const esperado = Math.min(TOTAL, Math.floor(semanas * 3));
    const dif = grupo - esperado;
    ritmo = {
      valor: dif === 0 ? "Al día" : dif > 0 ? `+${dif}` : `${dif}`,
      texto: dif === 0 ? "según 3 meets/semana" : dif > 0 ? "clases adelantados" : "clases atrasados (normal, sigan)",
    };
    // Ritmo real si ya pasaron 2 semanas, si no asumimos 3 clases por semana.
    const porSemana = semanas >= 2 && grupo > 0 ? grupo / semanas : 3;
    const finDate = new Date(Date.now() + ((TOTAL - grupo) / porSemana) * 7 * 86400000);
    fin = {
      valor: finDate.toLocaleDateString("es-AR", { month: "short", year: "numeric" }),
      texto: `fin estimado (${porSemana.toFixed(1)} clases/sem)`,
    };
  }
  $("#stats").innerHTML = [
    { valor: `${grupo}/${TOTAL}`, texto: "clases completadas por los 3" },
    { valor: horas.toLocaleString("es-AR"), texto: `horas en ${logs.length} meets` },
    ritmo,
    fin,
  ].map((s) => `<div class="stat"><b>${esc(s.valor)}</b><span>${esc(s.texto)}</span></div>`).join("");

  // Progreso por integrante
  $("#members-progress").innerHTML = [0, 1, 2].map((m) => {
    const pct = pctMiembro(m);
    const cant = CLASES.filter((c) => hecho(c.id, m)).length;
    const asist = logs.filter((l) => l.asistentes?.includes(m)).length;
    return `
      <div class="member" style="--mc: var(--m${m})">
        <div class="member-top"><span class="avatar">${esc(ini[m])}</span><strong>${esc(nombres[m])}</strong><span class="pct">${pct}%</span></div>
        <div class="bar"><span style="width:${pct}%"></span></div>
        <small>${cant} de ${TOTAL} clases · ${asist} meets asistidos</small>
      </div>`;
  }).join("");

  // Fases
  $("#phase-strip").innerHTML = FASES.map((f) => {
    const ids = f.semanas.flatMap((s) => s.clases.map((_, i) => `w${s.n}c${i + 1}`));
    const pct = Math.round((ids.filter(hechoPorTodos).length / ids.length) * 100);
    const s0 = f.semanas[0].n, s1 = f.semanas.at(-1).n;
    return `<a class="phase-pill" style="--pc:${f.color}" href="#cronograma:${f.id}">
        <b>${esc(f.nombre)}</b><small>Sem ${s0}${s1 !== s0 ? "–" + s1 : ""} · ${pct}%</small>
        <div class="bar"><span style="width:${pct}%"></span></div></a>`;
  }).join("");
}

/* ---------- 5. Cronograma ---------- */

function renderCronograma() {
  const ini = iniciales();
  const nombres = state.settings.members;
  const abiertas = new Set($$("details.week[open]").map((d) => d.dataset.week));
  const prox = proximaClase();
  if (!abiertas.size && prox) abiertas.add(String(prox.semana));

  $("#schedule").innerHTML = FASES.map((f) => {
    const semanasHtml = f.semanas.map((s) => {
      const filas = s.clases.map((texto, i) => {
        const id = `w${s.n}c${i + 1}`;
        const global = CLASES.findIndex((c) => c.id === id);
        const botones = [0, 1, 2].map((m) =>
          `<button class="chk" style="--mc: var(--m${m})" data-id="${id}" data-m="${m}"
             aria-pressed="${hecho(id, m)}" title="${esc(nombres[m])}" aria-label="${esc(nombres[m])} terminó esta clase">${esc(ini[m])}</button>`
        ).join("");
        return `<div class="class-row ${hechoPorTodos(id) ? "all-done" : ""}" data-row="${id}">
            <span class="class-num">C${i + 1}</span>
            <div class="class-text">${esc(texto)}<small>Prepara: ${esc(nombres[global % 3])}</small></div>
            <div class="checks">${botones}</div>
          </div>`;
      }).join("");

      const recursos = s.recursos.map((r) => RECURSOS[r])
        .map((r) => `<a class="res-chip" href="${r.url}" target="_blank" rel="noopener">${esc(r.nombre)}</a>`).join("");

      return `<details class="week" data-week="${s.n}" id="week-${s.n}" ${abiertas.has(String(s.n)) ? "open" : ""}>
          <summary>
            <span class="week-n">Sem ${s.n}</span>
            <span class="week-title">${esc(s.titulo)}</span>
            <span class="week-count"></span>
            <span class="chev">›</span>
          </summary>
          <div class="week-body">
            ${filas}
            <div class="week-extra">
              <div><h4>Tarea / práctica</h4><p>${esc(s.tarea)}</p></div>
              <div><h4>Recursos</h4><div class="res-links">${recursos || '<span class="muted">Los que necesiten del proyecto</span>'}</div></div>
            </div>
            <label class="week-notes">Notas de la semana
              <textarea data-notes="w${s.n}" placeholder="Links útiles, dudas, acuerdos…">${esc(state.notes[`w${s.n}`]?.[0] || "")}</textarea>
            </label>
          </div>
        </details>`;
    }).join("");

    return `<section class="phase" id="phase-${f.id}" style="--pc:${f.color}">
        <div class="phase-head"><span class="phase-dot"></span><h2>${esc(f.nombre)}</h2><span class="muted" data-phase-count="${f.id}"></span></div>
        <p class="phase-why">${esc(f.porQue)}</p>
        ${semanasHtml}
      </section>`;
  }).join("");

  $$("details.week").forEach(actualizarSemana);
}

// Actualiza contador y estado de una semana sin redibujar todo.
function actualizarSemana(det) {
  const n = det.dataset.week;
  const ids = [1, 2, 3].map((i) => `w${n}c${i}`);
  const listas = ids.filter(hechoPorTodos).length;
  $(".week-count", det).textContent = `${listas}/3`;
  det.classList.toggle("done", listas === 3);
  ids.forEach((id) => $(`[data-row="${id}"]`, det)?.classList.toggle("all-done", hechoPorTodos(id)));
}

// Un solo listener para todos los botones (delegación de eventos, semana 15).
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".chk");
  if (!btn) return;
  const { id, m } = btn.dataset;
  const nuevo = !hecho(id, m);
  marcar(id, m, nuevo);
  btn.setAttribute("aria-pressed", nuevo);
  actualizarSemana(btn.closest("details.week"));
  if (nuevo && [1, 2, 3].every((i) => hechoPorTodos(id.replace(/c\d$/, `c${i}`)))) toast("¡Semana completa! 🎉");
});

// Notas: se guardan medio segundo después de dejar de escribir.
document.addEventListener("input", (e) => {
  const key = e.target.dataset?.notes;
  if (!key) return;
  clearTimeout(e.target._t);
  e.target._t = setTimeout(() => {
    state.notes[key] = [e.target.value, Date.now()];
    guardar({ [`notes/${key}`]: state.notes[key] });
  }, 500);
});

/* ---------- 6. Ruta y recursos ---------- */

function renderRuta() {
  $("#route").innerHTML = RUTA.map((r) => `
    <li><b>${esc(r.que)}</b><span class="tag ${r.nivel === "Esencial" ? "esencial" : ""}">${esc(r.nivel)}</span><span>${esc(r.por)}</span></li>`).join("");
}

let filtroRecursos = "Todos";
function renderRecursos() {
  const usos = {};
  FASES.forEach((f) => f.semanas.forEach((s) => s.recursos.forEach((r) => {
    usos[r] = usos[r] || new Set();
    usos[r].add(f.nombre);
  })));
  const tipos = ["Todos", "ES", ...new Set(Object.values(RECURSOS).map((r) => r.tipo))];
  $("#res-filter").innerHTML = tipos.map((t) =>
    `<button data-filter="${esc(t)}" aria-pressed="${t === filtroRecursos}">${t === "ES" ? "En español" : esc(t)}</button>`).join("");

  $("#res-grid").innerHTML = Object.entries(RECURSOS)
    .filter(([, r]) => filtroRecursos === "Todos" || (filtroRecursos === "ES" ? r.idioma.includes("ES") : r.tipo === filtroRecursos))
    .map(([id, r]) => `
      <a class="res-card" href="${r.url}" target="_blank" rel="noopener">
        <b>${esc(r.nombre)}</b>
        <div class="res-meta"><span>${esc(r.tipo)}</span><span>${esc(r.idioma)}</span></div>
        <small>${usos[id] ? "Se usa en: " + [...usos[id]].map(esc).join(", ") : "Consulta general"}</small>
      </a>`).join("");
}

$("#res-filter").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  filtroRecursos = b.dataset.filter;
  renderRecursos();
});

/* ---------- 7. Bitácora ---------- */

function renderBitacora() {
  const nombres = state.settings.members;
  const ini = iniciales();
  const prox = proximaClase();

  // Opciones del select agrupadas por semana
  $("#log-clase").innerHTML = FASES.map((f) => f.semanas.map((s) =>
    `<optgroup label="Sem ${s.n} · ${esc(s.titulo)}">${s.clases.map((t, i) => {
      const id = `w${s.n}c${i + 1}`;
      return `<option value="${id}" ${prox?.id === id ? "selected" : ""}>C${i + 1} — ${esc(t.length > 70 ? t.slice(0, 70) + "…" : t)}</option>`;
    }).join("")}</optgroup>`).join("")).join("") + `<option value="">Otro (repaso, proyecto libre…)</option>`;

  $("#log-attend").innerHTML = `<legend>Asistieron</legend>` + nombres.map((n, m) =>
    `<label><input type="checkbox" name="asist" value="${m}" checked> ${esc(n)}</label>`).join("") +
    `<label style="background:none"><input type="checkbox" name="marcar" checked> Marcar la clase como terminada para los asistentes</label>`;

  const form = $("#log-form");
  if (!form.fecha.value) form.fecha.value = new Date().toLocaleDateString("en-CA"); // formato AAAA-MM-DD

  const entradas = Object.entries(state.log)
    .filter(([, l]) => !l.del)
    .sort(([, a], [, b]) => b.fecha.localeCompare(a.fecha) || b.t - a.t);

  $("#log-list").innerHTML = entradas.length
    ? entradas.map(([id, l]) => {
        const c = CLASES.find((x) => x.id === l.clase);
        return `<div class="card log-entry">
          <div class="log-date"><b>${esc(fmtFecha(l.fecha))}</b>${esc(l.horas)} h</div>
          <div>
            <strong>${c ? `Sem ${c.semana} · C${c.idx} — ${esc(c.texto)}` : "Repaso / otro"}</strong>
            ${l.notas ? `<p>${esc(l.notas)}</p>` : ""}
            <div class="log-who">${(l.asistentes || []).map((m) =>
              `<span class="avatar" style="--mc: var(--m${m})" title="${esc(nombres[m])}">${esc(ini[m])}</span>`).join("")}</div>
          </div>
          <button class="icon-btn" data-del="${id}" aria-label="Borrar entrada">✕</button>
        </div>`;
      }).join("")
    : `<div class="empty">Todavía no hay meets registrados. ¡El primero es el más difícil!</div>`;
}

$("#log-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const asistentes = $$('input[name="asist"]:checked', f).map((i) => Number(i.value));
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  state.log[id] = {
    fecha: f.fecha.value,
    horas: Number(f.horas.value),
    clase: f.clase.value,
    asistentes,
    notas: f.notas.value.trim(),
    t: Date.now(),
  };
  if (f.marcar.checked && f.clase.value) asistentes.forEach((m) => marcar(f.clase.value, String(m), true));
  guardar({ [`log/${id}`]: state.log[id] });
  f.notas.value = "";
  renderTodo();
  toast("Meet guardado ✔");
});

$("#log-list").addEventListener("click", (e) => {
  const id = e.target.closest("[data-del]")?.dataset.del;
  if (!id || !confirm("¿Borrar esta entrada de la bitácora?")) return;
  // No se borra de verdad: se marca como borrada para que la fusión lo respete.
  state.log[id] = { ...state.log[id], del: true, t: Date.now() };
  guardar({ [`log/${id}`]: state.log[id] });
  renderTodo();
});

/* ---------- 8. Ajustes, exportar e importar ---------- */

function renderAjustes() {
  const ini = iniciales();
  $("#settings-members").innerHTML = state.settings.members.map((n, m) =>
    `<label>Integrante ${m + 1}
      <span class="member-input"><span class="avatar" style="--mc: var(--m${m})">${esc(ini[m])}</span>
      <input name="m${m}" value="${esc(n)}" required maxlength="30"></span>
    </label>`).join("");
  $("#settings-form").inicio.value = state.settings.inicio || "";
}

$("#settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  state.settings = {
    members: [0, 1, 2].map((m) => f[`m${m}`].value.trim() || `Integrante ${m + 1}`),
    inicio: f.inicio.value,
    t: Date.now(),
  };
  guardar({ settings: state.settings });
  renderTodo();
  toast("Ajustes guardados");
});

$("#export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "progreso.json";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("Descargado progreso.json — subilo al repo");
});

$("#import-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const remoto = JSON.parse(await file.text());
    if (!remoto.done || !remoto.settings) throw new Error("formato");
    state = fusionar(state, remoto);
    guardar(aplanar(state));
    renderTodo();
    toast("Progreso importado y fusionado ✔");
  } catch {
    toast("Ese archivo no es un progreso.json válido");
  }
  e.target.value = "";
});

$("#reset-btn").addEventListener("click", () => {
  if (!confirm("¿Borrar todo el progreso de ESTE navegador? (Si hay un progreso.json en el repo, se va a volver a cargar.)")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = estadoVacio();
  renderTodo();
  toast("Progreso local borrado");
});

// Al abrir la web, trae progreso.json del repo (si existe) y lo fusiona.
async function sincronizarRepo() {
  const status = $("#sync-status");
  try {
    const res = await fetch("progreso.json", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const remoto = await res.json();
    const antes = JSON.stringify(state);
    state = fusionar(state, remoto);
    if (JSON.stringify(state) !== antes) {
      guardar(aplanar(state));
      renderTodo();
    }
    status.textContent = "✔ Se fusionó el progreso.json del repo al abrir la página.";
  } catch {
    status.textContent = "No se encontró progreso.json en el sitio (normal si abrís el archivo directo desde la carpeta).";
  }
}

/* ---------- 9. Sincronización en tiempo real (Firebase) ---------- */
// Firebase Realtime Database se puede usar sin librerías:
// - Leer en vivo: EventSource (Server-Sent Events) sobre la URL .json
// - Escribir: fetch con método PATCH, mandando solo las rutas que cambiaron
// Los datos de cada grupo viven en /grupos/<clave>. La clave NO se
// guarda en el repo: queda en el navegador de cada integrante.

const SYNC_KEY = "devset-sync";
const CLAVE_OK = /^[A-Za-z0-9_-]{20,}$/;

const Sync = {
  cfg: JSON.parse(localStorage.getItem(SYNC_KEY) || "null"), // { url, clave }
  fuente: null,  // la conexión EventSource
  espejo: {},    // copia de lo que hay en Firebase
  listo: false,  // true cuando ya recibimos los datos iniciales

  ruta() {
    return `${this.cfg.url.replace(/\/+$/, "")}/grupos/${this.cfg.clave}.json`;
  },

  conectar() {
    this.cerrar();
    if (!this.cfg) return estadoSync("off", "Sin sincronización: el progreso queda solo en este navegador.");
    estadoSync("wait", "Conectando…");
    const fuente = new EventSource(this.ruta());
    this.fuente = fuente;
    fuente.addEventListener("put", (e) => this.recibir("put", e));
    fuente.addEventListener("patch", (e) => this.recibir("patch", e));
    fuente.addEventListener("cancel", () => {
      this.cerrar();
      estadoSync("error", "Firebase rechazó la conexión: revisen que las reglas estén publicadas y que la clave tenga 20 caracteres o más.");
    });
    fuente.onerror = () => {
      this.listo = false;
      if (fuente.readyState === EventSource.CLOSED) {
        estadoSync("error", "No se pudo conectar. Revisen la URL de la base de datos.");
      } else {
        estadoSync("wait", "Sin conexión, reintentando… (lo que marquen se sube al volver)");
      }
    };
  },

  cerrar() {
    this.fuente?.close();
    this.fuente = null;
    this.listo = false;
  },

  recibir(tipo, evento) {
    const { path, data } = JSON.parse(evento.data);
    const partes = path.split("/").filter(Boolean);
    const inicial = tipo === "put" && partes.length === 0;

    if (inicial) this.espejo = data || {};
    else if (tipo === "put") ponerEnRuta(this.espejo, partes, data);
    else for (const [k, v] of Object.entries(data || {})) ponerEnRuta(this.espejo, [...partes, ...k.split("/")], v);

    const antes = JSON.stringify(state);
    state = fusionar(state, this.espejo);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    if (inicial) {
      // Recién conectados: subimos lo que este navegador tenga y Firebase no.
      this.listo = true;
      this.subir(aplanar(state));
      estadoSync("on", "Sincronizado en tiempo real con el grupo.");
    }
    if (JSON.stringify(state) !== antes) renderRemoto();
  },

  async subir(cambios) {
    // Antes de recibir los datos iniciales no se sube nada,
    // para no pisar cambios más nuevos de otro integrante.
    if (!this.cfg || !this.listo) return;
    try {
      const res = await fetch(this.ruta(), { method: "PATCH", body: JSON.stringify(cambios) });
      if (!res.ok) throw new Error(res.status);
    } catch {
      estadoSync("error", "No se pudo subir el último cambio. Se reintenta al reconectar.");
    }
  },
};

function ponerEnRuta(obj, partes, valor) {
  let nodo = obj;
  for (const p of partes.slice(0, -1)) {
    if (typeof nodo[p] !== "object" || nodo[p] === null) nodo[p] = {};
    nodo = nodo[p];
  }
  const ultima = partes.at(-1);
  if (valor === null) delete nodo[ultima];
  else nodo[ultima] = valor;
}

function estadoSync(tipo, texto) {
  const pill = $("#sync-pill");
  pill.dataset.state = tipo;
  pill.textContent = { on: "En vivo", wait: "Conectando", error: "Sin sync", off: "Local" }[tipo];
  pill.title = texto;
  $("#live-status").textContent = texto;
  $("#invite-btn").hidden = !Sync.cfg;
  $("#disconnect-btn").hidden = !Sync.cfg;
}

function configurarSync(cfg) {
  Sync.cfg = cfg;
  if (cfg) localStorage.setItem(SYNC_KEY, JSON.stringify(cfg));
  else localStorage.removeItem(SYNC_KEY);
  renderSyncForm();
  Sync.conectar();
}

function renderSyncForm() {
  const f = $("#sync-form");
  f.url.value = Sync.cfg?.url || "";
  f.clave.value = Sync.cfg?.clave || "";
}

// Si llega un cambio de otro integrante mientras alguien escribe,
// esperamos a que salga del campo para no borrarle lo que tipea.
let renderPendiente = false;
const escribiendo = () => document.activeElement?.matches("textarea, select, input:not([type=checkbox])");
function renderRemoto() {
  if (escribiendo()) renderPendiente = true;
  else renderTodo();
}
document.addEventListener("focusout", () => setTimeout(() => {
  if (renderPendiente && !escribiendo()) {
    renderPendiente = false;
    renderTodo();
  }
}, 0));

$("#gen-clave").addEventListener("click", () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  $("#sync-form").clave.value = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
});

$("#sync-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const url = e.target.url.value.trim();
  const clave = e.target.clave.value.trim();
  if (!CLAVE_OK.test(clave)) return toast("La clave: 20+ caracteres, solo letras, números, - y _");
  configurarSync({ url, clave });
  toast("Conectando…");
});

$("#disconnect-btn").addEventListener("click", () => {
  if (!confirm("¿Desconectar este navegador? El progreso queda guardado acá y en Firebase.")) return;
  configurarSync(null);
});

$("#invite-btn").addEventListener("click", async () => {
  // La clave va después del #: esa parte de la URL nunca se envía a ningún servidor.
  const link = `${location.origin}${location.pathname}#unirse=${btoa(JSON.stringify(Sync.cfg))}`;
  try {
    await navigator.clipboard.writeText(link);
    toast("Link copiado. Mándenlo por privado, no lo publiquen.");
  } catch {
    prompt("Copiá este link y mandalo por privado:", link);
  }
});

/* ---------- 10. Navegación entre secciones ---------- */
// Usa el "hash" de la URL: #cronograma, #recursos, #cronograma:w5, etc.

function navegar() {
  // Link de invitación: #unirse=<datos> configura la sincronización sola.
  if (location.hash.startsWith("#unirse=")) {
    try {
      const cfg = JSON.parse(atob(location.hash.slice(8)));
      if (!cfg.url || !CLAVE_OK.test(cfg.clave)) throw new Error("link");
      configurarSync(cfg);
      toast("¡Listo! Te uniste al progreso del grupo");
    } catch {
      toast("El link de invitación está incompleto");
    }
    history.replaceState(null, "", location.pathname + "#ajustes"); // saca la clave de la barra de direcciones
  }

  const [vista, destino] = (location.hash.slice(1) || "inicio").split(":");
  const existe = $(`#view-${vista}`);
  const actual = existe ? vista : "inicio";
  $$(".view").forEach((v) => (v.hidden = v.id !== `view-${actual}`));
  $$(".tabs a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${actual}`));

  if (destino) {
    const el = destino.startsWith("w") ? $(`#week-${destino.slice(1)}`) : $(`#phase-${destino}`);
    if (el?.tagName === "DETAILS") el.open = true;
    el?.scrollIntoView({ block: "start" });
  } else {
    window.scrollTo(0, 0);
  }
}

window.addEventListener("hashchange", navegar);
$("#expand-all").addEventListener("click", () => $$("details.week").forEach((d) => (d.open = true)));
$("#collapse-all").addEventListener("click", () => $$("details.week").forEach((d) => (d.open = false)));

/* ---------- 11. Arranque ---------- */

function renderTodo() {
  renderInicio();
  renderCronograma();
  renderBitacora();
  renderAjustes();
}

renderRuta();
renderRecursos();
renderTodo();
renderSyncForm();
Sync.conectar();
navegar();
sincronizarRepo();
