(() => {
  "use strict";

  const CERTAINTY = {
    documento: "Documento",
    memorias: "Memorias de Gustavo",
    testimonio: "Testimonio familiar",
    hipotesis: "Hipótesis"
  };
  const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  const app = document.getElementById("app");
  const drawer = document.getElementById("drawer");
  const drawerBody = document.getElementById("drawer-body");
  const scrim = document.getElementById("scrim");

  let data, byId, parentUnion, unionsOf, changelog;
  let history = [];

  // ---------- Datos ----------
  async function load() {
    const [fam, log] = await Promise.all([
      fetch("data/family.json", { cache: "no-cache" }).then(r => r.json()),
      fetch("data/changelog.json", { cache: "no-cache" }).then(r => r.json())
    ]);
    data = fam;
    changelog = log;
    byId = new Map(data.people.map(p => [p.id, p]));
    parentUnion = new Map();
    unionsOf = new Map();
    data.unions.forEach((u, i) => {
      u.id = "u" + i;
      u.children.forEach(c => parentUnion.set(c, u));
      u.partners.forEach(p => {
        if (!unionsOf.has(p)) unionsOf.set(p, []);
        unionsOf.get(p).push(u);
      });
    });
    document.getElementById("version-label").textContent =
      `Versión ${data.version} · actualizado el ${fmtDate(data.updated)}`;
  }

  const parentsOf = id => (parentUnion.get(id)?.partners || []).map(x => byId.get(x));
  const partnersOf = id => (unionsOf.get(id) || []).flatMap(u => u.partners.filter(p => p !== id)).map(x => byId.get(x));
  const childrenOf = id => (unionsOf.get(id) || []).flatMap(u => u.children).map(x => byId.get(x));
  const siblingsOf = id => {
    const u = parentUnion.get(id);
    return u ? u.children.filter(c => c !== id).map(x => byId.get(x)) : [];
  };
  const isHypLink = childId => parentUnion.get(childId)?.certainty === "hipotesis";

  // ---------- Formato ----------
  function fmtDate(s) {
    if (!s) return "";
    const [y, m, d] = String(s).split("-");
    if (d) return `${+d} ${MONTHS[+m - 1]} ${y}`;
    if (m) return `${MONTHS[+m - 1]} ${y}`;
    return y;
  }
  function years(p) {
    if (p.living === true) return "";
    const b = p.birth?.date ? (p.birth.approx ? "c. " : "") + String(p.birth.date).slice(0, 4) : "";
    const d = p.death?.date ? String(p.death.date).slice(0, 4) : "";
    if (!b && !d) return "";
    return `${b || "?"} – ${d || (p.living === false ? "?" : "")}`.trim();
  }
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shortPlace = s => (s || "").split("(")[0].split(",")[0].trim();

  // ---------- Tarjetas ----------
  function card(p, opts = {}) {
    if (!p) return `<div class="card ghost"><div class="card-name">Sin identificar</div><div class="card-meta">${opts.ghostNote || "Rama abierta"}</div></div>`;
    const meta = [years(p), p.living === true ? "" : shortPlace(p.birth?.place)].filter(Boolean).join(" · ");
    const cls = ["card", p.sex, opts.focus ? "focus" : "", opts.hyp ? "hyp" : ""].join(" ");
    return `<button class="${cls}" data-person="${p.id}" ${opts.style ? `style="${opts.style}"` : ""}>
      <div class="card-name">${esc(p.name)}</div>
      ${meta ? `<div class="card-meta">${esc(meta)}</div>` : ""}
      ${opts.tag ? `<span class="card-tag">${esc(opts.tag)}</span>` : ""}
    </button>`;
  }

  // ---------- Vista: Explorar ----------
  function viewExplore(id) {
    const p = byId.get(id) || byId.get(startId());
    if (history[history.length - 1] !== p.id) history = [...history.filter(h => h !== p.id), p.id].slice(-6);

    const parents = parentsOf(p.id);
    const grandGroups = parents.map(par => ({ par, gps: parentsOf(par.id) }));
    const siblings = siblingsOf(p.id);
    const childUnions = (unionsOf.get(p.id) || []).filter(u => u.children.length);

    let html = `
      <section class="intro">
        <div>
          <h1>Explorar la familia</h1>
          <p>Hacé clic en cualquier persona para centrar el árbol en ella, o en la persona central para ver su ficha.</p>
        </div>
        ${searchBox()}
      </section>
      <div class="breadcrumbs">Recorrido: ${history.map(h => `<a href="#/persona/${h}">${esc(byId.get(h).name.split(" ")[0])}</a>`).join(" › ")}</div>`;

    if (grandGroups.some(g => g.gps.length)) {
      html += `<div class="gen"><p class="gen-label">Abuelos</p><div class="gen-row">` +
        grandGroups.map(g => `<div class="group"><span class="group-caption">padres de ${esc(g.par.name.split(" ")[0])}</span>${
          g.gps.length ? g.gps.map(gp => card(gp, { hyp: isHypLink(g.par.id), tag: isHypLink(g.par.id) ? "vínculo hipotético" : "" })).join("") : card(null)
        }</div>`).join("") + `</div></div><div class="connector"></div>`;
    }
    if (parents.length) {
      html += `<div class="gen"><p class="gen-label">Padres</p><div class="gen-row"><div class="group">${
        parents.map(pp => card(pp, { hyp: isHypLink(p.id), tag: isHypLink(p.id) ? "vínculo hipotético" : "" })).join("")
      }</div></div></div><div class="connector"></div>`;
    }

    const partners = partnersOf(p.id);
    html += `<div class="gen"><div class="gen-row focus-row">
      ${siblings.length ? `<div class="group"><span class="group-caption">hermanos</span>${siblings.map(s => card(s)).join("")}</div>` : ""}
      <div class="group" style="border-style:solid">${card(p, { focus: true, tag: "ver ficha" })}${partners.map(x => card(x, { tag: "pareja" })).join("")}</div>
    </div></div>`;

    if (childUnions.length) {
      html += `<div class="connector"></div><div class="gen"><p class="gen-label">Hijos</p><div class="gen-row">` +
        childUnions.map(u => {
          const other = u.partners.find(x => x !== p.id);
          return `<div class="group">${other ? `<span class="group-caption">con ${esc(byId.get(other).name.split(" ")[0])}</span>` : ""}${u.children.map(c => card(byId.get(c))).join("")}</div>`;
        }).join("") + `</div></div>`;
    }
    html += legend();
    app.innerHTML = html;
    wireSearch();
  }

  function legend() {
    return `<div class="legend">
      <span><span class="dot" style="background:var(--m)"></span>Hombre</span>
      <span><span class="dot" style="background:var(--f)"></span>Mujer</span>
      <span>Borde punteado: vínculo hipotético</span>
      <span>Personas vivas: solo nombre y parentesco</span>
    </div>`;
  }

  function searchBox() {
    return `<div class="search"><input type="search" id="search" placeholder="Buscar a alguien…" autocomplete="off" aria-label="Buscar persona"><div class="search-results" id="search-results"></div></div>`;
  }
  function norm(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function wireSearch() {
    const input = document.getElementById("search");
    const box = document.getElementById("search-results");
    if (!input) return;
    input.addEventListener("input", () => {
      const q = norm(input.value.trim());
      if (!q) { box.classList.remove("open"); return; }
      const hits = data.people.filter(p => norm(p.name + " " + (p.alt || "") + " " + (p.nick || "")).includes(q)).slice(0, 12);
      box.innerHTML = hits.length
        ? hits.map(p => `<button data-goto="${p.id}">${esc(p.name)} <small>${esc(years(p))}</small></button>`).join("")
        : `<button disabled>Sin resultados</button>`;
      box.classList.add("open");
    });
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") box.querySelector("[data-goto]")?.click();
    });
  }

  // ---------- Vista: Ascendencia ----------
  const ME_KEY = "arbol.yo";
  const getMe = () => { try { const id = localStorage.getItem(ME_KEY); return byId.has(id) ? id : null; } catch { return null; } };
  const setMe = id => { try { id ? localStorage.setItem(ME_KEY, id) : localStorage.removeItem(ME_KEY); } catch {} };
  const startId = () => getMe() || data.rootId;
  const GEN_NAMES = ["", "Padres", "Abuelos", "Bisabuelos", "Tatarabuelos", "Trastatarabuelos"];
  const pedOpts = { gens: 5, showOpen: true };

  function personOptions(selected) {
    return data.people.slice().sort((a, b) => a.name.localeCompare(b.name, "es"))
      .map(p => `<option value="${p.id}" ${p.id === selected ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  }

  function viewPedigree(rootArg) {
    const root = byId.get(rootArg) ? rootArg : startId();
    const rootP = byId.get(root);
    const GENS = pedOpts.gens, COL = 230, ROW = 62, CARD_W = 200;
    const slots = []; // {gen, idx, p, hyp}
    (function walk(p, gen, idx, hyp) {
      slots.push({ gen, idx, p: p || null, hyp });
      if (!p || gen >= GENS - 1) return;
      const u = parentUnion.get(p.id);
      const ps = u ? u.partners.map(x => byId.get(x)) : [];
      const f = ps.find(x => x.sex === "M"), m = ps.find(x => x.sex === "F");
      const h = u?.certainty === "hipotesis";
      if (f || pedOpts.showOpen) walk(f, gen + 1, idx * 2, h);
      if (m || pedOpts.showOpen) walk(m, gen + 1, idx * 2 + 1, h);
    })(rootP, 0, 0, false);

    // Altura según las filas que realmente se usan en la última generación con datos.
    const deepest = Math.max(...slots.map(s => s.gen));
    const H = Math.max(1, Math.pow(2, deepest)) * ROW;
    const pos = s => ({ x: s.gen * COL, y: ((s.idx + 0.5) * H) / Math.pow(2, s.gen) - 22 });
    const map = new Map(slots.map(s => [s.gen + ":" + s.idx, s]));
    let lines = "";
    slots.forEach(s => {
      if (s.gen === 0) return;
      const child = map.get((s.gen - 1) + ":" + (s.idx >> 1));
      if (!child) return;
      const a = pos(child), b = pos(s);
      const x1 = a.x + CARD_W, xm = x1 + (COL - CARD_W) / 2, x2 = b.x;
      lines += `<path d="M${x1} ${a.y + 22} H${xm} V${b.y + 22} H${x2}" fill="none" stroke="#cbbfb0" stroke-width="1.5" ${s.hyp ? 'stroke-dasharray="5 4"' : ""}/>`;
    });
    const cards = slots.map(s => {
      const { x, y } = pos(s);
      return card(s.p, { style: `left:${x}px;top:${y}px`, hyp: s.hyp, tag: s.hyp ? "vínculo hipotético" : "", ghostNote: "Rama abierta" })
        .replace('class="card ghost"', `class="card ghost" style="left:${x}px;top:${y}px"`);
    }).join("");

    const stats = [];
    for (let g = 1; g < GENS; g++) {
      const known = slots.filter(s => s.gen === g && s.p).length;
      stats.push(`<span class="stat"><strong>${known}</strong>/${Math.pow(2, g)} ${GEN_NAMES[g].toLowerCase()}</span>`);
    }
    const first = rootP.name.split(" ")[0];
    const me = getMe();
    const W = (deepest + 1) * COL;

    app.innerHTML = `
      <section class="intro"><div><h1>Ascendencia de ${esc(first)}</h1>
      <p>Los antepasados directos de ${esc(rootP.name)}, generación por generación. Elegí otra persona para ver su propia ascendencia.</p></div></section>
      <div class="controls">
        <label>Empezar por
          <select id="ped-root">${personOptions(root)}</select>
        </label>
        <div class="control-group" role="group" aria-label="Generaciones">
          <span>Generaciones</span>
          ${[3, 4, 5, 6].map(n => `<button class="chip ${n === GENS ? "on" : ""}" data-gens="${n}">${n}</button>`).join("")}
        </div>
        <label class="check"><input type="checkbox" id="ped-open" ${pedOpts.showOpen ? "checked" : ""}> Mostrar ramas abiertas</label>
        ${me === root
          ? `<span class="me-tag">Sos vos · <button class="link" data-me="">olvidar</button></span>`
          : `<button class="chip" data-me="${root}">Soy ${esc(first)}</button>`}
      </div>
      <div class="stats">${stats.join("")}</div>
      <div class="pedigree-wrap">
        <div class="ped-head" style="width:${W}px">${Array.from({ length: deepest + 1 }, (_, i) => `<span style="position:absolute;left:${i * COL}px">${i ? GEN_NAMES[i] : esc(first)}</span>`).join("")}</div>
        <div class="pedigree" style="width:${W}px;height:${H}px;margin-top:20px">
          <svg width="${W}" height="${H}">${lines}</svg>
          ${cards}
        </div>
      </div>${legend()}`;

    document.getElementById("ped-root").addEventListener("change", e => { location.hash = `#/ascendencia/${e.target.value}`; });
    document.getElementById("ped-open").addEventListener("change", e => { pedOpts.showOpen = e.target.checked; viewPedigree(root); });
  }

  // ---------- Vista: Personas ----------
  let peopleFilter = "todas";
  function viewPeople() {
    const branches = {
      todas: () => true,
      burni: p => /Burni/.test(p.name),
      demaria: p => /Demaria|Fresia/.test(p.name),
      migueltorena: p => /Migueltorena|Aldasoro/.test(p.name),
      eandi: p => /Eandi|Gautero/.test(p.name),
      historicas: p => p.living !== true
    };
    const labels = { todas: "Todas", burni: "Burni", demaria: "Demaria", migueltorena: "Migueltorena", eandi: "Eandi", historicas: "Con biografía" };
    const list = data.people.filter(branches[peopleFilter]).sort((a, b) => a.name.localeCompare(b.name, "es"));
    app.innerHTML = `
      <section class="intro"><div><h1>Personas</h1><p>${data.people.length} personas en el árbol.</p></div>${searchBox()}</section>
      <div class="filters">${Object.keys(labels).map(k => `<button class="chip ${k === peopleFilter ? "on" : ""}" data-filter="${k}">${labels[k]}</button>`).join("")}</div>
      <div class="people-grid">${list.map(p => card(p)).join("")}</div>`;
    wireSearch();
  }

  // ---------- Vista: Novedades ----------
  function viewChangelog() {
    app.innerHTML = `<section class="prose"><h1>Novedades</h1>
      <p>Cada versión del árbol queda registrada. Cuando aparece un dato nuevo, se publica una versión nueva con el detalle de lo que cambió.</p>
      ${changelog.map(r => `<article class="release"><h3>Versión ${esc(r.version)} — ${esc(r.title)}</h3><div class="date">${fmtDate(r.date)}</div><ul>${r.changes.map(c => `<li>${esc(c)}</li>`).join("")}</ul></article>`).join("")}
    </section>`;
  }

  // ---------- Vista: Aportes ----------
  function viewFeedback(personId) {
    const cfg = window.FEEDBACK_CONFIG || {};
    const enabled = cfg.provider === "google-form" && cfg.formAction;
    const options = data.people.slice().sort((a, b) => a.name.localeCompare(b.name, "es"))
      .map(p => `<option value="${esc(p.name)}" ${p.id === personId ? "selected" : ""}>${esc(p.name)}</option>`).join("");
    app.innerHTML = `<section class="prose"><h1>Aportar datos</h1>
      <p>¿Tenés una fecha, una foto, un recuerdo o una corrección? Escribilo acá. Los mensajes llegan en privado: no se publican en el sitio. Lo que se confirme se incorpora en una próxima versión del árbol.</p>
      ${enabled ? "" : `<p class="notice">El buzón todavía se está configurando. Mientras tanto, podés contarle tu aporte directamente a Matías.</p>`}
      <form class="feedback" id="feedback-form">
        <label>Tu nombre<input name="name" required maxlength="120"></label>
        <label>Cómo contactarte (opcional)<input name="contact" maxlength="160" placeholder="Correo o teléfono, por si hace falta consultarte algo"></label>
        <label>¿Sobre quién es?<select name="person"><option value="">General / varias personas</option>${options}</select></label>
        <label>Tu aporte<textarea name="message" required maxlength="5000" placeholder="Por ejemplo: «Paulina nació en ... en 19..; lo dice la libreta de casamiento que tiene la tía ...»"></textarea></label>
        <button class="btn" type="submit" ${enabled ? "" : "disabled"}>Enviar en privado</button>
      </form>
      <div id="feedback-status"></div>
    </section>`;
    if (!enabled) return;
    document.getElementById("feedback-form").addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const body = new URLSearchParams();
      for (const k of ["name", "contact", "person", "message"]) if (cfg.fields[k]) body.append(cfg.fields[k], f.get(k) || "");
      const status = document.getElementById("feedback-status");
      try {
        await fetch(cfg.formAction, { method: "POST", mode: "no-cors", body });
        e.target.reset();
        status.innerHTML = `<p class="notice">¡Gracias! Tu aporte llegó. Si se confirma, va a aparecer en la próxima versión.</p>`;
      } catch {
        status.innerHTML = `<p class="notice">No se pudo enviar. Probá de nuevo en un rato.</p>`;
      }
    });
  }

  // ---------- Ficha ----------
  function openDrawer(id) {
    const p = byId.get(id);
    if (!p) return;
    const living = p.living === true;
    const facts = [];
    if (!living) {
      if (p.birth?.date || p.birth?.place) facts.push(["Nacimiento", [p.birth.approx ? "c. " + fmtDate(p.birth.date) : fmtDate(p.birth.date), p.birth.place].filter(Boolean).join(", ")]);
      if (p.death?.date || p.death?.place) facts.push(["Fallecimiento", [fmtDate(p.death.date), p.death.place].filter(Boolean).join(", ")]);
    }
    if (p.alt) facts.push(["También", p.alt]);
    if (p.nick) facts.push(["Apodo", p.nick]);
    const rel = (label, arr) => arr.length ? `<h4>${label}</h4><div class="rel-links">${arr.map(x => `<a href="#/persona/${x.id}">${esc(x.name)}</a>`).join("")}</div>` : "";
    const hypNote = parentUnion.get(id)?.note;

    drawerBody.innerHTML = `
      <h2>${esc(p.name)}</h2>
      ${p.certainty && !living ? `<span class="badge ${p.certainty}">${CERTAINTY[p.certainty]}</span>` : ""}
      ${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
      ${living ? `<p class="notice">Persona viva: por privacidad, el sitio solo muestra su nombre y parentesco.</p>`
        : `${p.summary ? `<p><strong>${esc(p.summary)}</strong></p>` : ""}${(p.bio || []).map(b => `<p>${esc(b)}</p>`).join("")}`}
      ${hypNote ? `<p class="notice">${esc(hypNote)}</p>` : ""}
      ${rel("Padres", parentsOf(id))}
      ${rel("Pareja", partnersOf(id))}
      ${rel("Hijos", childrenOf(id))}
      ${rel("Hermanos", siblingsOf(id))}
      ${!living && p.sources?.length ? `<h4>Fuentes</h4><ul>${p.sources.map(s => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
      <h4>Ver en el árbol</h4>
      <div class="rel-links"><a href="#/persona/${p.id}">Centrar el árbol en ${esc(p.name.split(" ")[0])}</a><a href="#/ascendencia/${p.id}">Ver su ascendencia</a></div>
      <h4>¿Sabés algo más?</h4>
      <a class="btn secondary" href="#/aportes/${p.id}">Aportar un dato sobre ${esc(p.name.split(" ")[0])}</a>`;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    scrim.classList.add("open");
  }
  function closeDrawer() {
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    scrim.classList.remove("open");
  }

  // ---------- Rutas ----------
  function route() {
    closeDrawer();
    const [, view = "", arg] = location.hash.split("/");
    const tab = { "": "explorar", persona: "explorar", ascendencia: "ascendencia", personas: "personas", novedades: "novedades", aportes: "aportes" }[view] || "explorar";
    document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("active", a.dataset.tab === tab));
    if (view === "ascendencia") viewPedigree(arg && decodeURIComponent(arg));
    else if (view === "personas") viewPeople();
    else if (view === "novedades") viewChangelog();
    else if (view === "aportes") viewFeedback(arg);
    else viewExplore(arg ? decodeURIComponent(arg) : startId());
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("click", e => {
    const goto = e.target.closest("[data-goto]");
    if (goto) { location.hash = `#/persona/${goto.dataset.goto}`; return; }
    const gens = e.target.closest("[data-gens]");
    if (gens) { pedOpts.gens = +gens.dataset.gens; viewPedigree(location.hash.split("/")[2]); return; }
    const meBtn = e.target.closest("[data-me]");
    if (meBtn) { setMe(meBtn.dataset.me); viewPedigree(location.hash.split("/")[2] || meBtn.dataset.me); return; }
    const chip = e.target.closest("[data-filter]");
    if (chip) { peopleFilter = chip.dataset.filter; viewPeople(); return; }
    const c = e.target.closest("[data-person]");
    if (!c) return;
    const id = c.dataset.person;
    const onExplore = !location.hash || location.hash.startsWith("#/persona") || location.hash === "#/";
    if (onExplore && !c.classList.contains("focus")) location.hash = `#/persona/${id}`;
    else openDrawer(id);
  });
  drawer.querySelector(".drawer-close").addEventListener("click", closeDrawer);
  scrim.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });
  window.addEventListener("hashchange", route);

  load().then(route).catch(err => {
    app.innerHTML = `<p class="notice">No se pudieron cargar los datos del árbol (${esc(err.message)}).</p>`;
  });
})();
