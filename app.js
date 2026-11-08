/* Home Ground — nearest football clubs. */
(() => {
  const CLUBS = window.CLUBS;
  const LEAGUES = [
    ["Premier League", "PL"], ["Championship", "Champ"], ["League One", "L1"], ["League Two", "L2"],
  ];
  const state = { you: null, label: "", unit: "mi", leagues: new Set(LEAGUES.map(l => l[0])) };
  try { state.unit = localStorage.getItem("hg-unit") || "mi"; } catch {}

  const $ = s => document.querySelector(s);
  const status = $("#status");
  const panel = $("#panel");

  /* ---------- map ---------- */
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const map = L.map("map", { zoomControl: false, minZoom: 5, maxZoom: 18, zoomSnap: 0.25 })
    .fitBounds(L.latLngBounds(CLUBS.map(c => [c.lat, c.lon])),
      { paddingTopLeft: innerWidth > 640 ? [390, 20] : [10, 10], paddingBottomRight: [20, 20] });
  L.control.zoom({ position: "topright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · crests via Wikipedia',
  }).addTo(map);
  const setDark = () => document.getElementById("map").classList.toggle("dark-tiles", dark.matches);
  setDark();
  dark.addEventListener?.("change", setDark);

  /* ---------- helpers ---------- */
  const R = 6371.0088;
  const rad = d => d * Math.PI / 180;
  function km(a, b) {
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmt = k => {
    const v = state.unit === "mi" ? k * 0.621371 : k;
    return v < 10 ? v.toFixed(1) : Math.round(v).toString();
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function crestHTML(c) {
    const fb = `<span class="fallback" style="color:${c.colors[1]}">${c.short}</span>`;
    const bg = `background:${c.colors[0]}`;
    if (!c.crest) return `<div class="crest" style="${bg}">${fb}</div>`;
    return `<div class="crest"><img src="${esc(c.crest)}" alt="" loading="lazy" referrerpolicy="no-referrer"
      onerror="this.parentNode.style.cssText='${bg}';this.outerHTML='${fb.replace(/"/g, "&quot;")}'"></div>`;
  }

  /* ---------- club pins ---------- */
  const pinSize = z => Math.round(Math.max(20, Math.min(52, 20 + (z - 6) * 6)));
  function makeIcon(c, z) {
    const s = pinSize(z) + (c._near ? 8 : 0);
    return L.divIcon({
      className: "pin" + (c._near ? " near" : "") + (state.leagues.has(c.league) ? "" : " dim"),
      html: crestHTML(c), iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -s / 2],
    });
  }
  function popupHTML(c) {
    const d = state.you ? `<small>${fmt(km(state.you, c))} ${state.unit} from ${esc(state.label || "you")}</small>` : "";
    return `<div class="pop">${crestHTML(c)}<div><b>${esc(c.name)}</b><small>${esc(c.stadium)} · ${esc(c.league)}</small>${d}
      <a href="${esc(c.wiki)}" target="_blank" rel="noopener">About the club ↗</a></div></div>`;
  }
  for (const c of CLUBS) {
    c.marker = L.marker([c.lat, c.lon], { icon: makeIcon(c, map.getZoom()), title: c.name, riseOnHover: true })
      .bindPopup(() => popupHTML(c))
      .addTo(map);
  }
  const refreshPins = () => {
    const z = map.getZoom();
    for (const c of CLUBS) {
      c.marker.setIcon(makeIcon(c, z));
      c.marker.setZIndexOffset(c._near ? 1000 : 0);
    }
  };
  map.on("zoomend", () => { refreshPins(); drawLabels(); });

  /* ---------- "you" + nearest ---------- */
  let youMarker = null, lines = L.layerGroup().addTo(map), labels = L.layerGroup().addTo(map), top3 = [];

  // "4.8 km · 3.0 mi" badge under each of the nearest stadiums; offset tracks pin size
  const both = k => `${k < 10 ? k.toFixed(1) : Math.round(k)} km · ${(k * 0.621371) < 10 ? (k * 0.621371).toFixed(1) : Math.round(k * 0.621371)} mi`;
  function drawLabels() {
    labels.clearLayers();
    const off = (pinSize(map.getZoom()) + 8) / 2 + 2;
    top3.forEach((t, i) => L.tooltip({ permanent: true, direction: "bottom", offset: [0, off], interactive: false,
        className: "dist-label" + (i === 0 ? " first" : "") })
      .setLatLng([t.c.lat, t.c.lon]).setContent(both(t.d)).addTo(labels));
  }

  function setYou(lat, lon, label, { fly = true } = {}) {
    state.you = { lat, lon };
    state.label = label;
    youMarker ? youMarker.setLatLng([lat, lon]) :
      (youMarker = L.marker([lat, lon], {
        icon: L.divIcon({ className: "", html: '<div class="you"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        zIndexOffset: 2000, keyboard: false,
      }).addTo(map));
    youMarker.bindTooltip(esc(label || "You"), { direction: "top", offset: [0, -10] });
    history.replaceState(null, "", `#${lat.toFixed(5)},${lon.toFixed(5)}` + (label ? `,${encodeURIComponent(label)}` : ""));
    render(fly);
  }

  function nearest() {
    return CLUBS.filter(c => state.leagues.has(c.league))
      .map(c => ({ c, d: km(state.you, c) }))
      .sort((a, b) => a.d - b.d).slice(0, 3);
  }

  function render(fly = false) {
    if (!state.you) return;
    const top = nearest();
    CLUBS.forEach(c => (c._near = false));
    top.forEach(t => (t.c._near = true));
    refreshPins();
    top3 = top;
    drawLabels();

    lines.clearLayers();
    top.forEach((t, i) => {
      L.polyline([[state.you.lat, state.you.lon], [t.c.lat, t.c.lon]], {
        color: i === 0 ? getCss("--gold") : getCss("--muted"), weight: i === 0 ? 3 : 2,
        dashArray: i === 0 ? null : "6 6", opacity: .9, interactive: false,
      }).addTo(lines);
    });

    $("#empty").hidden = true;
    $("#results").hidden = false;
    status.className = "status";
    status.textContent = state.label ? `Showing clubs nearest to ${state.label}.` : "Showing clubs nearest to the pinned spot.";
    $("#list").innerHTML = top.map((t, i) => `
      <li class="club${i === 0 ? " first" : ""}" data-i="${CLUBS.indexOf(t.c)}" tabindex="0">
        ${crestHTML(t.c)}
        <div>
          ${i === 0 ? '<div class="tag">Your home club</div>' : ""}
          <div class="name">${esc(t.c.name)}</div>
          <div class="meta">${esc(t.c.stadium)} · ${esc(t.c.league)}</div>
        </div>
        <div class="dist"><b>${fmt(t.d)}</b><span>${state.unit}</span></div>
      </li>`).join("");

    if (fly) {
      const b = L.latLngBounds([[state.you.lat, state.you.lon], ...top.map(t => [t.c.lat, t.c.lon])]);
      const wide = innerWidth > 640;
      map.flyToBounds(b.pad(0.15), {
        paddingTopLeft: wide ? [400, 40] : [30, 60],
        paddingBottomRight: wide ? [40, 40] : [30, panel.offsetHeight + 20],
        maxZoom: 13, duration: 1.1,
      });
    }
  }
  const getCss = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  $("#list").addEventListener("click", e => {
    const li = e.target.closest(".club"); if (!li) return;
    const c = CLUBS[+li.dataset.i];
    map.flyTo([c.lat, c.lon], Math.max(map.getZoom(), 14), { duration: .9 });
    map.once("moveend", () => c.marker.openPopup());
  });
  $("#list").addEventListener("keydown", e => { if (e.key === "Enter") e.target.click(); });

  /* ---------- inputs ---------- */
  map.on("click", e => setYou(e.latlng.lat, e.latlng.lng, "", { fly: false }));

  $("#locate").addEventListener("click", () => {
    if (!navigator.geolocation) return fail("Location isn't available in this browser.");
    status.className = "status"; status.textContent = "Finding you…";
    navigator.geolocation.getCurrentPosition(
      p => setYou(p.coords.latitude, p.coords.longitude, "your location"),
      err => fail(err.code === 1 ? "Location permission was denied — search a postcode instead." : "Couldn't get your location."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });

  const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
  const OUTCODE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;
  $("#search").addEventListener("submit", async e => {
    e.preventDefault();
    const q = $("#q").value.trim(); if (!q) return;
    status.className = "status"; status.textContent = "Searching…";
    try {
      const api = "https://api.postcodes.io";
      let hit;
      if (POSTCODE.test(q)) {
        const r = await (await fetch(`${api}/postcodes/${encodeURIComponent(q)}`)).json();
        if (r.result) hit = [r.result.latitude, r.result.longitude, r.result.postcode];
      } else if (OUTCODE.test(q)) {
        const r = await (await fetch(`${api}/outcodes/${encodeURIComponent(q)}`)).json();
        if (r.result) hit = [r.result.latitude, r.result.longitude, r.result.outcode];
      }
      if (!hit) {
        const r = await (await fetch(`${api}/places?q=${encodeURIComponent(q)}&limit=10`)).json();
        const places = (r.result || []).filter(p => p.latitude);
        // prefer cities/towns over hamlets and streets
        const rank = t => ["City", "Town", "Suburban Area", "Village", "Hamlet", "Other Settlement"].indexOf(t);
        places.sort((a, b) => (rank(a.local_type) + 1 || 9) - (rank(b.local_type) + 1 || 9));
        const p = places[0];
        if (p) hit = [p.latitude, p.longitude, p.name_1];
      }
      if (!hit) return fail(`Couldn't find “${q}”. Try a full postcode.`);
      $("#q").blur();
      setYou(hit[0], hit[1], hit[2]);
    } catch { fail("Search failed — check your connection."); }
  });

  function fail(msg) { status.className = "status err"; status.textContent = msg; }

  /* league filter */
  const lg = $("#leagues");
  lg.innerHTML = LEAGUES.map(([name, abbr]) => `<button class="on" data-l="${name}" title="${name}">${abbr}</button>`).join("");
  lg.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const l = b.dataset.l;
    if (state.leagues.has(l) && state.leagues.size === 1) return; // keep at least one
    state.leagues.has(l) ? state.leagues.delete(l) : state.leagues.add(l);
    b.classList.toggle("on", state.leagues.has(l));
    state.you ? render() : refreshPins();
  });

  /* units */
  const setUnit = u => {
    state.unit = u;
    try { localStorage.setItem("hg-unit", u); } catch {}
    document.querySelectorAll(".units button").forEach(b => b.classList.toggle("on", b.dataset.unit === u));
    render();
  };
  document.querySelectorAll(".units button").forEach(b => b.addEventListener("click", () => setUnit(b.dataset.unit)));
  setUnit(state.unit);

  /* phone bottom sheet */
  $("#grab").addEventListener("click", () => panel.classList.toggle("collapsed"));

  /* ---------- start: shared link, or already-granted location ---------- */
  const m = location.hash.slice(1).split(",");
  if (m.length >= 2 && !isNaN(+m[0]) && !isNaN(+m[1])) {
    setYou(+m[0], +m[1], m[2] ? decodeURIComponent(m.slice(2).join(",")) : "");
  } else if (navigator.permissions?.query) {
    navigator.permissions.query({ name: "geolocation" })
      .then(p => { if (p.state === "granted") $("#locate").click(); }).catch(() => {});
  }
})();
