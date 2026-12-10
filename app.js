"use strict";

(() => {
  const { metrics, versions, insulation } = window.re2020;
  const byId = (id) => document.getElementById(id);
  const sheet = document.querySelector(".sheet");
  const viewport = byId("viewport");
  const steps = byId("steps");
  const previous = byId("previous");
  const next = byId("next");
  const sectionToggle = byId("section-toggle");
  const resetView = byId("reset-view");
  const labelsToggle = byId("labels-toggle");
  const play = byId("play");
  const inspector = byId("insulation-inspector");
  const overview = byId("insulation-overview");
  const detailChoices = byId("insulation-choices");
  const readout = byId("insulation-readout");
  const fullscreen = byId("fullscreen");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const format = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const area = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const viewNames = {
    exterior: "Exterior", cutaway: "Cutaway", thermal: "Thermal zones",
    south: "South façade", north: "North façade", roof: "South roof",
  };
  let version = 0;
  let sectionOverride = null;
  let detail = null;
  let playing = false;
  let timer;
  let house;

  function showWebGLMessage() {
    byId("webgl-message").hidden = false;
    viewport.querySelector(".orientation").hidden = true;
    byId("grade-key").hidden = true;
    byId("view-tools").hidden = true;
  }

  try {
    house = window.createHouse(byId("scene"), byId("room-labels"), byId("north-arrow"), motion);
    viewport.dataset.render = "webgl";
    byId("scene").addEventListener("webglcontextlost", showWebGLMessage, true);
  } catch (error) {
    viewport.dataset.render = "unavailable";
    showWebGLMessage();
    console.warn("WebGL initialization unavailable", error);
  }

  const stepIcons = [
    '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
    '<path d="m3 8 9-4 9 4-9 4zM3 12l9 4 9-4M3 16l9 4 9-4"/>',
    '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M4 9h16M4 12h16M4 15h16"/>',
    '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 5v14m-5-8 2-2m6 6 2-2"/>',
    '<path d="M6 8h12l3 10H3zM5 13h14M11 8l-1 10m3-10 1 10m-2 0v3M5 4l-2 2m16-2 2 2"/>',
    '<path d="M4 8h10a2 2 0 0 1 0 4H7a2 2 0 0 0 0 4h13M17 13l3 3-3 3M5 5 2 8l3 3"/>',
  ];
  const stepButtons = versions.map((item, index) => {
    const listItem = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "step-button";
    button.setAttribute("aria-label", `V${index} · ${item.label}`);
    button.innerHTML = `<span class="step-dot"><svg viewBox="0 0 24 24" aria-hidden="true">${stepIcons[index]}</svg></span><span>${item.label}</span>`;
    button.addEventListener("click", () => moveTo(index));
    listItem.append(button);
    steps.append(listItem);
    return button;
  });

  const metricRows = metrics.map(({ name, unit }) => {
    const row = document.createElement("div");
    row.className = "metric";
    row.innerHTML = `
      <dt><strong>${name}</strong><small>${unit}</small><small class="delta" hidden></small></dt>
      <dd><strong class="display-value"></strong><span aria-hidden="true">/</span><span class="limit"></span><span class="state"></span></dd>
      <div class="metric-track" aria-hidden="true"><span class="metric-fill"></span><span class="metric-marker"></span></div>`;
    byId("metrics").append(row);
    return {
      row, delta: row.querySelector(".delta"), value: row.querySelector(".display-value"),
      limit: row.querySelector(".limit"), state: row.querySelector(".state"),
    };
  });

  const ranges = metrics.map((_, index) =>
    Math.max(...versions.flatMap((item) => item.results[index])) * 1.07);
  const displayDelta = (value) => `${value < 0 ? "−" : "+"}${format.format(Math.abs(value))}`;
  const displayedTenths = (value) => Math.round(value * 10);
  const detailButtons = insulation.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectDetail(item));
    detailChoices.append(button);
    return button;
  });

  function showInsulation() {
    inspector.hidden = version !== 1;
    viewport.dataset.insulation = detail?.key || "";
    overview.setAttribute("aria-pressed", String(!detail));
    detailButtons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(insulation[index] === detail));
    });
    if (detail) {
      const change = document.createElement("strong");
      change.textContent = detail.change;
      readout.replaceChildren(change, document.createTextNode(` · ${detail.description}`));
    } else {
      readout.textContent = "Select a construction to highlight it. The indicators show the complete V1 package.";
    }
  }

  function selectDetail(item) {
    if (playing) setPlaying(false);
    detail = item;
    sectionOverride = item ? true : null;
    showInsulation();
    showView(true);
  }

  function showView(animate) {
    const item = versions[version];
    const preset = sectionOverride === null ? "guided" : sectionOverride
      ? (version === 5 ? "thermal" : "cutaway") : "exterior";
    const active = house?.setView(item, version, preset, animate, detail) || item.view;
    const section = active === "cutaway" || active === "thermal";
    viewport.dataset.view = active;
    sectionToggle.setAttribute("aria-pressed", String(section));
    labelsToggle.disabled = !section;
    house?.showLabels(section && labelsToggle.getAttribute("aria-pressed") === "true");
    byId("grade-key").hidden = !section || !house;
    byId("view-name").textContent = viewNames[active];
    const feature = detail ? `${detail.label}. ${detail.change}` : `${item.feature}. ${item.detail}`;
    byId("scene").setAttribute("aria-label", `${viewNames[active]} schematic of V${version}. ${feature}.`);
  }

  function selectVersion(index, initial = false) {
    if (index < 0 || index >= versions.length || (index === version && !initial)) return;
    version = index;
    sectionOverride = null;
    detail = null;
    const item = versions[version];
    const versionLabel = `V${version}`;
    sheet.dataset.version = versionLabel;
    byId("step-version").textContent = versionLabel;
    byId("step-title").textContent = item.title;
    byId("step-description").textContent = item.description;
    byId("step-tradeoff").textContent = item.tradeoff || "";
    byId("step-tradeoff").hidden = !item.tradeoff || version === 1;
    byId("feature-detail").textContent = item.detail;

    let passCount = 0;
    item.results.forEach(([result, limit], metricIndex) => {
      const { row, value, limit: limitNode, state, delta } = metricRows[metricIndex];
      const over = result > limit;
      const focused = item.highlight?.includes(metrics[metricIndex].series) || false;
      if (!over) passCount += 1;
      row.classList.toggle("over", over);
      row.classList.toggle("is-key", focused);
      value.textContent = format.format(result);
      limitNode.textContent = format.format(limit);
      state.textContent = over ? "Over" : "Pass";
      row.style.setProperty("--fill", String(result / ranges[metricIndex]));
      row.style.setProperty("--limit", `${limit / ranges[metricIndex] * 100}%`);
      delta.hidden = !focused;
      if (focused && version > 0) {
        const change = (displayedTenths(result) - displayedTenths(versions[version - 1].results[metricIndex][0])) / 10;
        delta.textContent = displayDelta(change);
        delta.setAttribute("aria-label", `Change from V${version - 1}: ${displayDelta(change)} ${metrics[metricIndex].unit}`);
      }
    });

    const [glazed, glazedMinimum] = item.glazing;
    const short = glazed < glazedMinimum;
    byId("article-value").textContent = `${area.format(glazed)} / ${area.format(glazedMinimum)} m²`;
    byId("article-status").textContent = short ? "Below minimum" : "Meets minimum";
    byId("article").classList.toggle("over", short);
    byId("article").classList.toggle("is-key", Boolean(item.highlightArticle));
    byId("pass-count").textContent = `${passCount} of 6 within limits`;
    byId("pass-count").classList.toggle("complete", passCount === metrics.length);

    stepButtons.forEach((button, step) => {
      if (step === version) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.classList.toggle("is-past", step < version);
    });
    steps.parentElement.style.setProperty("--progress", String(version / (versions.length - 1)));
    previous.disabled = version === 0;
    next.disabled = version === versions.length - 1;
    if (!initial) {
      byId("announcement").textContent = `${versionLabel}, ${item.title}. ${passCount} of six indicators within limits. Glazed bay area ${short ? "is below" : "meets"} the minimum.`;
    }
    showInsulation();
    showView(!initial);
  }

  function setPlaying(enabled) {
    clearTimeout(timer);
    playing = enabled;
    play.setAttribute("aria-pressed", String(playing));
    play.querySelector("span").textContent = playing ? "Pause sequence" : "Play sequence";
    play.querySelector("path").setAttribute("d", playing ? "M9 5v14m6-14v14" : "m9 5 10 7-10 7z");
    if (playing) {
      if (version === versions.length - 1) selectVersion(0);
      advancePlayback();
    }
  }

  function advancePlayback() {
    timer = setTimeout(() => {
      selectVersion(version + 1);
      if (version === versions.length - 1) setPlaying(false);
      else advancePlayback();
    }, 8500);
  }

  function moveTo(index) {
    if (playing) setPlaying(false);
    selectVersion(index);
  }

  previous.addEventListener("click", () => moveTo(version - 1));
  next.addEventListener("click", () => moveTo(version + 1));
  play.addEventListener("click", () => setPlaying(!playing));
  viewport.addEventListener("pointerdown", () => { if (playing) setPlaying(false); });
  viewport.addEventListener("wheel", () => { if (playing) setPlaying(false); }, { passive: true });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      (event.target instanceof Element && event.target.closest("select, input, textarea, [contenteditable]"))) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextIndex = version + (event.key === "ArrowRight" ? 1 : -1);
      const focusSteps = steps.contains(document.activeElement);
      moveTo(nextIndex);
      if (focusSteps) stepButtons[version].focus({ preventScroll: true });
    }
    if (event.code === "Space" && !event.target.closest?.("button, a")) {
      event.preventDefault();
      if (!event.repeat) setPlaying(!playing);
    }
  });

  sectionToggle.addEventListener("click", () => {
    if (detail) {
      detail = null;
      showInsulation();
    }
    sectionOverride = sectionToggle.getAttribute("aria-pressed") === "false";
    showView(true);
  });
  resetView.addEventListener("click", () => selectDetail(null));
  overview.addEventListener("click", () => selectDetail(null));
  labelsToggle.addEventListener("click", () => {
    const enabled = labelsToggle.getAttribute("aria-pressed") === "false";
    labelsToggle.setAttribute("aria-pressed", String(enabled));
    house?.showLabels(enabled);
  });

  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await sheet.requestFullscreen();
    } catch {
      byId("announcement").textContent = "This browser did not enter fullscreen.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    fullscreen.textContent = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
  });

  selectVersion(0, true);
})();
