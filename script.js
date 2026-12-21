/* ============================================================
   CONFIGURACIÓN (edita aquí tus datos)
============================================================ */
const CONFIG = {
  whatsapp: "5217444731944",   // 52 = México + tu número
  hora_inicio: 10,             // 10:00 am
  hora_fin: 19,                // 7:30 pm (última hora disponible)
  concepto: "Chaka's Style",
  carrusel_segundos: 5,        // cambio automático de fotos en instalaciones
  bancos: {
    Progreso: {
      banco: "Banamex",
      cuenta: "002261702458336694",
      titular: "Gabriel Rodriguez"
    },
    Calzada: {
      banco: "BBVA",
      cuenta: "01226102951746782",
      titular: "Gabriel Rodriguez"
    }
  }
};

/* Servicios (de menor a mayor precio). Deben coincidir con el <select id="servicio"> */
const SERVICIOS = {
  "Escolar": 150,
  "Todo tipo de cortes": 180,
  "Corte + Barba": 250,
  "Barba": 130,
  "Cejas": 30,
  "Citas": 200
};

/* Ancho a partir del cual se muestra la barra completa (debe coincidir con el CSS) */
const ANCHO_MENU = 1080;

/* Clave para recordar la cita si el navegador recarga la página al volver de WhatsApp */
const CLAVE_CITA = "chakas_cita";

/* ============================================================
   UTILIDADES
============================================================ */
const $ = (id) => document.getElementById(id);
const menosMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const nav = $("nav");
const navToggle = $("navToggle");
const navLinks = $("navLinks");
const modalCita = $("modalCita");
const modalAviso = $("modalAviso");
const lightbox = $("lightbox");
const form = $("formCita");
const errorCita = $("errorCita");
const selHora = $("hora");
const selServicio = $("servicio");
const selSucursal = $("sucursal");
const inpFecha = $("fecha");

let cita = null;

function formatoHora(h) {
  const sufijo = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ":00 " + sufijo;
}

function fechaLocalISO(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + dia;
}

function fechaBonita(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function dinero(n) {
  return "$" + n.toLocaleString("es-MX") + " MXN";
}

function escapar(t) {
  const d = document.createElement("div");
  d.textContent = t;
  return d.innerHTML;
}

/* Abre WhatsApp de forma compatible con iPhone/Safari */
function abrirWhatsApp(url) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* Bloquea el scroll de la página si hay menú, modal o visor abierto */
function actualizarScroll() {
  const menuAbierto = nav.classList.contains("abierto");
  const bloquear =
    document.querySelector(".modal.activo, .lightbox.activo") || menuAbierto;
  document.body.style.overflow = bloquear ? "hidden" : "";
  document.body.classList.toggle("menu-abierto", menuAbierto);
}

/* Abre/cierra un elemento con las dos clases (compatible con cualquier CSS) */
function mostrarEl(el) { el.classList.add("activo", "abierto"); }
function ocultarEl(el) { el.classList.remove("activo", "abierto"); }
function estaAbierto(el) { return el.classList.contains("activo") || el.classList.contains("abierto"); }

/* ============================================================
   IMÁGENES: si una extensión falla, prueba con las otras
============================================================ */
const EXTENSIONES = ["jpg", "png", "jpeg", "webp"];

/* Devuelve true si encontró otra extensión que probar */
function reintentarImagen(img) {
  const src = img.getAttribute("src") || "";
  const m = src.match(/^(.*)\.(\w+)(\?.*)?$/);
  if (!m) return false;

  const intentadas = (img.dataset.intentadas || m[2].toLowerCase()).split(",");
  const siguiente = EXTENSIONES.find((e) => !intentadas.includes(e));
  if (!siguiente) return false;

  intentadas.push(siguiente);
  img.dataset.intentadas = intentadas.join(",");
  img.src = m[1] + "." + siguiente;
  return true;
}

/* Cuando ya no hay más extensiones que probar */
function imagenDefinitivamenteRota(img) {
  const slide = img.closest(".slide");
  if (slide) { quitarSlide(slide); return; }

  const fig = img.closest("[data-lightbox]");
  if (fig) fig.hidden = true;
}

document.addEventListener("error", (e) => {
  const img = e.target;
  if (!img || img.tagName !== "IMG" || img.id === "lbImg") return;
  if (!reintentarImagen(img)) imagenDefinitivamenteRota(img);
}, true);

/* ============================================================
   MENÚ: HAMBURGUESA + BARRA SUPERIOR
============================================================ */
function cerrarMenu() {
  nav.classList.remove("abierto");
  if (navLinks) navLinks.classList.remove("abierto");
  navToggle.classList.remove("abierto");
  navToggle.setAttribute("aria-expanded", "false");
  navToggle.setAttribute("aria-label", "Abrir menú");
  actualizarScroll();
}

navToggle.addEventListener("click", () => {
  const abierto = !nav.classList.contains("abierto");
  nav.classList.toggle("abierto", abierto);
  if (navLinks) navLinks.classList.toggle("abierto", abierto);
  navToggle.classList.toggle("abierto", abierto);
  navToggle.setAttribute("aria-expanded", String(abierto));
  navToggle.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
  actualizarScroll();
});

/* ============================================================
   SECCIÓN ACTIVA EN EL MENÚ (marca justo donde estás)
============================================================ */
const enlacesNav = [...document.querySelectorAll("#navLinks a[href^='#']")];
const seccionesNav = enlacesNav
  .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
  .filter(Boolean);

let ticking = false;
let bloqueoClic = false;     // true mientras el scroll lo provocó un clic en el menú
let timerBloqueo = null;

function marcarActivo(id) {
  enlacesNav.forEach((a) => {
    const activo = a.getAttribute("href") === "#" + id;
    a.classList.toggle("activo", activo);
    if (activo) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}

function detectarSeccion() {
  if (!seccionesNav.length) return;

  const linea = nav.offsetHeight + 120;
  let actual = seccionesNav[0];

  seccionesNav.forEach((s) => {
    if (s.getBoundingClientRect().top <= linea) actual = s;
  });

  /* Si llegó al final de la página, marca la última sección */
  const alFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (alFinal) actual = seccionesNav[seccionesNav.length - 1];

  marcarActivo(actual.id);
}

function alScroll() {
  nav.classList.toggle("scrolled", window.scrollY > 20);

  if (bloqueoClic) {
    /* Espera a que termine el desplazamiento suave y entonces revisa */
    clearTimeout(timerBloqueo);
    timerBloqueo = setTimeout(() => { bloqueoClic = false; detectarSeccion(); }, 150);
  } else {
    detectarSeccion();
  }
  ticking = false;
}

window.addEventListener("scroll", () => {
  if (!ticking) {
    requestAnimationFrame(alScroll);
    ticking = true;
  }
}, { passive: true });

/* Al cambiar el tamaño: cierra el menú móvil si ya cabe la barra completa */
window.addEventListener("resize", () => {
  if (window.innerWidth > ANCHO_MENU) cerrarMenu();
  detectarSeccion();
});

/* Al tocar un enlace: se marca de inmediato esa sección y se cierra el menú */
enlacesNav.forEach((a) =>
  a.addEventListener("click", () => {
    marcarActivo(a.getAttribute("href").slice(1));
    bloqueoClic = true;
    clearTimeout(timerBloqueo);
    timerBloqueo = setTimeout(() => { bloqueoClic = false; detectarSeccion(); }, 1000);
    cerrarMenu();
  })
);

/* Los enlaces del pie de página también marcan su sección */
document.querySelectorAll(".f-nav a[href^='#']").forEach((a) =>
  a.addEventListener("click", () => marcarActivo(a.getAttribute("href").slice(1)))
);

alScroll();

/* ============================================================
   HORARIOS: de 10am a 7:30pm, cada 1 hora
   (si eligen hoy, se ocultan las horas que ya pasaron)
============================================================ */
function cargarHoras() {
  const hoy = new Date();
  const esHoy = inpFecha.value === fechaLocalISO(hoy);
  const previa = selHora.value;
  let disponibles = 0;

  selHora.innerHTML = '<option value="">Selecciona una hora</option>';

  for (let h = CONFIG.hora_inicio; h <= CONFIG.hora_fin; h++) {
    if (esHoy && h <= hoy.getHours()) continue;
    const op = document.createElement("option");
    op.value = formatoHora(h);
    op.textContent = formatoHora(h);
    selHora.appendChild(op);
    disponibles++;
  }

  if (disponibles === 0) {
    selHora.innerHTML = '<option value="">Sin horarios hoy, elige otro día</option>';
  }

  if ([...selHora.options].some((o) => o.value === previa)) {
    selHora.value = previa;
  }
}

inpFecha.min = fechaLocalISO(new Date());
cargarHoras();
inpFecha.addEventListener("change", cargarHoras);

/* ============================================================
   MODALES
============================================================ */
function abrir(m) {
  cerrarMenu();
  mostrarEl(m);
  actualizarScroll();
}

function cerrar(m) {
  ocultarEl(m);
  actualizarScroll();
}

document.querySelectorAll("[data-abrir]").forEach((b) =>
  b.addEventListener("click", () => {
    cargarHoras();
    abrir($(b.dataset.abrir));
  })
);

document.querySelectorAll("[data-cerrar]").forEach((b) =>
  b.addEventListener("click", () => cerrar(b.closest(".modal")))
);

document.querySelectorAll(".modal").forEach((m) =>
  m.addEventListener("click", (e) => {
    if (e.target === m) cerrar(m);
  })
);

/* ============================================================
   DATOS DE TRANSFERENCIA (sección Transferencia)
   Se llenan al cargar la página; el concepto lleva el nombre
   del cliente cuando ya agendó.
============================================================ */
function pintarDatosTransferencia() {
  const P = CONFIG.bancos.Progreso;
  const C = CONFIG.bancos.Calzada;

  $("dBancoP").textContent = P.banco;
  $("dCuentaP").textContent = P.cuenta;
  $("dTitularP").textContent = P.titular;

  $("dBancoC").textContent = C.banco;
  $("dCuentaC").textContent = C.cuenta;
  $("dTitularC").textContent = C.titular;

  const concepto = cita
    ? CONFIG.concepto + " - " + cita.nombre
    : CONFIG.concepto;

  const conceptoP = $("dConceptoP");
  if (conceptoP) conceptoP.textContent = concepto;

  const conceptoC = $("dConceptoC");
  if (conceptoC) conceptoC.textContent = concepto;

  const conceptoUnico = $("dConcepto");
  if (conceptoUnico) conceptoUnico.textContent = concepto;
}

function htmlResumen() {
  return (
    "<div><b>Nombre:</b> " + escapar(cita.nombre) + "</div>" +
    "<div><b>Servicio:</b> " + escapar(cita.servicio) + " (" + dinero(cita.precio) + ")</div>" +
    "<div><b>Sucursal:</b> " + escapar(cita.sucursal) + "</div>" +
    "<div><b>Fecha:</b> " + fechaBonita(cita.fecha) + "</div>" +
    "<div><b>Hora:</b> " + escapar(cita.hora) + "</div>" +
    "<div><b>A transferir (50%):</b> " + dinero(cita.anticipo) + "</div>"
  );
}

/* Pinta el resumen en el modal y en la sección Transferencia */
function pintarCita() {
  const resumenTransfer = $("resumenTransfer");

  if (!cita) {
    $("resumenCita").innerHTML = "";
    resumenTransfer.innerHTML = "";
    resumenTransfer.hidden = true;
    pintarDatosTransferencia();
    return;
  }

  const html = htmlResumen();
  $("resumenCita").innerHTML = html;
  resumenTransfer.innerHTML = html;
  resumenTransfer.hidden = false;
  pintarDatosTransferencia();
}

/* Guardar / recuperar la cita (por si el navegador recarga al volver de WhatsApp) */
function guardarCita() {
  try { sessionStorage.setItem(CLAVE_CITA, JSON.stringify(cita)); } catch (e) {}
}

function borrarCitaGuardada() {
  try { sessionStorage.removeItem(CLAVE_CITA); } catch (e) {}
}

function cargarCitaGuardada() {
  try {
    const t = sessionStorage.getItem(CLAVE_CITA);
    if (!t) return null;
    const c = JSON.parse(t);
    if (c && c.nombre && c.servicio in SERVICIOS && c.sucursal && c.fecha && c.hora) return c;
  } catch (e) {}
  return null;
}

/* Lleva a la persona a la sección de transferencia */
function irATransferencia() {
  const sec = $("transferencia");
  if (!sec) return;
  marcarActivo("transferencia");
  bloqueoClic = true;
  clearTimeout(timerBloqueo);
  timerBloqueo = setTimeout(() => { bloqueoClic = false; detectarSeccion(); }, 1000);
  sec.scrollIntoView({ behavior: menosMovimiento ? "auto" : "smooth", block: "start" });
}

/* ============================================================
   FORMULARIO → MODAL "CONFIRMA TU ESPACIO"
============================================================ */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  errorCita.textContent = "";

  const nombre = $("nombre").value.trim().replace(/\s+/g, " ");
  const servicio = selServicio.value;
  const sucursal = selSucursal ? selSucursal.value : "";
  const fecha = inpFecha.value;
  const hora = selHora.value;

  if (nombre.split(" ").length < 2 || nombre.length < 5) {
    errorCita.textContent = "Escribe tu nombre completo (nombre y apellido).";
    return;
  }
  if (!servicio || !(servicio in SERVICIOS)) {
    errorCita.textContent = "Selecciona el servicio que quieres.";
    return;
  }
  if (!sucursal || !(sucursal in CONFIG.bancos)) {
    errorCita.textContent = "Selecciona la sucursal.";
    return;
  }
  if (!fecha) {
    errorCita.textContent = "Elige la fecha de tu cita.";
    return;
  }
  if (fecha < inpFecha.min) {
    errorCita.textContent = "La fecha no puede ser anterior a hoy.";
    return;
  }
  if (!hora) {
    errorCita.textContent = "Elige una hora entre 10:00 am y 7:30 pm.";
    return;
  }

  const precio = SERVICIOS[servicio];
  const anticipo = precio / 2;

  try {
    cita = { nombre, servicio, precio, anticipo, sucursal, fecha, hora };
    guardarCita();
    pintarCita();
    cerrar(modalCita);
    abrir(modalAviso);
  } catch (err) {
    errorCita.textContent = "Error: " + err.message;
  }
});

$("btnVolver").addEventListener("click", () => {
  cerrar(modalAviso);
  abrir(modalCita);
});

/* ============================================================
   PASO 1: CONFIRMAR ESPACIO → WHATSAPP → SECCIÓN TRANSFERENCIA
============================================================ */
$("btnConfirmarEspacio").addEventListener("click", () => {
  if (!cita) return;

  const mensaje =
    "*Consulta de disponibilidad - Chaka's Style*\n\n" +
    "Hola, quiero agendar una cita. ¿Tienen disponible este espacio?\n\n" +
    "*Nombre:* " + cita.nombre + "\n" +
    "*Servicio:* " + cita.servicio + " (" + dinero(cita.precio) + ")\n" +
    "*Sucursal:* " + cita.sucursal + "\n" +
    "*Fecha:* " + fechaBonita(cita.fecha) + "\n" +
    "*Hora:* " + cita.hora + "\n\n" +
    "Quedo atento a su confirmación antes de realizar la transferencia del 50%.";

  const url = "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(mensaje);
  abrirWhatsApp(url);

  /* Al regresar de WhatsApp la persona ya queda en Transferencia */
  cerrar(modalAviso);
  setTimeout(irATransferencia, 120);
});

/* ============================================================
   PASO 2: "YA TRANSFERÍ" → ENVÍA EL COMPROBANTE POR WHATSAPP
============================================================ */
$("btnYaTransferi").addEventListener("click", () => {
  /* Si todavía no agendó, primero se abre el formulario */
  if (!cita) {
    cargarHoras();
    abrir(modalCita);
    return;
  }

  const mensaje =
    "*Comprobante de transferencia - Chaka's Style*\n\n" +
    "*Nombre:* " + cita.nombre + "\n" +
    "*Servicio:* " + cita.servicio + " (" + dinero(cita.precio) + ")\n" +
    "*Sucursal:* " + cita.sucursal + "\n" +
    "*Fecha:* " + fechaBonita(cita.fecha) + "\n" +
    "*Hora:* " + cita.hora + "\n" +
    "*Anticipo (50%):* " + dinero(cita.anticipo) + "\n\n" +
    "Ya realicé la transferencia del 50% para confirmar mi cita. Te envío mi comprobante.";

  const url = "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(mensaje);
  abrirWhatsApp(url);

  form.reset();
  cargarHoras();
  cita = null;
  borrarCitaGuardada();
  pintarCita();
});

/* Al cargar: llena los datos y, si había una cita en curso, la recupera
   y deja a la persona en la sección Transferencia */
cita = cargarCitaGuardada();
pintarCita();

if (cita) {
  window.addEventListener("load", () => setTimeout(irATransferencia, 300));
}

/* ============================================================
   VISOR DE FOTOS: CORTES EN GRANDE
============================================================ */
const todasLasFotos = [...document.querySelectorAll("[data-lightbox]")];
const lbImg = $("lbImg");
const lbCap = $("lbCap");
let lbIndice = 0;
let lbFoco = null;

/* Solo las fotos que sí cargaron */
function fotosVisibles() {
  return todasLasFotos.filter((f) => !f.hidden);
}

/* Ruta de la foto: usa la imagen ya cargada (con la extensión que funcionó) */
function rutaFoto(fig) {
  const im = fig.querySelector("img");
  return (im && (im.currentSrc || im.src)) || fig.dataset.src || "";
}

function textoFoto(fig) {
  const im = fig.querySelector("img");
  return fig.dataset.alt || (im && im.alt) || "";
}

function mostrarFoto(i) {
  const fotos = fotosVisibles();
  if (!fotos.length) return;
  lbIndice = (i + fotos.length) % fotos.length;

  const f = fotos[lbIndice];
  lbImg.classList.add("cargando");
  lbImg.onload = () => lbImg.classList.remove("cargando");
  lbImg.src = rutaFoto(f);
  lbImg.alt = textoFoto(f);
  lbCap.textContent = textoFoto(f) + "  ·  " + (lbIndice + 1) + " / " + fotos.length;

  /* Precarga la foto siguiente para que el cambio sea inmediato */
  const sig = fotos[(lbIndice + 1) % fotos.length];
  new Image().src = rutaFoto(sig);
}

function abrirVisor(fig) {
  const fotos = fotosVisibles();
  lbFoco = document.activeElement;
  mostrarFoto(fotos.indexOf(fig));
  mostrarEl(lightbox);
  actualizarScroll();
  const btn = lightbox.querySelector("[data-lb-cerrar]");
  if (btn) btn.focus();
}

function cerrarVisor() {
  ocultarEl(lightbox);
  actualizarScroll();
  if (lbFoco && lbFoco.focus) lbFoco.focus();
}

todasLasFotos.forEach((f) => {
  f.addEventListener("click", () => abrirVisor(f));
  f.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirVisor(f);
    }
  });
});

$("lbPrev").addEventListener("click", () => mostrarFoto(lbIndice - 1));
$("lbNext").addEventListener("click", () => mostrarFoto(lbIndice + 1));
lightbox.querySelector("[data-lb-cerrar]").addEventListener("click", cerrarVisor);

/* Clic en el fondo oscuro cierra el visor */
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox || e.target.classList.contains("lb-fig")) cerrarVisor();
});

/* Deslizar con el dedo en el visor */
let lbX = null;
lightbox.addEventListener("touchstart", (e) => { lbX = e.changedTouches[0].clientX; }, { passive: true });
lightbox.addEventListener("touchend", (e) => {
  if (lbX === null) return;
  const dx = e.changedTouches[0].clientX - lbX;
  if (Math.abs(dx) > 50) mostrarFoto(lbIndice + (dx < 0 ? 1 : -1));
  lbX = null;
}, { passive: true });

/* ============================================================
   CARRUSEL DE INSTALACIONES
============================================================ */
const carrusel = $("carruselInst");
const carPista = $("carPista");
const carPuntos = $("carPuntos");
const carPrev = $("carPrev");
const carNext = $("carNext");

let slides = [...carPista.querySelectorAll(".slide")];
let carIndice = 0;
let carTimer = null;

function irA(n) {
  if (!slides.length) return;
  carIndice = (n + slides.length) % slides.length;
  carPista.style.transform = "translateX(-" + carIndice * 100 + "%)";

  slides.forEach((s, i) => s.setAttribute("aria-hidden", String(i !== carIndice)));
  [...carPuntos.children].forEach((p, i) => {
    p.classList.toggle("activo", i === carIndice);
    p.setAttribute("aria-current", i === carIndice ? "true" : "false");
  });
}

function construirCarrusel() {
  carPuntos.innerHTML = "";

  slides.forEach((_, i) => {
    const p = document.createElement("button");
    p.type = "button";
    p.className = "punto";
    p.setAttribute("aria-label", "Ir a la foto " + (i + 1));
    p.addEventListener("click", () => { irA(i); reiniciarAuto(); });
    carPuntos.appendChild(p);
  });

  const varias = slides.length > 1;
  carPrev.hidden = !varias;
  carNext.hidden = !varias;
  carPuntos.hidden = !varias;
  carrusel.classList.toggle("vacio", slides.length === 0);

  irA(Math.min(carIndice, Math.max(slides.length - 1, 0)));
}

function iniciarAuto() {
  if (menosMovimiento || slides.length < 2) return;
  detenerAuto();
  carTimer = setInterval(() => irA(carIndice + 1), CONFIG.carrusel_segundos * 1000);
}

function detenerAuto() {
  clearInterval(carTimer);
  carTimer = null;
}

function reiniciarAuto() {
  detenerAuto();
  iniciarAuto();
}

carPrev.addEventListener("click", () => { irA(carIndice - 1); reiniciarAuto(); });
carNext.addEventListener("click", () => { irA(carIndice + 1); reiniciarAuto(); });

/* Pausa al pasar el cursor o al enfocar con teclado */
carrusel.addEventListener("mouseenter", detenerAuto);
carrusel.addEventListener("mouseleave", iniciarAuto);
carrusel.addEventListener("focusin", detenerAuto);
carrusel.addEventListener("focusout", iniciarAuto);

/* Flechas del teclado */
carrusel.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { irA(carIndice - 1); reiniciarAuto(); }
  if (e.key === "ArrowRight") { irA(carIndice + 1); reiniciarAuto(); }
});

/* Deslizar con el dedo */
let carX = null;
carrusel.addEventListener("touchstart", (e) => {
  carX = e.changedTouches[0].clientX;
  detenerAuto();
}, { passive: true });

carrusel.addEventListener("touchend", (e) => {
  if (carX !== null) {
    const dx = e.changedTouches[0].clientX - carX;
    if (Math.abs(dx) > 40) irA(carIndice + (dx < 0 ? 1 : -1));
  }
  carX = null;
  iniciarAuto();
}, { passive: true });

/* Pausa cuando la pestaña no está visible */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) detenerAuto();
  else iniciarAuto();
});

/* Si una foto no existe en ninguna extensión, se quita del carrusel
   en lugar de mostrar una imagen rota */
function quitarSlide(s) {
  if (!slides.includes(s)) return;
  slides = slides.filter((x) => x !== s);
  s.remove();
  construirCarrusel();
  reiniciarAuto();
}

/* Carga todas las fotos para detectar errores (el manejo de errores
   y el cambio de extensión lo hace el listener global de imágenes) */
slides.forEach((s) => {
  const img = s.querySelector("img");
  if (img) img.loading = "eager";
});

construirCarrusel();
iniciarAuto();

/* ============================================================
   TECLA ESCAPE (cierra lo que esté abierto, en orden)
============================================================ */
document.addEventListener("keydown", (e) => {
  if (estaAbierto(lightbox)) {
    if (e.key === "Escape") cerrarVisor();
    if (e.key === "ArrowLeft") mostrarFoto(lbIndice - 1);
    if (e.key === "ArrowRight") mostrarFoto(lbIndice + 1);
    return;
  }

  if (e.key === "Escape") {
    const abiertos = [...document.querySelectorAll(".modal")].filter(estaAbierto);
    if (abiertos.length) abiertos.forEach(cerrar);
    else if (nav.classList.contains("abierto")) cerrarMenu();
  }
});

/* ============================================================
   ANIMACIÓN DE APARICIÓN AL HACER SCROLL
============================================================ */
const revelables = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window && !menosMovimiento) {
  const obs = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("visible");
          obs.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revelables.forEach((el) => obs.observe(el));
} else {
  revelables.forEach((el) => el.classList.add("visible"));
}

/* ============================================================
   IMÁGENES QUE YA FALLARON ANTES DE CARGAR ESTE SCRIPT
============================================================ */
document.querySelectorAll("img").forEach((img) => {
  if (img.complete && img.naturalWidth === 0) {
    if (!reintentarImagen(img)) imagenDefinitivamenteRota(img);
  }
});

/* ============================================================
   AÑO DEL FOOTER
============================================================ */
const anioEl = $("anio");
if (anioEl) anioEl.textContent = new Date().getFullYear();

/* ============================================================
   CALENDARIO: en PC se abre al tocar todo el campo;
   en iPhone/iPad ya es nativo y no se toca
============================================================ */
const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

document.querySelectorAll('input[type="date"]').forEach(function (input) {
  if (esIOS) return;
  input.addEventListener("click", function () {
    try {
      if (typeof input.showPicker === "function") input.showPicker();
    } catch (e) {}
  });
});

/* ============================================================
   COPIAR CADA DATO DE TRANSFERENCIA POR SEPARADO (solo el valor)
============================================================ */
document.querySelectorAll("[data-copiar-id]").forEach(function (btn) {
  var textoOriginal = btn.textContent;
  var timer = null;

  btn.addEventListener("click", function () {
    var el = document.getElementById(btn.getAttribute("data-copiar-id"));
    if (!el) return;

    var texto = el.textContent.trim();
    if (btn.hasAttribute("data-sin-espacios")) {
      texto = texto.replace(/\s+/g, "");
    }

    function avisar(ok) {
      btn.textContent = ok ? "¡Copiado!" : "Error";
      btn.classList.toggle("copiado", ok);
      clearTimeout(timer);
      timer = setTimeout(function () {
        btn.textContent = textoOriginal;
        btn.classList.remove("copiado");
      }, 1800);
    }

    function copiarRespaldo() {
      var t = document.createElement("textarea");
      t.value = texto;
      t.setAttribute("readonly", "");
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(t);
      avisar(ok);
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(function () { avisar(true); }, copiarRespaldo);
    } else {
      copiarRespaldo();
    }
  });
});