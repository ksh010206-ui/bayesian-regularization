(() => {
  "use strict";

  const referenceModulus = 70;
  const measuredModulus = 60;
  const midpoint95 = 1.959963984540054;
  const modulusTicks = [30, 40, 50, 60, 70, 80, 90, 100];
  const deflection = modulus => 140 / modulus;
  const density = (x, mean, sd) =>
    Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

  function posterior(priorSD, labSD) {
    const priorPrecision = 1 / priorSD ** 2;
    const labPrecision = 1 / labSD ** 2;
    const variance = 1 / (priorPrecision + labPrecision);
    const mean = variance * (priorPrecision * referenceModulus + labPrecision * measuredModulus);
    const sd = Math.sqrt(variance);
    const low = mean - midpoint95 * sd;
    const high = mean + midpoint95 * sd;
    return { mean, sd, low, high, deflectionLow: deflection(high), deflectionHigh: deflection(low) };
  }

  function setAttributes(element, attributes) {
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
  }

  function chartWidth(element) {
    return Math.max(232, Math.round(element.getBoundingClientRect().width) || 520);
  }

  function onResize(element, draw) {
    new ResizeObserver(draw).observe(element);
    draw();
  }

  function mountBeam(root) {
    root.innerHTML = `
      <div class="demo-controls">
        <div class="demo-control">
          <label for="beam-modulus">Elastic modulus <span id="beam-modulus-label"></span></label>
          <input id="beam-modulus" type="range" min="45" max="90" step="1" value="60">
        </div>
      </div>
      <svg class="demo-chart beam-chart" width="100%" height="130" aria-hidden="true">
        <line class="chart-reference" data-unloaded />
        <line class="chart-axis" data-wall />
        <path class="chart-beam" data-bent />
        <path class="chart-axis" data-load />
        <text class="chart-label" text-anchor="middle" data-force>4 N</text>
        <text class="chart-label" data-clamp>Fixed end</text>
      </svg>
      <div class="demo-results beam-results" aria-live="polite" aria-atomic="true">
        <div><span>Predicted tip deflection</span> <output for="beam-modulus" id="beam-deflection"></output></div>
        <span class="demo-note">Deformation exaggerated</span>
      </div>`;

    const slider = root.querySelector("#beam-modulus");
    const sliderValue = root.querySelector("#beam-modulus-label");
    const tipValue = root.querySelector("#beam-deflection");
    const svg = root.querySelector("svg");
    const unloaded = svg.querySelector("[data-unloaded]");
    const wall = svg.querySelector("[data-wall]");
    const bent = svg.querySelector("[data-bent]");
    const load = svg.querySelector("[data-load]");
    const force = svg.querySelector("[data-force]");
    const clamp = svg.querySelector("[data-clamp]");

    function draw() {
      const width = chartWidth(svg);
      const left = 20;
      const right = width - 26;
      const length = right - left;
      const axisY = 46;
      const sag = deflection(Number(slider.value)) * 20;
      const tipY = axisY + sag;
      const arrowY = tipY - 6;

      setAttributes(svg, { viewBox: `0 0 ${width} 130` });
      setAttributes(unloaded, { x1: left, y1: axisY, x2: right, y2: axisY });
      setAttributes(wall, { x1: left, x2: left, y1: 33, y2: 70 });
      setAttributes(bent, { d: `M ${left} ${axisY} C ${left + length / 3} ${axisY}, ${left + 2 * length / 3} ${axisY + sag / 2}, ${right} ${tipY}` });
      setAttributes(load, { d: `M ${right} 23 V ${arrowY} M ${right - 4} ${arrowY - 5} L ${right} ${arrowY} L ${right + 4} ${arrowY - 5}` });
      setAttributes(force, { x: right, y: 16 });
      setAttributes(clamp, { x: left, y: 89 });
    }

    function update() {
      const modulus = Number(slider.value);
      sliderValue.textContent = `${modulus} GPa`;
      slider.setAttribute("aria-valuetext", `${modulus} gigapascals`);
      tipValue.value = `${deflection(modulus).toFixed(2)} mm`;
      draw();
    }

    slider.addEventListener("input", update);
    onResize(svg, draw);
    update();
  }

  function mountBayes(root) {
    root.innerHTML = `
      <div class="presets" role="group" aria-label="Example settings">
        <button type="button" data-preset="8,8" aria-pressed="true">Equal uncertainty</button>
        <button type="button" data-preset="8,4" aria-pressed="false">More precise lab</button>
        <button type="button" data-preset="4,4" aria-pressed="false">Both more precise</button>
      </div>
      <div class="demo-controls">
        <div class="demo-control">
          <label for="prior-sd">Prior standard deviation σ<sub>prior</sub> <span id="prior-sd-label"></span></label>
          <input id="prior-sd" type="range" min="2" max="16" step="1" value="8">
        </div>
        <div class="demo-control">
          <label for="lab-sd">Lab standard deviation σ<sub>lab</sub> <span id="lab-sd-label"></span></label>
          <input id="lab-sd" type="range" min="2" max="16" step="1" value="8">
        </div>
      </div>
      <ul class="demo-legend" aria-label="Chart curves">
        <li><svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true"><path class="chart-prior" d="M 0 6 H 26" /></svg> Prior</li>
        <li><svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true"><path class="chart-likelihood" d="M 0 6 H 26" /></svg> Likelihood (area scaled to 1)</li>
        <li><svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true"><path class="chart-posterior" d="M 0 6 H 26" /></svg> Posterior</li>
        <li><svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true"><rect class="chart-band" x="2" y="1" width="22" height="10" /></svg> 95% modulus interval</li>
      </ul>
      <svg class="demo-chart bayes-chart" width="100%" height="220" role="img" aria-labelledby="density-title density-summary">
        <title id="density-title">Prior, likelihood and posterior across candidate values of the modulus</title>
        <desc id="density-summary"></desc>
        <rect class="chart-band" data-credible-band />
        <path class="chart-grid" data-grid />
        <path class="chart-axis" data-axes />
        <path class="chart-prior" data-prior />
        <path class="chart-likelihood" data-likelihood />
        <path class="chart-posterior" data-posterior />
        <path class="chart-reference" data-map-line />
        <circle class="chart-peak" r="4" data-map />
        <g data-ticks></g>
        <text class="chart-label" text-anchor="middle" data-x-label>Elastic modulus (GPa)</text>
        <text class="chart-label" data-y-label>Density (1/GPa)</text>
      </svg>
      <dl class="demo-results bayes-results" aria-live="polite" aria-atomic="true">
        <div><dt>MAP modulus</dt><dd><output id="map-modulus" for="prior-sd lab-sd"></output></dd></div>
        <div><dt>Deflection at MAP modulus</dt><dd><output id="map-deflection" for="prior-sd lab-sd"></output></dd></div>
        <div><dt>95% credible interval for deflection</dt><dd><output id="deflection-interval" for="prior-sd lab-sd"></output></dd></div>
      </dl>`;

    const priorSlider = root.querySelector("#prior-sd");
    const labSlider = root.querySelector("#lab-sd");
    const priorLabel = root.querySelector("#prior-sd-label");
    const labLabel = root.querySelector("#lab-sd-label");
    const mapModulus = root.querySelector("#map-modulus");
    const mapDeflection = root.querySelector("#map-deflection");
    const deflectionInterval = root.querySelector("#deflection-interval");
    const presets = root.querySelectorAll("[data-preset]");
    const svg = root.querySelector(".bayes-chart");
    const summary = svg.querySelector("desc");
    const credibleBand = svg.querySelector("[data-credible-band]");
    const grid = svg.querySelector("[data-grid]");
    const axes = svg.querySelector("[data-axes]");
    const priorCurve = svg.querySelector("[data-prior]");
    const likelihoodCurve = svg.querySelector("[data-likelihood]");
    const posteriorCurve = svg.querySelector("[data-posterior]");
    const mapLine = svg.querySelector("[data-map-line]");
    const peak = svg.querySelector("[data-map]");
    const ticks = svg.querySelector("[data-ticks]");
    const xLabel = svg.querySelector("[data-x-label]");
    const yLabel = svg.querySelector("[data-y-label]");
    let estimation;

    function addTick(text, x, y, align) {
      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      setAttributes(label, { class: "chart-label", x, y, "text-anchor": align });
      label.textContent = text;
      ticks.append(label);
    }

    function draw() {
      const priorSD = Number(priorSlider.value);
      const labSD = Number(labSlider.value);
      const width = chartWidth(svg);
      const left = 47;
      const right = width - 15;
      const top = 28;
      const bottom = 175;
      const xMin = modulusTicks[0];
      const xMax = modulusTicks.at(-1);
      const totalHeight = 1.10 * density(estimation.mean, estimation.mean, estimation.sd);
      const x = value => left + (value - xMin) / (xMax - xMin) * (right - left);
      const y = value => bottom - value / totalHeight * (bottom - top);
      const path = (mean, sd) => Array.from({ length: 281 }, (_, index) => {
        const modulus = xMin + (xMax - xMin) * index / 280;
        return `${index ? "L" : "M"}${x(modulus).toFixed(2)} ${y(density(modulus, mean, sd)).toFixed(2)}`;
      }).join(" ");

      setAttributes(svg, { viewBox: `0 0 ${width} 220` });
      setAttributes(credibleBand, { x: x(estimation.low), y: top, width: x(estimation.high) - x(estimation.low), height: bottom - top });
      setAttributes(axes, { d: `M ${left} ${top} V ${bottom} H ${right}` });
      setAttributes(priorCurve, { d: path(referenceModulus, priorSD) });
      setAttributes(likelihoodCurve, { d: path(measuredModulus, labSD) });
      setAttributes(posteriorCurve, { d: path(estimation.mean, estimation.sd) });
      const peakX = x(estimation.mean);
      const peakY = y(density(estimation.mean, estimation.mean, estimation.sd));
      setAttributes(peak, { cx: peakX, cy: peakY });
      setAttributes(mapLine, { d: `M ${peakX} ${peakY} V ${bottom}` });
      setAttributes(xLabel, { x: (left + right) / 2, y: 216 });
      setAttributes(yLabel, { x: left, y: 17 });

      ticks.replaceChildren();
      const shownModulusTicks = width < 400 ? [30, 50, 70, 100] : modulusTicks;
      for (const modulus of shownModulusTicks) addTick(modulus, x(modulus), 194, modulus === xMax ? "end" : "middle");
      const gridLines = Array.from({ length: 3 }, (_, index) => {
        const position = index * totalHeight / 2;
        addTick(position === 0 ? "0" : position.toFixed(3), left - 7, y(position) + 4, "end");
        return `M ${left} ${y(position)} H ${right}`;
      });
      setAttributes(grid, { d: gridLines.join(" ") });
    }

    function update() {
      const priorSD = Number(priorSlider.value);
      const labSD = Number(labSlider.value);
      estimation = posterior(priorSD, labSD);
      priorLabel.textContent = `${priorSD} GPa`;
      labLabel.textContent = `${labSD} GPa`;
      priorSlider.setAttribute("aria-valuetext", `${priorSD} gigapascals`);
      labSlider.setAttribute("aria-valuetext", `${labSD} gigapascals`);
      mapModulus.value = `${estimation.mean.toFixed(2)} GPa`;
      mapDeflection.value = `${deflection(estimation.mean).toFixed(2)} mm`;
      deflectionInterval.value = `${estimation.deflectionLow.toFixed(2)}–${estimation.deflectionHigh.toFixed(2)} mm`;
      summary.textContent = `Prior at 70 gigapascals, likelihood centered at 60 gigapascals, and posterior peak at ${estimation.mean.toFixed(2)} gigapascals. The shaded range shows the 95 percent modulus interval from ${estimation.low.toFixed(2)} to ${estimation.high.toFixed(2)} gigapascals.`;
      for (const button of presets) {
        button.setAttribute("aria-pressed", button.dataset.preset === `${priorSD},${labSD}`);
      }
      draw();
    }

    for (const button of presets) {
      button.addEventListener("click", () => {
        const [prior, lab] = button.dataset.preset.split(",");
        priorSlider.value = prior;
        labSlider.value = lab;
        update();
      });
    }
    priorSlider.addEventListener("input", update);
    labSlider.addEventListener("input", update);
    update();
    onResize(svg, draw);
  }

  const beam = document.querySelector("#beam-demo");
  const bayes = document.querySelector("#bayes-demo");
  if (beam) mountBeam(beam);
  if (bayes) mountBayes(bayes);
})();
