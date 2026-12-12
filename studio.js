"use strict";

window.createStudio = function createStudio(house, motion, translate, metricRows) {
  const { versions, metrics } = window.re2020;
  const get = id => document.getElementById(id);
  const viewport = get("viewport");
  const historyView = get("history");
  const reference = get("reference");
  const split = get("split");
  const baseline = get("baseline");
  const controls = document.querySelector(".studio-tools");
  const buttons = ["compare", "sun", "assembly"];
  const results = document.querySelector(".results");
  let mode = "";
  let version = 0;
  let detail;
  let preset = "guided";
  let selectedChart = -1;
  let prior;
  let active;
  let format;
  let comparing = false;
  const lastValues = [];
  let animation;
  let updateCamera;

  function readings(values, numberFormat) {
    format = numberFormat;
    cancelAnimationFrame(animation);
    const from = lastValues.slice();
    const changed = values.map(([value], index) => value !== from[index]);
    const start = performance.now();
    const duration = motion.matches || !from.length || !changed.includes(true) ? 0 : 510;
    const frame = now => {
      const progress = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      values.forEach(([result, limit, range], index) => {
        const { row, value, state } = metricRows[index];
        const shown = progress === 1 ? result : result + (from[index] - result) * (1 - progress) ** 3;
        lastValues[index] = shown;
        const over = Math.round(shown * 10) > Math.round(limit * 10);
        const label = format.format(shown);
        if (value.textContent !== label) value.textContent = label;
        row.classList.toggle("over", over);
        const status = translate(over ? "Over" : "Pass");
        if (state.textContent !== status) state.textContent = status;
        row.style.setProperty("--fill", String(shown / range));
      });
      if (progress < 1) animation = requestAnimationFrame(frame);
    };
    frame(start);
  }

  function chart(index, focus = false) {
    selectedChart = index;
    historyView.hidden = index < 0;
    results.classList.toggle("chart-open", index >= 0);
    house?.highlight(index);
    if (index < 0) return;
    const series = versions.map(item => item.results[index]);
    const metric = metrics[index];
    const title = metric.name + " · " + translate(metric.unit);
    get("chart-name").textContent = title;
    const max = Math.max(...series.flat());
    const min = Math.min(...series.flat());
    const plotX = step => 28 + step * 55;
    const plotY = value => 117 - 92 * (value - min) / (max - min || 1);
    const points = column => series.map((pair, step) => plotX(step) + "," + plotY(pair[column])).join(" ");
    const plot = get("trend");
    plot.setAttribute("aria-label", title + " V0–V5");
    plot.innerHTML = [25, 71, 117].map(height =>
      '<path stroke="#e1e1e6" d="M12 ' + height + 'h306"/>').join("") +
      '<polyline class="threshold" points="' + points(1) + '"/>' +
      '<polyline class="series" points="' + points(0) + '"/>' +
      series.map(([value, limit], step) => {
        const color = value > limit ? "var(--fail)" : "var(--pass)";
        return '<g transform="translate(' + plotX(step) + ',0)">' +
          '<circle cy="' + plotY(value) + '" r="' + (step === version ? 6 : 4) + '" fill="' + color + '"/>' +
          '<text y="' + (plotY(value) - 10) + '">' + format.format(value) + '</text>' +
          '<text y="143">V' + step + '</text></g>';
      }).join("");
    historyView.querySelector("tbody").innerHTML = series.map(([value, limit], step) =>
      '<tr class="' + (step === version ? "current " : "") + (value > limit ? "fail" : "pass") +
      '"><th>V' + step + '</th><td>' + format.format(value) + '</td><td>' + format.format(limit) + '</td></tr>').join("");
    if (focus) get("close-history").focus({ preventScroll: true });
  }
  function dismiss() {
    const index = selectedChart;
    chart(-1);
    metricRows[index]?.row.querySelector("button").focus({ preventScroll: true });
  }
  get("close-history").addEventListener("click", dismiss);
  metricRows.forEach(({ row }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "open-chart";
    button.setAttribute("aria-controls", "history");
    row.querySelector("dt").append(button);
    button.addEventListener("click", () => chart(index, true));
    row.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") house?.highlight(index);
    });
    row.addEventListener("pointerleave", () => house?.highlight(selectedChart));
    button.addEventListener("focus", () => house?.highlight(index));
    button.addEventListener("blur", () => house?.highlight(selectedChart));
  });

  function study() {
    const hour = Number(get("hour").value);
    const closed = get("blinds").getAttribute("aria-pressed") === "true";
    get("clock").value = String(Math.floor(hour)).padStart(2, "0") + ":" + String(hour % 1 * 60).padStart(2, "0");
    house.setSun({ summer: get("season").value === "summer", hour, closed });
  }
  get("season").addEventListener("change", study);
  get("hour").addEventListener("input", study);
  get("blinds").addEventListener("click", event => {
    const button = event.currentTarget;
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    study();
  });

  function syncReference() {
    if (!prior || !comparing) return;
    const index = Number(baseline.value);
    prior.setView({ ...versions[index], view: active }, index, "guided", false, null, []);
    house.compare(prior);
  }
  baseline.addEventListener("change", syncReference);
  split.addEventListener("input", () => viewport.style.setProperty("--split", split.value + "%"));
  const handle = viewport.querySelector(".drag-line");
  function slide(event) {
    const bounds = get("divider").getBoundingClientRect();
    split.value = String(100 * (event.clientX - bounds.left) / bounds.width);
    viewport.style.setProperty("--split", split.value + "%");
  }
  handle.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    handle.setPointerCapture(event.pointerId);
    split.focus({ preventScroll: true });
    slide(event);
  });
  handle.addEventListener("pointermove", event => {
    if (handle.hasPointerCapture(event.pointerId)) slide(event);
  });

  function updateTools() {
    controls.hidden = !house;
    get("sun").hidden = ![2, 3].includes(version);
    get("assembly").hidden = !detail;
    buttons.forEach(id => get(id).setAttribute("aria-pressed", String(id === mode)));
    viewport.dataset.mode = mode;
    comparing = mode === "compare";
    reference.hidden = get("divider").hidden = !comparing;
    document.querySelector(".comparison-options").hidden = !comparing;
    get("sun-tools").hidden = mode !== "sun";
    get("section-view").disabled = mode === "sun" || mode === "assembly";
    if (comparing) {
      if (!prior) {
        try {
          prior = window.createHouse(reference, document.createElement("div"), document.createElement("span"), motion, true);
        } catch {
          get("announcement").textContent = translate("Comparison unavailable");
          mode = "";
          updateTools();
          return;
        }
      }
      const previous = baseline.value;
      baseline.replaceChildren(...versions.flatMap((item, index) =>
        index === version ? [] : [new Option("V" + index, String(index))]));
      baseline.value = previous && Number(previous) !== version ? previous : String(version ? 0 : 5);
      get("current-side").textContent = "V" + version;
      syncReference();
    } else house?.compare(null);
    house?.layers(mode === "assembly" ? detail.key : null);
    if (mode === "sun") study();
    if (mode === "assembly") get("labels-toggle").disabled = true;
    localize();
  }
  function localize() {
    for (const id of buttons) get(id).title = get(id).textContent.trim();
    metricRows.forEach(({ row }, index) => {
      row.querySelector("button").setAttribute("aria-label", translate("View trend") + " · " + metrics[index].name);
    });
    if (mode === "assembly") get("view-name").textContent = translate(detail.label);
    if (mode === "sun") get("view-name").textContent = translate("Paris · Sunlight");
    if (selectedChart >= 0) chart(selectedChart);
  }

  function toggle(next) {
    const old = mode;
    mode = next === mode ? "" : next;
    if (old === "sun" || mode === "sun" || old === "assembly") {
      active = updateCamera(mode === "sun" ? "sunlight" : preset);
    }
    updateTools();
  }
  buttons.forEach(id => get(id).addEventListener("click", () => toggle(id)));
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (selectedChart >= 0) dismiss();
    else if (mode) toggle(mode);
  });
  return {
    readings, localize,
    view(nextVersion, nextDetail, nextPreset, camera, reset) {
      const changed = version !== nextVersion;
      if (changed || reset || !nextDetail && mode === "assembly") mode = "";
      if (changed || detail !== nextDetail || reset) chart(-1);
      version = nextVersion;
      detail = nextDetail;
      preset = nextPreset;
      updateCamera = camera;
      active = camera(mode === "sun" ? "sunlight" : preset);
      updateTools();
      if (!comparing) baseline.replaceChildren();
    },
  };
};
