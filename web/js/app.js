const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const escapa = t => String(t || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hms = s => {
  if (!s) return "—";
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + "h " : "") + (m || h ? m + "m " : "") + x + "s";
};
const isoASeg = iso => {
  if (!iso) return 0;
  const f = /T(\d{2}):(\d{2}):(\d{2})/.exec(iso);
  return f ? (+f[1]) * 3600 + (+f[2]) * 60 + (+f[3]) : 0;
};

/* cursor */
const punto = $(".punto"), aro = $(".aro"), antorcha = $(".antorcha");
let px = innerWidth / 2, py = innerHeight / 2, ax = px, ay = py;
addEventListener("pointermove", e => { px = e.clientX; py = e.clientY; }, { passive: true });
(function mueve() {
  ax += (px - ax) * .16; ay += (py - ay) * .16;
  if (punto) punto.style.transform = `translate3d(${px}px,${py}px,0) translate(-50%,-50%)`;
  if (aro) aro.style.transform = `translate3d(${ax}px,${ay}px,0) translate(-50%,-50%)`;
  if (antorcha) antorcha.style.transform = `translate3d(${px - 320}px,${py - 320}px,0)`;
  requestAnimationFrame(mueve);
})();
addEventListener("pointerover", e => {
  if (e.target.closest("a,button,.tarjeta,.clase>header")) aro?.classList.add("activo");
});
addEventListener("pointerout", e => {
  if (e.target.closest("a,button,.tarjeta,.clase>header")) aro?.classList.remove("activo");
});

/* revelado */
const rev = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("vis")), { threshold: .1 });
const observar = () => $$(".rev:not(.vis)").forEach(e => rev.observe(e));

/* inclinación 3d */
function inclina(el) {
  let pendiente = false, ex = 0, ey = 0;
  el.addEventListener("pointermove", e => {
    const r = el.getBoundingClientRect();
    ex = (e.clientX - r.left) / r.width - .5;
    ey = (e.clientY - r.top) / r.height - .5;
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      el.style.transform = `perspective(700px) rotateY(${ex * 8}deg) rotateX(${-ey * 8}deg) translateY(-4px)`;
      pendiente = false;
    });
  }, { passive: true });
  el.addEventListener("pointerleave", () => { el.style.transform = ""; });
}

/* ---------------- portada ---------------- */
if ($("#rejilla")) {
  let cursos = [], filtro = "all";

  fetch("/api/cursos").then(r => r.json()).then(d => {
    cursos = d.cursos || [];
    $("#total").textContent = d.total;
    $("#bandaTemas").textContent = cursos.reduce((a, c) => a + c.temas, 0).toLocaleString("es");
    $("#bandaHoras").textContent = Math.round(cursos.reduce((a, c) => a + c.segundos, 0) / 3600).toLocaleString("es");

    const cinta = $("#cinta");
    const nombres = cursos.slice(0, 26).map(c => c.nombre).sort(() => Math.random() - .5).join(" <span>·</span> ");
    cinta.innerHTML = (nombres + " <span>·</span> ").repeat(2);

    montaSpot();
    pintaRail();
    pintaUltimos();
    pintaChips();
    render();
  }).catch(() => $("#rejilla").innerHTML = '<p class="vacio">No se pudo cargar.</p>');

  /* spotlight */
  let orden = [], pos = 0, timer = null;
  function montaSpot() {
    orden = cursos.filter(c => c.imagen && c.temas > 3).sort(() => Math.random() - .5).slice(0, 6);
    orden.forEach(c => { const im = new Image(); im.src = "/img/" + c.imagen; });
    const puntos = $("#spotPuntos");
    puntos.innerHTML = orden.map((_, i) => `<button data-i="${i}"><b></b></button>`).join("");
    puntos.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { pos = +b.dataset.i; pintaSpot(); } });
    $("#spotSiguiente").addEventListener("click", () => { pos = (pos + 1) % orden.length; pintaSpot(); });
    pintaSpot();
  }
  function pintaSpot() {
    const c = orden[pos];
    if (!c) return;
    $("#spotFondo").style.backgroundImage = `url(/img/${c.imagen})`;
    $("#spotFoto").src = "/img/" + c.imagen;
    $("#spotFoto").alt = c.nombre;
    $("#spotTitulo").innerHTML = escapa(c.nombre).replace(/ (y|e|de|del|la|el|con|para) /i, " <em>$1</em> ");
    $("#spotMeta").innerHTML = `<span><b>${c.clases}</b> clases</span><span><b>${c.temas}</b> temas</span><span><b>${hms(c.segundos)}</b></span>`;
    $("#spotAbrir").href = "/curso/" + c.slug;
    $$("#spotPuntos button").forEach((b, i) => { b.classList.remove("on"); if (i === pos) { void b.offsetWidth; b.classList.add("on"); } });
    clearTimeout(timer);
    timer = setTimeout(() => { pos = (pos + 1) % orden.length; pintaSpot(); }, 5200);
  }

  /* destacados */
  function pintaRail() {
    $("#rail").innerHTML = cursos.filter(c => c.imagen).sort((a, b) => b.temas - a.temas).slice(0, 10)
      .map(c => tarjeta(c)).join("");
    $$("#rail .tarjeta").forEach(inclina);
    observar();
    arrastrable($("#rail"));
  }

  /* lo ultimo publicado */
  function pintaUltimos() {
    const caja = $("#railUltimos");
    if (!caja) return;
    const lista = [...cursos].sort((a, b) => String(b.creado || "").localeCompare(String(a.creado || "")))
      .slice(0, 10);
    caja.innerHTML = lista.map(c => tarjeta(c, "reciente")).join("");
    $$("#railUltimos .tarjeta").forEach(inclina);
    observar();
    arrastrable(caja);
  }

  /* arrastrar con el mouse como en el celular */
  function arrastrable(el) {
    let bajo = false, x0 = 0, s0 = 0, movido = false;
    el.addEventListener("pointerdown", e => {
      bajo = true; movido = false; x0 = e.clientX; s0 = el.scrollLeft;
      if (e.pointerType === "mouse") e.preventDefault();
      el.classList.add("arrastrando");
    });
    el.addEventListener("pointermove", e => {
      if (!bajo) return;
      const d = e.clientX - x0;
      if (!movido && Math.abs(d) > 4) {
        movido = true;
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      el.scrollLeft = s0 - d;
    });
    ["pointerup", "pointercancel"].forEach(ev => el.addEventListener(ev, () => {
      bajo = false; el.classList.remove("arrastrando");
    }));
    el.addEventListener("click", e => { if (movido) { e.preventDefault(); e.stopPropagation(); } }, true);
    el.addEventListener("wheel", e => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const tope = el.scrollWidth - el.clientWidth;
      const puede = e.deltaY > 0 ? el.scrollLeft < tope - 1 : el.scrollLeft > 0;
      if (!puede) return;                     // en el borde deja seguir a la página
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  /* chips */
  const CATS = {
    "IA": /ia|gpt|agente|machine|llm|prompt/i, "Cloud": /aws|azure|cloud|docker|kubernetes|devops/i,
    "Seguridad": /segur|hack|pentest|ciber/i, "Datos": /sql|dato|python|pandas|power bi/i,
    "Frontend": /react|vue|angular|css|html|javascript|next/i, "Diseño": /dise|ux|figma|canva|foto/i,
    "Gestión": /lider|agil|scrum|negocio|finanz|marketing/i
  };
  function pintaChips() {
    $("#chips").innerHTML = Object.keys(CATS).map(k => `<button class="chip" data-cat="${k}">${k}</button>`).join("")
      + '<button class="chip on" data-cat="all">Todos</button>';
    $("#chips").addEventListener("click", e => {
      const b = e.target.closest(".chip"); if (!b) return;
      filtro = b.dataset.cat;
      $$(".chip").forEach(x => x.classList.toggle("on", x === b));
      tope = 24;
      render();
    });
  }

  function filtra() {
    const q = ($("#buscar").value || "").trim().toLowerCase();
    return cursos.filter(c => {
      const okCat = filtro === "all" || (CATS[filtro] || /x/).test(c.nombre || "");
      const okQ = !q || (c.nombre || "").toLowerCase().includes(q);
      return okCat && okQ;
    });
  }

  function tarjeta(c, sello = "curso") {
    const foto = c.imagen
      ? `<img src="/img/${c.imagen}" alt="" loading="lazy" decoding="async" draggable="false">`
      : "";
    return `<a class="tarjeta rev" href="/curso/${c.slug}">
      <div class="foto${c.imagen ? "" : " sin"}">${foto}
        <span class="sello${sello === "reciente" ? " reciente" : ""}">${sello}</span><div class="velo-hover"><span>abrir</span></div></div>
      <div class="cuerpo"><h3>${escapa(c.nombre)}</h3>
        <div class="pie-t"><span><b>${c.temas}</b> temas</span><span>${c.segundos ? hms(c.segundos) : c.clases + " clases"}</span></div>
      </div></a>`;
  }

  function pinta(c) {
    $("#visibles").textContent = c.length;
    $("#rejilla").innerHTML = c.length ? c.map(tarjeta).join("")
      : '<p class="vacio">Nada por aquí. Prueba otra palabra.</p>';
    $$("#rejilla .tarjeta").forEach(inclina);
    observar();
  }

  /* paginado: primero 24, después de a 24 */
  let tope = 24;
  function render() {
    const todos = filtra();
    pinta(todos.slice(0, tope));
    const faltan = Math.max(0, todos.length - tope);
    $("#verMas").style.display = todos.length ? "flex" : "none";
    $("#mas").style.display = faltan ? "inline-block" : "none";
    $("#restantes").textContent = faltan ? "quedan " + faltan + " de " + todos.length : "eso es todo";
    if (!faltan) $("#restantes").textContent = todos.length ? "eso es todo" : "";
  }
  $("#mas").addEventListener("click", () => { tope += 24; render(); });

  let t;
  $("#buscar").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { tope = 24; render(); }, 130); });

  /* parallax del spotlight */
  let parado = false, mx = 0, my = 0;
  addEventListener("pointermove", e => {
    mx = (e.clientX / innerWidth - .5) * 14; my = (e.clientY / innerHeight - .5) * 10;
    if (parado) return;
    parado = true;
    requestAnimationFrame(() => {
      const info = $("#spotInfo");
      if (info) info.style.transform = `translate3d(${mx}px,${my}px,0)`;
      parado = false;
    });
  }, { passive: true });
}

/* ---------------- curso ---------------- */
if ($("#curso")) {
  const slug = location.pathname.split("/").pop();

  fetch("/api/curso/" + slug).then(r => r.json()).then(d => {
    document.title = d.nombre + " — MYTHOS II";
    $("#miga").textContent = d.nombre;
    $("#titulo").innerHTML = escapa(d.nombre).replace(/ (y|e|de|del|la|el|los|las|para) /i, " <em>$1</em> ");
    $("#tapa").src = "/img/" + d.imagen;
    $("#meta").innerHTML = `<span><b>${d.clases.length}</b> clases</span><span><b>${d.total_temas}</b> temas</span>
      <span>duracion total <b>${hms(d.segundos)}</b></span>`;

    const cont = document.createElement("div");
    cont.className = "reproductor";
    cont.innerHTML = `<div class="marco"></div>
      <div class="ahora"><b id="ahoraTema">Elegí un tema para empezar</b><span id="ahoraDur"></span></div>`;
    cont.style.display = "none";

    const lista = document.createElement("ul");
    lista.className = "clases";
    d.clases.forEach((cl, i) => {
      const li = document.createElement("li");
      li.className = "clase";
      li.innerHTML = `<header><span class="num">${String(i + 1).padStart(2, "0")}</span>
          <h3>${escapa(cl.titulo || "Clase")}</h3><span class="cuenta">${cl.temas.length} temas</span></header>
        <ul class="temas">${cl.temas.map(t => `
          <li class="tema"><button ${t.token ? 'class="muestra"' : 'class="sin"'} data-token="${t.token || ""}"
             data-titulo="${escapa(t.titulo || "")}">${escapa(t.titulo || "")}</button>
          <span class="t">${hms(isoASeg(t.duracion))}</span></li>`).join("")}</ul>`;
      li.querySelector("header").addEventListener("click", () => li.classList.toggle("abierta"));
      lista.appendChild(li);
    });

    $("#curso").append(cont, lista);

    function abreMuestra(b) {
      const token = b.dataset.token;
      cont.style.display = "block";
      const marco = $(".marco", cont);
      if (token.startsWith("vimeo:")) {
        marco.innerHTML = `<iframe src="/video/${token.slice(6)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      } else if (token.startsWith("demo:")) {
        marco.innerHTML = `<iframe src="/demo/${token.slice(5)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      }
      $("#ahoraTema").textContent = b.dataset.titulo;
      $("#ahoraDur").textContent = b.closest(".tema").querySelector(".t").textContent;
    }
    const primera = lista.querySelector("button.muestra");
    if (primera) abreMuestra(primera);

    if (!d.total_temas) {
      const nota = document.createElement("p");
      nota.className = "vacio";
      nota.textContent = "Temario en preparación. Este curso ya está en el catálogo pero todavía no tiene clases publicadas.";
      lista.replaceWith(nota);
    }

    lista.addEventListener("click", async e => {
      const b = e.target.closest("button[data-token]");
      if (!b || !b.dataset.token) return;
      const token = b.dataset.token;
      cont.style.display = "block";
      const marco = $(".marco", cont);
      if (token.startsWith("vimeo:")) {
        marco.innerHTML = `<iframe src="/video/${token.slice(6)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      } else if (token.startsWith("demo:")) {
        marco.innerHTML = `<iframe src="/demo/${token.slice(5)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      } else if (token.startsWith("http")) {
        marco.innerHTML = '<video controls playsinline autoplay muted style="width:100%;height:100%;background:#000"></video>';
        const v = marco.querySelector("video");
        let hls = null;
        v.addEventListener("error", () => {
          marco.innerHTML = '<div style="display:grid;place-items:center;height:100%;gap:10px;text-align:center;padding:20px">' +
            '<p style="color:#9a948c;font-size:13px;max-width:40ch">Este navegador no pudo abrir el video de muestra.</p>' +
            '<a class="pastilla-vidrio" href="' + token + '" target="_blank" rel="noopener">Abrir el enlace directo</a></div>';
        });
        if (v.canPlayType("application/vnd.apple.mpegurl")) {
          v.src = token;
        } else {
          try {
            const Motor = window.Hls;
            if (!Motor) throw new Error("sin hls");
            hls = new Motor({ maxBufferLength: 20 });
            hls.loadSource(token);
            hls.attachMedia(v);
          } catch (_) { v.src = token; }
        }
        v.play().catch(() => {});
      } else {
        marco.innerHTML = `<iframe src="/media/${token}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
      }
      $("#ahoraTema").textContent = b.dataset.titulo;
      $("#ahoraDur").textContent = b.closest(".tema").querySelector(".t").textContent;
      $$(".tema button").forEach(x => x.style.color = "");
      b.style.color = "var(--brasa)";
      cont.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }).catch(() => $("#titulo").textContent = "Curso no encontrado");
}
