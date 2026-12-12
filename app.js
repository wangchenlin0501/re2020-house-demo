"use strict";

(() => {
  const { metrics, versions, insulation, insulationSurfaces, insulationCarbon } = window.re2020;
  const byId = (id) => document.getElementById(id);
  const sheet = document.querySelector(".sheet");
  const viewport = byId("viewport");
  const steps = byId("steps");
  const previous = byId("previous");
  const next = byId("next");
  const sectionSelect = byId("section-view");
  const constructionImpact = byId("construction-impact");
  const resetView = byId("reset-view");
  const labelsToggle = byId("labels-toggle");
  const inspector = byId("insulation-inspector");
  const overview = byId("insulation-overview");
  const detailChoices = byId("insulation-choices");
  const readout = byId("insulation-readout");
  const fullscreen = byId("fullscreen");
  const languageSelect = byId("language");
  const dictionary = window.re2020Dictionary;
  const staticCopy = [...document.querySelectorAll("[data-copy]")].map((node) => [node, node.textContent]);
  const staticLabels = [...document.querySelectorAll("[data-local-label]")].map((node) => [node, node.getAttribute("aria-label")]);
  const compactLayout = window.matchMedia("(max-width: 920px)");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const transmissionSavings = Object.fromEntries(Object.entries(insulationSurfaces).map(([key, surfaces]) => [
    key, surfaces.reduce((total, { area, b, u: [before, after] }) => total + area * b * (before - after), 0),
  ]));
  const totalTransmissionSaving = Object.values(transmissionSavings).reduce((total, saving) => total + saving, 0);
  const totalInsulationCarbon = Object.values(insulationCarbon).reduce((total, carbon) => total + carbon, 0);
  const selectedInsulation = new Set();
  function selectedTotal(weights) {
    return insulation.reduce((total, item) => total + (selectedInsulation.has(item) ? weights[item.key] : 0), 0);
  }
  let language = "en";
  let format;
  let area;
  function translate(text, values) {
    const column = language === "fr" ? 0 : language === "zh" ? 1 : -1;
    const localized = dictionary[text]?.[column] || text;
    return values ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key]) : localized;
  }
  const viewNames = {
    sunlight: "Paris · Sunlight", exterior: "Exterior", cutaway: "Cutaway", thermal: "Thermal zones",
    south: "South façade", roof: "South roof",
    "south-cut": "South section", "east-cut": "East section", "plan-cut": "Section from above", "floor-cut": "Floor layers",
  };
  const sections = new Set(["sunlight", "cutaway", "thermal", "south-cut", "east-cut", "plan-cut", "floor-cut"]);
  const fittedSelects = [sectionSelect, languageSelect];
  const textRuler = document.createElement("canvas").getContext("2d");
  function fitSelects() {
    for (const select of fittedSelects) {
      const style = getComputedStyle(select);
      const label = select.selectedOptions[0]?.textContent ?? "";
      textRuler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = textRuler.measureText(label).width + (parseFloat(style.letterSpacing) || 0) * label.length;
      const edges = ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]
        .reduce((total, key) => total + parseFloat(style[key]), 0);
      select.style.setProperty("--fit-width", `${Math.ceil(text + edges) + 2}px`);
    }
  }
  let version = 0;
  let sectionOverride = null;
  let detail = null;
  let house;

  function showWebGLMessage() {
    byId("webgl-message").hidden = false;
    viewport.querySelector(".orientation").hidden = true;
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
  const shortStepLabels = { Baseline: "Base", Insulation: "Insul.", Heating: "Heat" };
  const stepButtons = versions.map((item, index) => {
    const listItem = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "step-button";
    button.setAttribute("aria-label", `V${index} · ${item.label}`);
    const shortLabel = shortStepLabels[item.label];
    button.innerHTML = `<span class="step-dot"><svg viewBox="0 0 24 24" aria-hidden="true">${stepIcons[index]}</svg></span>
      <span class="step-caption"><span class="step-id">V${index}</span> <span class="step-name${shortLabel ? " full-label" : ""}">${item.label}</span>${shortLabel ? '<span class="short-label"></span>' : ""}</span>`;
    button.addEventListener("click", () => selectVersion(index));
    listItem.append(button);
    steps.append(listItem);
    return button;
  });

  const insulationComparison = byId("insulation-comparison");
  const metricRows = metrics.map(({ name, unit }) => {
    const row = document.createElement("div");
    row.className = "metric";
    row.innerHTML = `
      <dt><strong>${name}</strong><small>${unit}</small><small class="delta" hidden></small></dt>
      <dd><span class="metric-reading"><strong class="display-value"></strong><span aria-hidden="true">/</span><span class="limit"></span></span><span class="state"></span></dd>
      <div class="metric-track" aria-hidden="true"><span class="metric-fill"></span><span class="metric-marker"></span></div>`;
    byId("metrics").append(row);

    const comparison = document.createElement("div");
    comparison.innerHTML = `
      <dt>${name}</dt>
      <dd><strong class="comparison-value"></strong><small class="comparison-delta"></small></dd>`;
    insulationComparison.append(comparison);
    return {
      comparison, comparisonValue: comparison.querySelector(".comparison-value"),
      comparisonDelta: comparison.querySelector(".comparison-delta"),
      row, delta: row.querySelector(".delta"), value: row.querySelector(".display-value"),
      limit: row.querySelector(".limit"), state: row.querySelector(".state"), unitNode: row.querySelector("dt small"),
    };
  });

  const studio = window.createStudio(house, motion, translate, metricRows);
  const ranges = metrics.map((_, index) =>
    Math.max(...versions.flatMap((item) => item.results[index])) * 1.07);
  const displayDelta = (value) => `${value < 0 ? "−" : "+"}${format.format(Math.abs(value))}`;
  const displayedTenths = (value) => Math.round(value * 10);
  const detailButtons = insulation.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      if (!selectedInsulation.delete(item)) selectedInsulation.add(item);
      updateInsulationSelection();
    });
    detailChoices.append(button);
    return button;
  });

  function showInsulation() {
    inspector.hidden = version !== 1;
    viewport.dataset.insulation = detail?.key || "";
    overview.setAttribute("aria-pressed", String(!detail));
    detailButtons.forEach((button, index) => {
      const item = insulation[index];
      button.textContent = `${index + 1} ${translate(item.label)}`;
      button.setAttribute("aria-pressed", String(selectedInsulation.has(item)));
      if (item === detail) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    readout.hidden = !detail;
    if (detail) {
      const change = document.createElement("strong");
      change.textContent = translate(detail.change);
      readout.replaceChildren(change, document.createTextNode(` · ${translate(detail.description)}`));
    }
  }

  function showConstructionImpact(saving) {
    constructionImpact.hidden = !detail;
    if (!detail) return;
    const [{ u: [before, after] }] = insulationSurfaces[detail.key];
    const title = document.createElement("strong");
    title.textContent = translate(detail.label);
    const value = document.createElement("span");
    value.textContent = translate("Reference U {before} → {after} W/(m²·K)", {
      before: area.format(before), after: area.format(after),
    });
    const meaning = document.createElement("small");
    meaning.textContent = translate("Selected heat loss reduction −{saving} W/K · {share}% of V1", {
      saving: format.format(saving), share: format.format(100 * saving / totalTransmissionSaving),
    });
    constructionImpact.replaceChildren(title, value, meaning);
  }

  function resetModelView(event) {
    sectionOverride = null;
    sectionSelect.value = "guided";
    showView(true, Boolean(event));
  }

  function updateInsulationSelection() {
    detail = [...selectedInsulation].at(-1) || null;
    renderVersion(false);
    resetModelView();
  }

  function showView(animate, reset = false) {
    fitSelects();
    const item = versions[version];
    const preset = sectionOverride || "guided";
    const selectedKeys = [...selectedInsulation].map(({ key }) => key);
    studio.view(version, detail, preset, (view) => {
      const active = house?.setView(item, version, view, animate, detail, selectedKeys) || item.view;
      const section = sections.has(active);
      viewport.dataset.view = active;
      labelsToggle.disabled = !section;
      house?.showLabels(section && labelsToggle.getAttribute("aria-pressed") === "true");
      labelView();
      return active;
    }, reset);
  }

  function labelView() {
    const view = translate(viewNames[viewport.dataset.view]);
    const item = versions[version];
    byId("view-name").textContent = view;
    const feature = detail
      ? `${translate(detail.label)}. ${translate(detail.change)}`
      : `${translate(item.feature)}. ${translate(item.detail)}`;
    byId("scene").setAttribute("aria-label", translate("{view} schematic of {version}. {feature}.",
      { view, version: `V${version}`, feature }));
  }

  function renderChapter() {
    const item = versions[version];
    const summary = compactLayout.matches ? item.compact : item;
    byId("step-title").textContent = translate(summary.title);
    byId("step-description").textContent = translate(summary.description);
    byId("feature-detail").textContent = translate(summary.detail);
  }

  function renderVersion(announce) {
    const item = versions[version];
    const priorVersion = versions[version - 1];
    const saving = selectedTotal(transmissionSavings);
    const transmissionShare = saving / totalTransmissionSaving;
    const carbonShare = selectedTotal(insulationCarbon) / totalInsulationCarbon;
    const versionLabel = `V${version}`;
    sheet.dataset.version = versionLabel;
    byId("step-version").textContent = versionLabel;
    renderChapter();
    byId("result-header").textContent = translate(detail ? "Combination demo / limit" : "Result / limit");
    sheet.classList.toggle("show-insulation-breakdown", Boolean(detail));

    const readings = [];
    let passCount = 0;
    item.results.forEach(([result, limit], metricIndex) => {
      const { row, value, limit: limitNode, state, delta, unitNode, comparison, comparisonValue, comparisonDelta } = metricRows[metricIndex];
      const metric = metrics[metricIndex];
      const unit = translate(metric.unit);
      const focused = item.highlight?.includes(metric.series) || false;
      const previousResult = priorVersion?.results[metricIndex][0] ?? result;
      const packageChange = result - previousResult;
      const share = metric.series === "Ic,construction" ? carbonShare : transmissionShare;
      const shownResult = detail ? previousResult + packageChange * share : result;
      const over = shownResult > limit;
      if (!over) passCount += 1;
      readings.push([shownResult, limit, ranges[metricIndex]]);
      row.classList.toggle("is-key", focused && !detail);
      const resultLabel = format.format(shownResult);
      limitNode.textContent = format.format(limit);
      unitNode.textContent = unit;

      row.style.setProperty("--limit", `${limit / ranges[metricIndex] * 100}%`);
      delta.hidden = version === 0;
      if (version > 0) {
        const change = (displayedTenths(shownResult) - displayedTenths(previousResult)) / 10;
        const changeLabel = change === 0 ? format.format(0) : displayDelta(change);
        const direction = change < 0 ? "down" : change > 0 ? "up" : "same";
        const changeDescription = translate("Change from {version}: {delta} {unit}",
          { version: `V${version - 1}`, delta: changeLabel, unit });
        delta.textContent = changeLabel;
        delta.dataset.direction = direction;
        delta.setAttribute("aria-label", changeDescription);
        if (version === 1) {
          comparison.classList.toggle("over", over);
          comparisonValue.textContent = resultLabel;
          comparisonDelta.textContent = changeLabel;
          comparisonDelta.dataset.direction = direction;
          comparisonDelta.setAttribute("aria-label", changeDescription);
        }
      }
    });

    studio.readings(readings, format);
    const [glazed, glazedMinimum] = item.glazing;
    const short = glazed < glazedMinimum;
    byId("article-value").textContent = `${area.format(glazed)} / ${area.format(glazedMinimum)} m²`;
    const articleStatus = translate(short ? "Below minimum" : "Meets minimum");
    byId("article-status").textContent = articleStatus;
    byId("article").classList.toggle("over", short);
    byId("article").classList.toggle("is-key", Boolean(item.highlightArticle));
    const countLabel = translate("{count} of 6 within limits", { count: passCount });
    byId("pass-count").textContent = detail ? translate("{count} / {total} selected", {
      count: selectedInsulation.size, total: insulation.length,
    }) : countLabel;
    byId("pass-count").classList.toggle("complete", !detail && passCount === metrics.length);

    stepButtons.forEach((button, step) => {
      const label = translate(versions[step].label);
      button.querySelector(".step-name").textContent = label;
      const compact = button.querySelector(".short-label");
      if (compact) compact.textContent = translate(shortStepLabels[versions[step].label]);
      button.setAttribute("aria-label", `V${step} · ${label}`);
      if (step === version) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      button.classList.toggle("is-past", step < version);
    });
    steps.style.setProperty("--progress", String(version / (versions.length - 1)));
    previous.disabled = version === 0;
    next.disabled = version === versions.length - 1;
    if (announce) {
      byId("announcement").textContent = `${versionLabel} · ${translate(item.title)}. ${countLabel}. ${translate("Glazed bay area")}: ${articleStatus}.`;
    }
    showInsulation();
    showConstructionImpact(saving);
  }

  function selectVersion(index, initial = false) {
    if (index < 0 || index >= versions.length || (index === version && !initial)) return;
    version = index;
    sectionOverride = null;
    sectionSelect.value = "guided";
    selectedInsulation.clear();
    detail = null;
    renderVersion(!initial);
    showView(!initial);
    if (!initial) writeAddress();
  }

  function labelFullscreen() {
    const label = translate(document.fullscreenElement ? "Exit fullscreen" : "Fullscreen");
    fullscreen.querySelector("span").textContent = label;
    fullscreen.setAttribute("aria-label", label);
    fullscreen.setAttribute("title", label);
  }

  function setLanguage(nextLanguage) {
    language = nextLanguage;
    const locale = language === "zh" ? "zh-Hans" : language;
    document.documentElement.lang = locale;
    document.title = `${translate("RE2020 house")} · V0–V5`;
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    area = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    byId("model-dimensions").textContent = `${area.format(12.30)} m × ${area.format(8.20)} m`;
    staticCopy.forEach(([node, text]) => { node.textContent = translate(text); });
    staticLabels.forEach(([node, text]) => node.setAttribute("aria-label", translate(text)));
    fitSelects();
    house?.localize(translate);
    renderVersion(false);
    labelView();
    studio.localize();
    labelFullscreen();
  }

  previous.addEventListener("click", () => selectVersion(version - 1));
  next.addEventListener("click", () => selectVersion(version + 1));

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      (event.target instanceof Element && event.target.closest("select, input, textarea, [contenteditable]"))) return;
    if (/^[0-5]$/.test(event.key)) {
      selectVersion(Number(event.key));
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextIndex = version + (event.key === "ArrowRight" ? 1 : -1);
      const focusSteps = steps.contains(document.activeElement);
      selectVersion(nextIndex);
      if (focusSteps) stepButtons[version].focus({ preventScroll: true });
    }
  });

  sectionSelect.addEventListener("change", () => {
    sectionOverride = sectionSelect.value === "guided" ? null : sectionSelect.value;
    showView(true);
  });
  resetView.addEventListener("click", resetModelView);
  overview.addEventListener("click", () => {
    selectedInsulation.clear();
    updateInsulationSelection();
  });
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
      byId("announcement").textContent = translate("This browser did not enter fullscreen.");
    }
  });
  document.addEventListener("fullscreenchange", labelFullscreen);
  compactLayout.addEventListener("change", () => {
    renderChapter();
    fitSelects();
  });
  function writeAddress() {
    if (location.protocol === "file:") return;
    const url = new URL(location.href);
    url.searchParams.set("v", "V" + version);
    url.searchParams.set("lang", language);
    history.replaceState(null, "", url);
  }
  languageSelect.addEventListener("change", () => {
    setLanguage(languageSelect.value);
    writeAddress();
  });
  const params = new URLSearchParams(location.search);
  const requested = params.get("v") || "0";
  const locale = params.get("lang");
  languageSelect.value = ["zh", "fr"].includes(locale) ? locale : "en";
  setLanguage(languageSelect.value);
  selectVersion(/^v?[0-5]$/i.test(requested) ? Number(requested.slice(-1)) : 0, true);
  requestAnimationFrame(() => requestAnimationFrame(() => byId("loading").remove()));
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline cache unavailable", error));
  }
})();
