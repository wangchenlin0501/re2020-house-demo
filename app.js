"use strict";

(() => {
  const { metrics, versions } = window.re2020;
  const byId = (id) => document.getElementById(id);
  const sheet = document.querySelector(".sheet");
  const viewport = byId("viewport");
  const steps = byId("steps");
  const previous = byId("previous");
  const next = byId("next");
  const viewSelect = byId("view-select");
  const labelsToggle = byId("labels-toggle");
  const fullscreen = byId("fullscreen");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const format = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const area = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const viewNames = {
    exterior: "Exterior", cutaway: "Cutaway", thermal: "Thermal zones",
    south: "South façade", north: "North façade", roof: "South roof",
  };
  let version = 0;
  let explore = false;
  let house;

  function showWebGLMessage() {
    byId("webgl-message").hidden = false;
    viewport.querySelector(".orientation").hidden = true;
    document.querySelector("[data-mode='explore']").disabled = true;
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

  const stepButtons = versions.map((item, index) => {
    const listItem = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "step-button";
    button.setAttribute("aria-label", `V${index} · ${item.label}`);
    button.innerHTML = `<span class="version">V${index}</span><span class="step-label">${item.label}</span>`;
    button.addEventListener("click", () => selectVersion(index));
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

  function showView(animate) {
    const item = versions[version];
    const preset = explore ? viewSelect.value : "guided";
    const active = house?.setView(item, version, preset, animate) || item.view;
    viewport.dataset.view = active;
    byId("view-name").textContent = viewNames[active];
    byId("scene").setAttribute("aria-label", `${viewNames[active]} schematic of V${version}. ${item.feature}. ${item.detail}.`);
  }

  function selectVersion(index, initial = false) {
    if (index < 0 || index >= versions.length || (index === version && !initial)) return;
    version = index;
    const item = versions[version];
    const versionLabel = `V${version}`;
    sheet.dataset.version = versionLabel;
    sheet.style.setProperty("--accent", item.accent);
    byId("step-version").textContent = versionLabel;
    byId("step-title").textContent = item.title;
    byId("step-description").textContent = item.description;
    byId("step-tradeoff").textContent = item.tradeoff || "";
    byId("step-tradeoff").hidden = !item.tradeoff;
    byId("feature-name").textContent = item.feature;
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
    });
    previous.disabled = version === 0;
    next.disabled = version === versions.length - 1;
    if (!initial) {
      byId("announcement").textContent = `${versionLabel}, ${item.title}. ${passCount} of six indicators within limits. Glazed bay area ${short ? "is below" : "meets"} the minimum.`;
    }
    showView(!initial);
  }

  previous.addEventListener("click", () => selectVersion(version - 1));
  next.addEventListener("click", () => selectVersion(version + 1));
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      (event.target instanceof Element && event.target.closest("select, input, textarea, [contenteditable]"))) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextIndex = version + (event.key === "ArrowRight" ? 1 : -1);
      const focusSteps = steps.contains(document.activeElement);
      selectVersion(nextIndex);
      if (focusSteps) stepButtons[version].focus({ preventScroll: true });
    }
  });

  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  for (const button of modeButtons) {
    button.addEventListener("click", () => {
      const requested = button.dataset.mode === "explore";
      if (requested === explore) return;
      explore = requested;
      modeButtons.forEach((mode) => mode.setAttribute("aria-pressed", String(mode === button)));
      viewport.classList.toggle("exploring", explore);
      byId("view-tools").hidden = !explore;
      house?.explore(explore);
      house?.showLabels(explore && labelsToggle.getAttribute("aria-pressed") === "true");
      byId("interaction-hint").innerHTML = explore
        ? "Drag to orbit · scroll or pinch to zoom"
        : "Use <kbd>←</kbd> <kbd>→</kbd> to step through the design";
      showView(true);
    });
  }
  viewSelect.addEventListener("change", () => showView(true));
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
