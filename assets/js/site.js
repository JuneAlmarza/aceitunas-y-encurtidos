/* ---------- Scroll suave (Lenis, en assets/js/vendor) ---------- */
let lenis = null;
if (window.Lenis && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: { offset: -20 }, autoRaf: true });
}

/* ---------- Banda de mercados (se puede cerrar; se recuerda) ---------- */
(function marketBar() {
  const KEY = "olibai-bar-closed";
  let closed = false;
  try { closed = localStorage.getItem(KEY) === "1"; } catch (e) {}
  if (closed) document.documentElement.classList.add("bar-closed");
  const close = document.querySelector(".market-bar__close");
  if (close) close.addEventListener("click", () => {
    document.documentElement.classList.add("bar-closed");
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
  });
})();

const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

const grid = document.querySelector("[data-catalog]");
let products = [];
let sort = null;
const filters = {};

function priceValue(product) {
  const match = String(product.precio || "").match(/(\d+(?:[.,]\d+)?)/);
  return match ? Number(match[1].replace(",", ".")) : 0;
}

function sortValue(product, key) {
  if (key === "precio") return priceValue(product);
  if (key === "peso") return product.peso == null ? null : Number(product.peso);
  return Number(product.popularidad) || 0;
}

function visibleProducts() {
  const query = search ? search.value.trim().toLowerCase() : "";
  const current = document.querySelector(".types button.is-current");
  const type = current ? current.dataset.type : "todos";
  let list = products.filter((product, index) => {
    product._index = index;
    const name = (product.nombre || "").toLowerCase();
    const matchesType = !type || type === "todos" || product.tipo === type;
    const matchesQuery = query.length === 0 || name.includes(query);
    const envase = filters.envase;
    const matchesEnvase = !envase || (product.etiquetas || []).some((t) => t.toLowerCase().startsWith(envase));
    const oferta = filters.oferta;
    const packs = Array.isArray(product.ofertas) ? product.ofertas.map(String) : [];
    const matchesOferta = !oferta || (oferta === "todas" ? packs.length > 0 : packs.includes(oferta));
    return matchesType && matchesQuery && matchesEnvase && matchesOferta;
  });
  if (sort) {
    const { key, dir } = sort;
    list = list.slice().sort((a, b) => {
      const av = sortValue(a, key);
      const bv = sortValue(b, key);
      if (av == null && bv == null) return a._index - b._index;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av === bv) return a._index - b._index;
      return av < bv ? -dir : dir;
    });
  }
  return list;
}

function catalogName() {
  const file = (grid && grid.dataset.catalog ? grid.dataset.catalog : "").split("/").pop() || "";
  return file.replace(/\.json$/, "");
}

function renderCard(product) {
  const card = document.createElement("a");
  card.className = "card";
  if (product.id) {
    const params = new URLSearchParams({ catalog: catalogName(), id: product.id });
    card.href = `producto.html?${params.toString()}`;
  }
  card.dataset.name = (product.nombre || "").toLowerCase();
  card.dataset.type = product.tipo || "";

  const image = document.createElement("img");
  image.src = product.imagen || "";
  image.alt = product.nombre || "";

  const title = document.createElement("h2");
  title.textContent = product.nombre || "";

  const price = document.createElement("p");
  price.textContent = product.precio || "";

  card.append(image, title, price);

  if (Array.isArray(product.etiquetas) && product.etiquetas.length) {
    const tags = document.createElement("div");
    tags.className = "tags";
    product.etiquetas.forEach((label) => {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = label;
      tags.append(tag);
    });
    card.append(tags);
  }

  return card;
}

function renderCatalog() {
  if (!grid) return;
  const list = visibleProducts();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = filters.oferta
      ? "Ahora mismo no hay ofertas de packs en esta categoría. ¡Pregúntanos en el puesto!"
      : "No hay productos con esos filtros.";
    grid.replaceChildren(empty);
    return;
  }
  grid.replaceChildren(...list.map(renderCard));
}

function countLabel(name, count) {
  const sup = document.createElement("sup");
  sup.textContent = String(count);
  const button = document.createElement("button");
  button.type = "button";
  button.append(document.createTextNode(name), sup);
  return button;
}

function bindTypeButtons() {
  document.querySelectorAll(".types button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".types button").forEach((item) => {
        item.classList.remove("is-current");
        item.removeAttribute("aria-current");
      });
      button.classList.add("is-current");
      button.setAttribute("aria-current", "true");
      renderCatalog();
    });
  });
}

function renderTypes(tipos) {
  const nav = document.querySelector(".types");
  if (!nav || !Array.isArray(tipos)) return;
  const todos = countLabel("Todos", products.length);
  todos.dataset.type = "todos";
  todos.classList.add("is-current");
  todos.setAttribute("aria-current", "true");
  const buttons = tipos.map((tipo) => {
    const count = products.filter((product) => product.tipo === tipo.id).length;
    const button = countLabel(tipo.nombre, count);
    button.dataset.type = tipo.id;
    return button;
  });
  nav.replaceChildren(todos, ...buttons);
  bindTypeButtons();
  const tipo = new URLSearchParams(window.location.search).get("tipo");
  const selected = tipo && nav.querySelector(`button[data-type="${CSS.escape(tipo)}"]`);
  if (selected) selected.click();
}

document.querySelectorAll(".filter").forEach((filter) => {
  const button = filter.querySelector(":scope > button");
  button.addEventListener("click", () => {
    const open = filter.classList.toggle("is-open");
    button.setAttribute("aria-expanded", open ? "true" : "false");
  });
  filter.querySelectorAll("menu button").forEach((option) => {
    option.addEventListener("click", () => {
      if (!button.dataset.label) button.dataset.label = button.firstChild.textContent.trim();
      const isFilter = filter.dataset.mode === "filter";
      button.firstChild.textContent = isFilter
        ? `${option.dataset.value ? option.textContent.trim() : button.dataset.label} `
        : `${button.dataset.label} ${option.dataset.sort === "desc" ? "↓" : "↑"} `;
      filter.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
      if (filter.dataset.mode === "filter") {
        filters[filter.dataset.filter] = option.dataset.value || "";
        filter.classList.toggle("is-active", Boolean(option.dataset.value));
        renderCatalog();
      } else if (filter.dataset.filter) {
        filter.classList.add("is-active");
        sort = {
          key: filter.dataset.filter,
          dir: option.dataset.sort === "desc" ? -1 : 1,
        };
        renderCatalog();
      }
    });
  });
});

document.querySelectorAll(".formats button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".formats button").forEach((item) => {
      item.classList.remove("is-selected");
    });
    button.classList.add("is-selected");
  });
});

const search = document.querySelector(".search");
if (search) search.addEventListener("input", renderCatalog);

bindTypeButtons();

if (grid) {
  fetch(grid.dataset.catalog)
    .then((response) => response.json())
    .then((data) => {
      products = Array.isArray(data) ? data : data.productos || [];
      if (!Array.isArray(data) && data.tipos) renderTypes(data.tipos);
      renderCatalog();
    });
}

const ficha = document.querySelector("[data-ficha]");
const fichaCatalogs = {
  aceitunas: "assets/data/aceitunas.json",
  encurtidos: "assets/data/encurtidos.json",
  despensa: "assets/data/despensa.json",
};

function productGroup(product) {
  if (product.catalog === "despensa" && product.tipo) return product.tipo;
  return product.catalog;
}

function inGroup(product, group) {
  if (group === "todos") return true;
  if (group === "despensa") return product.catalog === "despensa";
  if (group === "aceitunas" || group === "encurtidos") return product.catalog === group;
  return product.catalog === "despensa" && product.tipo === group;
}

function renderFichaNav(all, tipos, active) {
  const nav = document.querySelector(".ficha-layout .types");
  if (!nav) return;
  const groups = [
    { id: "aceitunas", nombre: "Aceitunas", href: "aceitunas.html" },
    { id: "encurtidos", nombre: "Encurtidos", href: "encurtidos.html" },
    { id: "despensa", nombre: "La Despensa", href: "despensa.html" },
    ...tipos.map((tipo) => ({
      id: tipo.id,
      nombre: tipo.nombre,
      href: `despensa.html?tipo=${encodeURIComponent(tipo.id)}`,
      sub: true,
    })),
  ];
  nav.replaceChildren(...groups.map((group) => {
    const link = document.createElement("a");
    link.href = group.href;
    if (group.sub) link.classList.add("is-sub");
    if (group.id === active) {
      link.classList.add("is-current");
      link.setAttribute("aria-current", "true");
    }
    const sup = document.createElement("sup");
    sup.textContent = String(all.filter((product) => inGroup(product, group.id)).length);
    link.append(document.createTextNode(group.nombre), sup);
    return link;
  }));
}

function renderOthers(all, group) {
  const root = document.querySelector("[data-others]");
  if (!root) return;
  const params = new URLSearchParams(window.location.search);
  const cards = all.filter((product) => inGroup(product, group) && !(product.catalog === params.get("catalog") && product.id === params.get("id"))).slice(0, 4);
  root.replaceChildren(...cards.map((product) => {
    const card = document.createElement("a");
    card.className = "card";
    card.href = `producto.html?catalog=${encodeURIComponent(product.catalog)}&id=${encodeURIComponent(product.id)}`;
    const image = document.createElement("img");
    image.src = product.imagen || "";
    image.alt = product.nombre || "";
    const title = document.createElement("h2");
    title.textContent = product.nombre || "";
    const price = document.createElement("p");
    price.textContent = product.precio || "";
    card.append(image, title, price);
    return card;
  }));
}

/* Ficha de producto: recetas que llevan este producto */
function renderProductRecipes(accordion, key) {
  const details = accordion.querySelector("details[data-recipes]");
  if (!details) return;
  fetch("assets/data/recetas.json").then((r) => r.json()).then((recetas) => {
    const list = recetas.filter((r) => (r.productos || []).includes(key));
    const body = details.querySelector(".details__body") || details;
    const p = body.querySelector("p");
    if (!list.length) {
      p.replaceChildren(document.createTextNode("Todavía no tenemos recetas con este producto. Mira todas en "), Object.assign(document.createElement("a"), { href: "recetas.html", className: "recipe-link", textContent: "Recetas y maridajes" }), document.createTextNode("."));
      return;
    }
    p.textContent = list.length === 1 ? "Lo usamos en esta receta:" : "Lo usamos en estas recetas:";
    const ul = document.createElement("ul");
    ul.className = "recipe-links";
    list.forEach((r) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `receta.html?id=${encodeURIComponent(r.id)}`;
      a.className = "recipe-link";
      a.textContent = r.titulo;
      li.append(a);
      ul.append(li);
    });
    p.after(ul);
  });
}

function productPhotos(product) {
  if (Array.isArray(product.fotos)) {
    const listed = product.fotos.filter(Boolean);
    if (listed.length) return listed;
  }
  const base = product.imagen || "";
  const count = Number(product.fotos) || 1;
  if (!base) return [];
  if (count <= 1) return [base];
  const photos = [base];
  for (let index = 1; index < count; index += 1) {
    photos.push(base.replace(/(\.[^./]+)$/, `-${index}$1`));
  }
  return photos;
}

function renderGallery(product) {
  const root = ficha.querySelector("[data-gallery]");
  const photos = productPhotos(product);
  const name = product.nombre || "";
  if (photos.length <= 1) {
    root.className = "gallery is-single";
    const image = document.createElement("img");
    image.className = "product-photo";
    image.src = photos[0] || "";
    image.alt = name;
    root.replaceChildren(image);
    return;
  }

  root.className = "gallery";
  let active = 0;
  const main = document.createElement("div");
  main.className = "gallery-main";
  const mainImage = document.createElement("img");
  mainImage.alt = name;
  main.append(mainImage);
  const side = document.createElement("div");
  side.className = "gallery-side";

  function paint() {
    mainImage.src = photos[active];
    const rest = photos.map((src, index) => ({ src, index })).filter((item) => item.index !== active);
    const shown = rest.slice(0, 2);
    const extra = photos.length - 1 - shown.length;
    side.replaceChildren(...shown.map((item, slot) => {
      const button = document.createElement("button");
      button.type = "button";
      const image = document.createElement("img");
      image.src = item.src;
      image.alt = "";
      button.append(image);
      if (slot === 1 && extra > 0) {
        const badge = document.createElement("span");
        badge.className = "more";
        badge.textContent = `+${extra}`;
        button.append(badge);
      }
      button.addEventListener("click", () => {
        active = item.index;
        paint();
      });
      return button;
    }));
  }

  paint();
  root.replaceChildren(main, side);
}

function renderSelectors(product) {
  const root = ficha.querySelector(".selectors");
  const selectors = Array.isArray(product.selectores) ? product.selectores : [];
  root.replaceChildren(...selectors.map((selector) => {
    const wrap = document.createElement("div");
    wrap.className = "selector";
    const button = document.createElement("button");
    button.type = "button";
    const mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "▾";
    button.append(document.createTextNode(`${selector.nombre || ""} `), mark);
    const options = Array.isArray(selector.opciones) ? selector.opciones.filter(Boolean) : [];
    wrap.append(button);
    if (!options.length) return wrap;

    button.setAttribute("aria-expanded", "false");
    const menu = document.createElement("menu");
    options.forEach((label) => {
      const item = document.createElement("li");
      const option = document.createElement("button");
      option.type = "button";
      option.textContent = label;
      option.addEventListener("click", () => {
        button.firstChild.textContent = `${label} `;
        wrap.classList.remove("is-open");
        button.setAttribute("aria-expanded", "false");
      });
      item.append(option);
      menu.append(item);
    });
    button.addEventListener("click", () => {
      const open = wrap.classList.toggle("is-open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
    wrap.append(menu);
    return wrap;
  }));
}

if (ficha) {
  const params = new URLSearchParams(window.location.search);
  const catalog = params.get("catalog");
  const id = params.get("id");
  const source = fichaCatalogs[catalog];
  const sectionLink = document.querySelector(`.nav a[href="${catalog}.html"]`);
  if (sectionLink) sectionLink.setAttribute("aria-current", "page");

  if (source && id) {
    Promise.all(Object.entries(fichaCatalogs).map(([name, url]) => fetch(url)
      .then((response) => response.json())
      .then((data) => ({ name, data }))))
      .then((entries) => {
        const all = [];
        let tipos = [];
        entries.forEach(({ name, data }) => {
          const list = Array.isArray(data) ? data : data.productos || [];
          if (!Array.isArray(data) && Array.isArray(data.tipos)) tipos = data.tipos;
          list.forEach((product) => all.push({ ...product, catalog: name }));
        });
        const product = all.find((item) => item.catalog === catalog && item.id === id);
        if (!product) return;

        document.title = `${product.nombre} — OLIBAI`;
        renderGallery(product);
        ficha.querySelector("h1").textContent = product.nombre || "";
        ficha.querySelector(".lede").textContent = product.descripcion || "";
        ficha.querySelector(".price").textContent = product.precio || "";
        renderSelectors(product);

        const accordion = ficha.querySelector(".accordion");
        accordion.replaceChildren(...(product.bloques || []).map((block) => {
          const details = document.createElement("details");
          const summary = document.createElement("summary");
          summary.textContent = block.titulo || "";
          const text = document.createElement("p");
          text.textContent = block.texto || "";
          if (block.titulo === "Recetas") {
            details.dataset.recipes = "1";
            text.replaceChildren(document.createTextNode("Encontrarás ideas para usarlo en "), Object.assign(document.createElement("a"), { href: "recetas.html", className: "recipe-link", textContent: "Recetas y maridajes" }), document.createTextNode("."));
          }
          details.append(summary, text);
          return details;
        }));
        renderProductRecipes(accordion, `${product.catalog}:${product.id}`);

        const group = productGroup(product);
        renderFichaNav(all, tipos, group);
        renderOthers(all, group);
      });
  }
}

/* ---------- Animación de entrada genérica ---------- */
const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 })
  : null;

function observeReveal(elements) {
  elements.forEach((el) => {
    if (revealObserver) revealObserver.observe(el);
    else el.classList.add("is-in");
  });
}
observeReveal(document.querySelectorAll(".reveal, .stepcard"));

/* ---------- Home: intro tipo persiana ---------- */
(function heroIntro() {
  const root = document.documentElement;
  if (!document.querySelector(".hero__blind")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.remove("intro-pending");
    root.classList.add("no-intro");
    return;
  }
  const start = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    root.classList.add("intro-done");
    root.classList.remove("intro-pending");
  }));
  const img = new Image();
  img.src = "assets/img/hero.jpg";
  // Espera a la foto (máx. 1,2 s) para que la persiana descubra la imagen ya cargada
  let done = false;
  const go = () => { if (!done) { done = true; start(); } };
  img.onload = go;
  setTimeout(go, 1200);
})();

/* ---------- Home: línea de tiempo fijada que revela las fases con el scroll ---------- */
(function pinnedTrail() {
  const pin = document.querySelector(".factory-pin");
  if (!pin) return;
  const steps = [...pin.querySelectorAll(".trail__step")];
  const jar = pin.querySelector(".trail__jar");
  const live = pin.querySelector(".trail__live");
  const runner = pin.querySelector(".trail__runner");
  const length = live ? live.getTotalLength() : 0;
  if (live) { live.style.strokeDasharray = `${length}`; live.style.strokeDashoffset = `${length}`; }
  function update() {
    const rect = pin.getBoundingClientRect();
    const travel = pin.offsetHeight - window.innerHeight;
    const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 1;
    const drawn = Math.min(1, p / 0.85);
    if (live) live.style.strokeDashoffset = `${length * (1 - drawn)}`;
    steps.forEach((step, i) => step.classList.toggle("is-on", p >= 0.04 + i * 0.16));
    if (jar) jar.classList.toggle("is-on", p >= 0.88);
    if (runner && window.innerWidth > 800) runner.style.translate = `${drawn * 18}px 0`;
  }
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
})();

/* ---------- La Fábrica: camino serpenteante con aceituna ---------- */
(function processPath() {
  const track = document.querySelector(".process__track");
  if (!track) return;
  const svg = track.querySelector(".process__svg");
  const ghost = svg.querySelector(".ghost");
  const live = svg.querySelector(".live");
  const olive = svg.querySelector(".process__olive");
  const maskPath = svg.querySelector("#process-mask path");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let length = 0;

  function build() {
    const w = track.clientWidth;
    const h = track.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const cards = [...track.querySelectorAll(".stepcard")];
    const mid = w / 2;
    const amp = Math.min(w * 0.16, 170);
    let d = `M ${mid} 0`;
    let prevY = 0;
    cards.forEach((card, index) => {
      const y = card.offsetTop + card.offsetHeight / 2;
      const side = index % 2 === 0 ? 1 : -1; // se aleja de la tarjeta
      const x = mid + side * amp;
      const c = (y - prevY) / 2;
      d += ` C ${mid} ${prevY + c}, ${x} ${y - c}, ${x} ${y}`;
      prevY = y;
      const next = index === cards.length - 1 ? h : (cards[index + 1].offsetTop + cards[index + 1].offsetHeight / 2 + y) / 2;
      d += ` S ${mid} ${next - (next - y) * 0.3}, ${mid} ${next}`;
      prevY = next;
    });
    [ghost, live, maskPath].forEach((p) => p && p.setAttribute("d", d));
    length = live.getTotalLength();
    maskPath.style.strokeDasharray = `${length}`;
    update();
  }

  function update() {
    if (!length) return;
    const rect = track.getBoundingClientRect();
    const vh = window.innerHeight;
    let progress = (vh * 0.6 - rect.top) / rect.height;
    progress = reduce ? 1 : Math.min(1, Math.max(0, progress));
    maskPath.style.strokeDashoffset = `${length * (1 - progress)}`;
    const point = live.getPointAtLength(length * progress);
    olive.setAttribute("transform", `translate(${point.x - 16} ${point.y - 16})`);
  }

  build();
  window.addEventListener("resize", build);
  window.addEventListener("load", build);
  window.addEventListener("scroll", update, { passive: true });
})();

/* ---------- Recetas ---------- */
const RECIPES_URL = "assets/data/recetas.json";
const CATEGORY_LABEL = {
  aceitunas: "Aceitunas", encurtidos: "Encurtidos", conservas: "Conservas",
  deshidratados: "Deshidratados", especias: "Especias",
};

function recipeCard(recipe) {
  const card = document.createElement("a");
  card.className = "card recipe-card";
  card.href = `receta.html?id=${encodeURIComponent(recipe.id)}`;
  const figure = document.createElement("figure");
  const image = document.createElement("img");
  image.src = recipe.imagen;
  image.alt = recipe.titulo;
  image.loading = "lazy";
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = CATEGORY_LABEL[recipe.categoria] || recipe.categoria;
  figure.append(image, tag);
  const title = document.createElement("h3");
  title.textContent = recipe.titulo;
  const text = document.createElement("p");
  text.textContent = (recipe.resumen || []).join(" ");
  card.append(figure, title, text);
  return card;
}

const recipeGrid = document.querySelector("[data-recipes]");
if (recipeGrid) {
  const state = { dieta: "todos", ingredientes: new Set(), query: "" };
  const searchInput = document.querySelector(".recipe-tools .search");
  let recipes = [];

  function paint() {
    const q = state.query.trim().toLowerCase();
    const list = recipes.filter((r) =>
      (state.dieta === "todos" || (r.dieta || []).includes(state.dieta)) &&
      (state.ingredientes.size === 0 || state.ingredientes.has(r.categoria)) &&
      (!q || `${r.titulo} ${(r.ingredientes || []).join(" ")}`.toLowerCase().includes(q)));
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No hay recetas con esos filtros. Prueba a quitar alguno.";
      recipeGrid.replaceChildren(empty);
    } else {
      recipeGrid.replaceChildren(...list.map(recipeCard));
    }
  }

  document.querySelectorAll("[data-dieta]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-dieta]").forEach((b) => { b.classList.remove("is-on"); b.setAttribute("aria-pressed", "false"); });
      button.classList.add("is-on");
      button.setAttribute("aria-pressed", "true");
      state.dieta = button.dataset.dieta;
      paint();
    });
  });
  document.querySelectorAll("[data-ingrediente]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.ingrediente;
      const on = !state.ingredientes.has(key);
      if (on) state.ingredientes.add(key); else state.ingredientes.delete(key);
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
      paint();
    });
  });
  if (searchInput) searchInput.addEventListener("input", () => { state.query = searchInput.value; paint(); });

  const preset = new URLSearchParams(window.location.search).get("ingrediente");
  fetch(RECIPES_URL).then((r) => r.json()).then((data) => {
    recipes = data;
    if (preset) {
      const button = document.querySelector(`[data-ingrediente="${CSS.escape(preset)}"]`);
      if (button) button.click();
    }
    paint();
  });
}

const recipeRoot = document.querySelector("[data-recipe]");
if (recipeRoot) {
  const id = new URLSearchParams(window.location.search).get("id") || "gilda-clasica";
  fetch(RECIPES_URL).then((r) => r.json()).then((data) => {
    const recipe = data.find((r) => r.id === id) || data[0];
    document.title = `${recipe.titulo} — Recetas OLIBAI`;
    const img = recipeRoot.querySelector(".recipe__photo img");
    img.src = recipe.imagenGrande || recipe.imagen;
    img.alt = recipe.titulo;
    recipeRoot.querySelector("h1").textContent = recipe.titulo;
    recipeRoot.querySelector(".recipe__desc").replaceChildren(...(recipe.resumen || []).map((t) => {
      const p = document.createElement("p"); p.textContent = t; return p;
    }));
    recipeRoot.querySelector("[data-prep]").textContent = recipe.preparacion;
    recipeRoot.querySelector("[data-cook]").textContent = recipe.coccion;
    recipeRoot.querySelector("[data-serves]").textContent = recipe.raciones;
    recipeRoot.querySelector(".ingredients").replaceChildren(...recipe.ingredientes.map((text) => {
      const li = document.createElement("li");
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      const span = document.createElement("span");
      span.textContent = text;
      label.append(box, span);
      li.append(label);
      return li;
    }));
    recipeRoot.querySelector(".method").replaceChildren(...recipe.pasos.map((text, index) => {
      const li = document.createElement("li");
      const num = document.createElement("b");
      num.textContent = String(index + 1).padStart(2, "0");
      const p = document.createElement("p");
      p.textContent = text;
      li.append(num, p);
      return li;
    }));
    recipeRoot.querySelector("[data-pairing]").textContent = recipe.maridaje;
    const more = document.querySelector("[data-more-recipes]");
    if (more) more.replaceChildren(...data.filter((r) => r.id !== recipe.id).slice(0, 4).map(recipeCard));
  });

  const printBtn = recipeRoot.querySelector("[data-print]");
  if (printBtn) printBtn.addEventListener("click", () => window.print());
  const shareBtn = recipeRoot.querySelector("[data-share]");
  if (shareBtn) shareBtn.addEventListener("click", async () => {
    const data = { title: document.title, url: window.location.href };
    if (navigator.share) { try { await navigator.share(data); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(data.url); shareBtn.textContent = "Enlace copiado"; } catch (e) {}
  });
}

/* ---------- Formulario de contacto ---------- */
const contactForm = document.querySelector("[data-contact-form]");
if (contactForm) {
  const fields = contactForm.querySelector(".form__fields");
  const notice = contactForm.querySelector(".form__particular");
  function syncMotivo() {
    const particular = contactForm.querySelector('input[name="motivo"]:checked')?.value === "particular";
    if (fields) fields.hidden = particular;
    if (notice) notice.hidden = !particular;
    contactForm.querySelectorAll(".form__fields [required]").forEach((el) => { el.disabled = particular; });
  }
  contactForm.querySelectorAll('input[name="motivo"]').forEach((r) => r.addEventListener("change", syncMotivo));
  syncMotivo();
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const data = new FormData(contactForm);
    const subject = `Contacto web (${data.get("motivo") || "otro"}) — ${data.get("nombre")}`;
    const body = [
      `Nombre: ${data.get("nombre")}`,
      `Teléfono: ${data.get("telefono") || "-"}`,
      `Email: ${data.get("email")}`,
      `Bar o empresa: ${data.get("empresa") || "-"}`,
      "",
      data.get("mensaje"),
    ].join("\n");
    // Sin servidor: abre el correo del usuario con el mensaje preparado.
    window.location.href = `mailto:info@aceitunasyencurtidosolibai.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    contactForm.classList.add("is-sent");
  });
}

/* ---------- Home: ilustraciones de "Nosotros" que siguen al ratón ---------- */
(function aboutParallax() {
  const about = document.querySelector(".about");
  if (!about || window.matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return;
  const icons = [...about.querySelectorAll(".ico[data-depth]")];
  about.addEventListener("mousemove", (event) => {
    const rect = about.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    icons.forEach((icon) => {
      const d = Number(icon.dataset.depth);
      icon.style.transform = `translate(${x * d}px, ${y * d}px) rotate(${x * d * 0.25}deg)`;
    });
  });
  about.addEventListener("mouseleave", () => icons.forEach((icon) => { icon.style.transform = ""; }));
})();

/* ---------- Home: fotos que aparecen de una en una ---------- */
(function photoRow() {
  const row = document.querySelector(".photo-row");
  if (!row) return;
  const figures = [...row.querySelectorAll("figure")];
  if (!("IntersectionObserver" in window)) { figures.forEach((f) => f.classList.add("is-in")); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      figures.forEach((f) => f.classList.add("is-in"));
      io.disconnect();
    }
  }, { threshold: 0.25 });
  io.observe(row);
})();

/* ---------- Desplegables suaves (preguntas frecuentes y ficha) ---------- */
function smoothDetails(details) {
  if (details.dataset.smooth) return;
  details.dataset.smooth = "1";
  const summary = details.querySelector("summary");
  const body = document.createElement("div");
  body.className = "details__body";
  while (summary.nextSibling) body.append(summary.nextSibling);
  details.append(body);
  if (details.open) details.classList.add("is-open");
  let anim = null;
  const easing = "cubic-bezier(.4, 0, .2, 1)";
  summary.addEventListener("click", (event) => {
    event.preventDefault();
    if (anim) anim.cancel();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (details.open && details.classList.contains("is-open")) {
      details.classList.remove("is-open");
      const h = body.offsetHeight;
      anim = body.animate([{ height: `${h}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: reduce ? 0 : 420, easing });
      anim.onfinish = () => { details.open = false; anim = null; };
    } else {
      details.open = true;
      details.classList.add("is-open");
      const h = body.offsetHeight;
      anim = body.animate([{ height: "0px", opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: reduce ? 0 : 480, easing });
      anim.onfinish = () => { anim = null; };
    }
  });
}
document.querySelectorAll(".faq details, .accordion details").forEach(smoothDetails);
new MutationObserver(() => document.querySelectorAll(".accordion details").forEach(smoothDetails))
  .observe(document.body, { childList: true, subtree: true });

/* ---------- Menú: desplegable "Productos" ---------- */
document.querySelectorAll(".nav-drop").forEach((drop) => {
  const btn = drop.querySelector(".nav-drop__btn");
  const canHover = window.matchMedia("(hover: hover) and (min-width: 801px)");
  let timer = null;
  const set = (open) => {
    drop.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  };
  btn.addEventListener("click", () => set(!drop.classList.contains("is-open")));
  drop.addEventListener("mouseenter", () => { if (canHover.matches) { clearTimeout(timer); set(true); } });
  drop.addEventListener("mouseleave", () => { if (canHover.matches) timer = setTimeout(() => set(false), 180); });
  drop.addEventListener("focusout", (e) => { if (!drop.contains(e.relatedTarget)) set(false); });
  document.addEventListener("click", (e) => { if (!drop.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drop.classList.contains("is-open")) { set(false); btn.focus(); } });
});
