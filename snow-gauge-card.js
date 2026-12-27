const CARD_VERSION = "0.1.8";

console.info(
  "%c SNOW-GAUGE-CARD %c v" + CARD_VERSION + " ",
  "color:white;background:#2b6cb0;font-weight:700;",
  "color:#2b6cb0;background:white;font-weight:700;"
);

const SG_LANGNAMES = { en: "English", de: "Deutsch" };

const SG_T = {
  en: {
    entity: "Snow sensor",
    name: "Name",
    label: "Subtitle",
    max: "Maximum snow scale (sensor unit)",
    decimals: "Decimals",
    color: "Snow color (hex)",
    tubeOpt: "Tube style",
    tubeFrosted: "Frosted",
    tubeClear: "Clear",
    tubeIce: "Ice blue",
    tubeDark: "Smoked",
    stake: "Show snow stake",
    flakes: "Animate snowflakes when > 0",
    secondary: "Secondary entities (e.g. next 6h, 24h, tomorrow)",
    secName: "Display name",
    secUnit: "Unit override",
    unitOpt: "Snow depth display unit",
    unitDefault: "Automatic",
    forecastUnit: "Forecast display unit",
    forecastSourceUnit: "Forecast data unit",
    forecastEntity: "Forecast entity (with forecast attribute)",
    showForecast: "Show forecast chart",
    forecastExpanded: "Keep forecast chart always visible",
    forecastDays: "Forecast days (1–16)",
    forecastTitle: "{days}-Day Snowfall Forecast",
    noForecast: "No forecast attribute found",
    language: "Card language",
    auto: "Same as Home Assistant",
    unavailable: "Unavailable",
    today: "Today",
    tomorrow: "Tomorrow",
    secDisplay: "Display",
    secGauge: "Snow Gauge",
    secChart: "Forecast Chart",
    secSecondary: "Secondary Entities",
    addSecondary: "Add secondary entity",
  },
  de: {
    entity: "Schneesensor",
    name: "Name",
    label: "Untertitel",
    max: "Maximalwert Schneeskala (Sensoreinheit)",
    decimals: "Dezimalstellen",
    color: "Schneefarbe (Hex)",
    tubeOpt: "Röhren-Stil",
    tubeFrosted: "Mattiert",
    tubeClear: "Transparent",
    tubeIce: "Eisblau",
    tubeDark: "Rauchglas",
    stake: "Schneestab anzeigen",
    flakes: "Schneeflocken animieren bei > 0",
    secondary: "Sekundäre Entitäten (z. B. 6 Std., 24 Std., morgen)",
    secName: "Anzeigename",
    secUnit: "Einheit überschreiben",
    unitOpt: "Anzeigeeinheit der Schneehöhe",
    unitDefault: "Automatisch",
    forecastUnit: "Anzeigeeinheit der Vorhersage",
    forecastSourceUnit: "Dateneinheit der Vorhersage",
    forecastEntity: "Vorhersage-Entität (mit forecast-Attribut)",
    showForecast: "Vorhersage-Diagramm anzeigen",
    forecastExpanded: "Vorhersage-Diagramm immer sichtbar",
    forecastDays: "Vorhersagetage (1–16)",
    forecastTitle: "{days}-Tage-Schneevorhersage",
    noForecast: "Kein Vorhersage-Attribut gefunden",
    language: "Kartensprache",
    auto: "Wie Home Assistant",
    unavailable: "Nicht verfügbar",
    today: "Heute",
    tomorrow: "Morgen",
    secDisplay: "Anzeige",
    secGauge: "Schneemesser",
    secChart: "Vorhersage-Diagramm",
    secSecondary: "Sekundäre Entitäten",
    addSecondary: "Sekundäre Entität hinzufügen",
  },
};

const SG_SCALE_TOP = 54;
const SG_SCALE_BOTTOM = 248;
const SG_SCALE_HEIGHT = SG_SCALE_BOTTOM - SG_SCALE_TOP;

function sgLang(config, hass) {
  const l = config?.language;
  if (l && l !== "auto" && SG_T[l]) return l;
  const haLang = hass?.locale?.language || hass?.language || "en";
  const base = haLang.split("-")[0].toLowerCase();
  return SG_T[base] ? base : "en";
}

function sgIsSnowUnit(unit) {
  return unit === "cm" || unit === "in";
}

function sgSnowDisplay(source, requested) {
  if (!sgIsSnowUnit(requested)) return { unit: requested || source, factor: 1 };
  if (!sgIsSnowUnit(source)) return { unit: source, factor: 1 };
  return {
    unit: requested,
    factor: source === requested ? 1 : source === "in" ? 2.54 : 1 / 2.54,
  };
}

function sgNiceStep(max) {
  const raw = max / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

function sgTubeColors(style) {
  switch (style) {
    case "clear":
      return { fill: "rgba(255, 255, 255, 0.08)", stroke: "rgba(180, 210, 235, 0.7)" };
    case "ice":
      return { fill: "rgba(165, 220, 255, 0.16)", stroke: "rgba(120, 195, 245, 0.85)" };
    case "dark":
      return { fill: "rgba(30, 45, 65, 0.28)", stroke: "rgba(140, 175, 210, 0.65)" };
    case "frosted":
    default:
      return { fill: "rgba(220, 238, 255, 0.16)", stroke: "rgba(175, 212, 245, 0.8)" };
  }
}

function sgEsc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

class SnowGaugeCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("snow-gauge-card-editor");
  }

  static getStubConfig(hass) {
    const ids = Object.keys(hass.states).filter((e) => e.startsWith("sensor."));
    const snowDepth = ids.find((e) => /snow_depth|schneehohe/i.test(e));
    const snowToday = ids.find((e) => /snowfall_today|schneefall_heute/i.test(e));
    const snowAny = ids.find(
      (e) =>
        /snow|schnee/i.test(e) &&
        (sgIsSnowUnit(hass.states[e].attributes.unit_of_measurement) ||
          hass.states[e].attributes.device_class === "precipitation")
    );
    const primary = snowDepth || snowToday || snowAny || "";
    const secondary = [];
    for (const candidate of [
      ids.find((e) => /snowfall_today/i.test(e) && e !== primary),
      ids.find((e) => /snowfall_next_6h/i.test(e) && e !== primary),
      ids.find((e) => /snowfall_next_24h/i.test(e) && e !== primary),
      ids.find((e) => /snowfall_tomorrow/i.test(e) && e !== primary),
    ]) {
      if (candidate) secondary.push({ entity: candidate });
    }
    const stub = {
      entity: primary,
      max_level: 20,
      decimals: 1,
      show_forecast: Boolean(snowToday || (primary && hass.states[primary]?.attributes?.forecast)),
    };
    if (snowToday && snowToday !== primary) stub.forecast_entity = snowToday;
    if (secondary.length) stub.secondary_entities = secondary.slice(0, 3);
    return stub;
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Please define an entity (sensor)");
    }
    let max = parseFloat(config.max_level);
    if (!Number.isFinite(max) || max <= 0) max = 20;
    let dec = parseInt(config.decimals, 10);
    if (!(dec >= 0 && dec <= 3)) dec = 1;
    let forecastDays = parseInt(config.forecast_days, 10);
    if (!(forecastDays >= 1 && forecastDays <= 16)) forecastDays = 3;
    const rawColor = typeof config.snow_color === "string" ? config.snow_color.trim() : "";
    const snowColor = /^#[0-9a-f]{3,8}$/i.test(rawColor) ? rawColor : "#dceeff";
    this._config = {
      ...config,
      max_level: max,
      decimals: dec,
      forecast_days: forecastDays,
      snow_color: snowColor,
      tube_style: config.tube_style || "frosted",
      show_stake: config.show_stake !== false,
      animate_flakes: config.animate_flakes !== false,
    };
    if (this._hass) {
      this._build();
      this._built = true;
      this._update();
    } else {
      this._built = false;
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) {
      this._build();
      this._built = true;
    }
    this._update();
  }

  getCardSize() {
    return this._config?.show_forecast && this._config?.forecast_expanded ? 6 : 4;
  }

  _ticks(max) {
    const major = sgNiceStep(max);
    const minor = major / 5;
    const px = (v) => SG_SCALE_BOTTOM - (v / max) * SG_SCALE_HEIGHT;
    let out = "";
    for (let i = 0; i <= Math.floor(max / minor + 1e-6); i++) {
      const v = i * minor;
      const isMajor = i % 5 === 0;
      const y = px(v).toFixed(1);
      const len = isMajor ? 13 : 7;
      out += `<line x1="66" y1="${y}" x2="${66 + len}" y2="${y}" class="sg-tick${isMajor ? " sg-tick-major" : ""}"/>`;
      if (isMajor && i > 0) {
        const label = Number(v.toPrecision(10));
        out += `<text x="${66 + len + 3}" y="${(px(v) + 3).toFixed(1)}" class="sg-tick-label">${label}</text>`;
      }
    }
    return out;
  }

  _build() {
    this.innerHTML = "";
    const c = this._config;
    const g = sgTubeColors(c.tube_style);
    const forecastOpen = c.show_forecast === true && c.forecast_expanded === true;
    this._forecastOpen = forecastOpen;
    this._forecastStatic = forecastOpen;

    const card = document.createElement("ha-card");
    card.style.setProperty("--sg-tube-fill", g.fill);
    card.style.setProperty("--sg-tube-stroke", g.stroke);
    card.style.setProperty("--sg-snow-color", c.snow_color);

    card.innerHTML = `
      <style>
        .sg-wrap { display: flex; align-items: center; gap: 6px; padding: 12px 16px; cursor: pointer; }
        .sg-gauge { flex: none; width: 122px; position: relative; z-index: 1; }
        .sg-gauge svg { display: block; width: 100%; height: auto; overflow: visible; }
        .sg-info { flex: 1; min-width: 0; padding-left: 4px; }
        .sg-name { font-size: 1em; font-weight: 500; color: var(--primary-text-color);
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .sg-value { font-size: 2.1em; font-weight: 700; color: var(--primary-text-color); line-height: 1.2; }
        .sg-unit { font-size: 0.5em; font-weight: 400; color: var(--secondary-text-color); margin-left: 3px; }
        .sg-label { font-size: 0.85em; color: var(--secondary-text-color); }
        .sg-secondary { font-size: 0.85em; color: var(--secondary-text-color); margin-top: 8px; }
        .sg-sec-line { display: flex; justify-content: space-between; gap: 8px; }
        .sg-sec-line + .sg-sec-line { margin-top: 3px; }
        .sg-sec-val { font-weight: 600; color: var(--primary-text-color); white-space: nowrap; }
        .sg-tube { fill: var(--sg-tube-fill); stroke: var(--sg-tube-stroke); stroke-width: 2.2; }
        .sg-tube-rim { fill: var(--sg-tube-fill); stroke: var(--sg-tube-stroke); stroke-width: 1.4; }
        .sg-snow-group { transition: transform 0.9s cubic-bezier(0.4, 0, 0.2, 1); }
        .sg-tick { stroke: var(--secondary-text-color); stroke-width: 1; opacity: 0.55; }
        .sg-tick-major { stroke-width: 1.6; opacity: 0.85; }
        .sg-tick-label { font-size: 9.5px; fill: var(--secondary-text-color); font-family: inherit; }
        .sg-stake { fill: #8b6f4e; stroke: #5f4a32; stroke-width: 1.2; opacity: 0.82; }
        .sg-stake-cap { fill: #c6d8ea; opacity: 0.9; }
        .sg-unavailable .sg-gauge, .sg-unavailable .sg-value { opacity: 0.4; }
        @keyframes sg-drift-a {
          0% { transform: translate(0px, -12px) rotate(0deg); opacity: 0; }
          15% { opacity: 0.95; }
          50% { transform: translate(6px, 95px) rotate(160deg); opacity: 0.9; }
          85% { opacity: 0.75; }
          100% { transform: translate(-4px, 210px) rotate(320deg); opacity: 0; }
        }
        @keyframes sg-drift-b {
          0% { transform: translate(0px, -10px) rotate(0deg); opacity: 0; }
          18% { opacity: 0.9; }
          50% { transform: translate(-6px, 102px) rotate(-140deg); opacity: 0.85; }
          85% { opacity: 0.7; }
          100% { transform: translate(5px, 212px) rotate(-290deg); opacity: 0; }
        }
        @keyframes sg-drift-c {
          0% { transform: translate(0px, -8px); opacity: 0; }
          20% { opacity: 0.85; }
          55% { transform: translate(4px, 110px); opacity: 0.75; }
          100% { transform: translate(-3px, 215px); opacity: 0; }
        }
        @keyframes sg-twinkle {
          0%, 100% { opacity: 0.25; transform: scale(0.8); }
          50% { opacity: 0.95; transform: scale(1.15); }
        }
        .sg-flake { opacity: 0; transform-box: fill-box; transform-origin: center; }
        .sg-crystal-bg { stroke: #4a90d9; stroke-width: 2.3; stroke-linecap: round; fill: none; opacity: 0.55; }
        .sg-crystal { stroke: #ffffff; stroke-width: 1.25; stroke-linecap: round; fill: none; }
        .sg-mote { fill: #ffffff; stroke: #5ba0e6; stroke-width: 0.7; }
        .sg-snowing .sg-flake-1 { animation: sg-drift-a 3.8s ease-in-out 0.0s infinite; }
        .sg-snowing .sg-flake-2 { animation: sg-drift-b 4.6s ease-in-out 0.7s infinite; }
        .sg-snowing .sg-flake-3 { animation: sg-drift-a 3.3s ease-in-out 1.4s infinite; }
        .sg-snowing .sg-flake-4 { animation: sg-drift-b 5.0s ease-in-out 2.1s infinite; }
        .sg-snowing .sg-flake-5 { animation: sg-drift-a 4.1s ease-in-out 2.8s infinite; }
        .sg-snowing .sg-flake-6 { animation: sg-drift-c 2.9s linear 0.3s infinite; }
        .sg-snowing .sg-flake-7 { animation: sg-drift-c 3.5s linear 1.1s infinite; }
        .sg-snowing .sg-flake-8 { animation: sg-drift-c 2.7s linear 1.9s infinite; }
        .sg-snowing .sg-flake-9 { animation: sg-drift-c 3.9s linear 2.5s infinite; }
        .sg-snowing .sg-flake-10 { animation: sg-drift-c 3.1s linear 0.9s infinite; }
        .sg-sparkle { fill: #ffffff; opacity: 0; transform-box: fill-box; transform-origin: center; }
        .sg-snowing .sg-sparkle-1 { animation: sg-twinkle 2.4s ease-in-out infinite; }
        .sg-snowing .sg-sparkle-2 { animation: sg-twinkle 3.1s ease-in-out 1.1s infinite; }
        .sg-hist-toggle { display: flex; align-items: center; justify-content: center; gap: 6px;
          padding: 2px 0 10px; cursor: pointer; color: var(--secondary-text-color);
          font-size: 0.85em; user-select: none; }
        .sg-hist-toggle.sg-static { cursor: default; }
        .sg-hist-toggle svg { transition: transform 0.3s; }
        .sg-hist-toggle.sg-open svg { transform: rotate(180deg); }
        .sg-hist { max-height: 0; overflow: hidden; transition: max-height 0.3s ease; padding: 0 16px; }
        .sg-hist.sg-open { max-height: 220px; padding-bottom: 12px; }
        .sg-line-chart { width: 100%; display: block; overflow: visible; }
        .sg-line-grid { stroke: var(--divider-color, rgba(140, 180, 220, 0.25)); stroke-width: 1; }
        .sg-line-path { fill: none; stroke: #5ba0e6; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
        .sg-line-dot { fill: #ffffff; stroke: #5ba0e6; stroke-width: 2.2; }
        .sg-line-val { font-size: 11px; font-weight: 600; fill: var(--primary-text-color); font-family: inherit; text-anchor: middle; }
        .sg-line-day { font-size: 10.5px; fill: var(--secondary-text-color); font-family: inherit; text-anchor: middle; }
        .sg-no-data { font-size: 0.82em; color: var(--secondary-text-color); text-align: center; padding: 8px 0; }
      </style>
      <div class="sg-wrap" id="sg-wrap">
        <div class="sg-gauge" id="sg-gauge">
          <svg viewBox="0 0 156 270" xmlns="http://www.w3.org/2000/svg" role="img">
            <defs>
              <clipPath id="sg-tube-clip">
                <path d="M56 36 L94 36 L92 250 Q92 257 85 257 L65 257 Q58 257 58 250 Z"/>
              </clipPath>
              <linearGradient id="sg-snow-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98"/>
                <stop offset="25%" stop-color="${sgEsc(c.snow_color)}" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#6aa6e2" stop-opacity="0.92"/>
              </linearGradient>
            </defs>

            ${c.show_stake ? `
            <rect class="sg-stake" x="42" y="28" width="9" height="232" rx="2"/>
            <path class="sg-stake-cap" d="M40 29 Q46.5 23 53 29 Z"/>
            ` : ""}

            <g clip-path="url(#sg-tube-clip)">
              <g id="sg-snow-group" class="sg-snow-group" style="transform: translateY(${SG_SCALE_HEIGHT}px)">
                <path d="M54 ${SG_SCALE_TOP + 3} Q65 ${SG_SCALE_TOP - 3} 75 ${SG_SCALE_TOP + 1} Q85 ${SG_SCALE_TOP + 5} 96 ${SG_SCALE_TOP + 1} L96 ${SG_SCALE_BOTTOM + 20} L54 ${SG_SCALE_BOTTOM + 20} Z" fill="url(#sg-snow-grad)"/>
                <path d="M56 ${SG_SCALE_TOP + 3} Q65 ${SG_SCALE_TOP - 2} 75 ${SG_SCALE_TOP + 1} Q85 ${SG_SCALE_TOP + 4} 94 ${SG_SCALE_TOP + 1}" fill="none" stroke="#4a90d9" stroke-width="1.6" opacity="0.75"/>
                <circle class="sg-sparkle sg-sparkle-1" cx="67" cy="${SG_SCALE_TOP + 8}" r="1.4"/>
                <circle class="sg-sparkle sg-sparkle-2" cx="84" cy="${SG_SCALE_TOP + 11}" r="1.2"/>
              </g>
              <g id="sg-flakes">
                ${[
                  { cls: "sg-flake-1", x: 64, y: 42, s: 1 },
                  { cls: "sg-flake-2", x: 83, y: 40, s: 0.85 },
                  { cls: "sg-flake-3", x: 74, y: 44, s: 1 },
                  { cls: "sg-flake-4", x: 68, y: 38, s: 0.75 },
                  { cls: "sg-flake-5", x: 87, y: 43, s: 0.9 },
                ].map((f) => `
                  <g transform="translate(${f.x}, ${f.y}) scale(${f.s})">
                    <g class="sg-flake ${f.cls}">
                      <path class="sg-crystal-bg" d="M-4 0 H4 M-2 -3.46 L2 3.46 M-2 3.46 L2 -3.46"/>
                      <path class="sg-crystal" d="M-4 0 H4 M-2 -3.46 L2 3.46 M-2 3.46 L2 -3.46"/>
                    </g>
                  </g>
                `).join("")}
                <circle class="sg-flake sg-mote sg-flake-6" cx="62" cy="40" r="1.6"/>
                <circle class="sg-flake sg-mote sg-flake-7" cx="79" cy="42" r="1.9"/>
                <circle class="sg-flake sg-mote sg-flake-8" cx="71" cy="39" r="1.4"/>
                <circle class="sg-flake sg-mote sg-flake-9" cx="88" cy="41" r="1.7"/>
                <circle class="sg-flake sg-mote sg-flake-10" cx="66" cy="44" r="1.5"/>
              </g>
            </g>

            <g id="sg-overflow" style="display:none;">
              <path d="M52 36 Q63 22 75 25 Q88 20 98 36 Z" fill="#ffffff" stroke="rgba(160,195,230,0.7)" stroke-width="1.2"/>
              <path d="M54 257 Q44 253 40 260 Q58 265 75 263 Q94 265 112 259 Q106 252 94 256 Z" fill="url(#sg-snow-grad)" opacity="0.92"/>
            </g>

            <path class="sg-tube" d="M56 36 L58 250 Q58 257 65 257 L85 257 Q92 257 92 250 L94 36"/>
            <ellipse class="sg-tube-rim" cx="75" cy="36" rx="19" ry="5"/>
            <g id="sg-ticks"></g>
          </svg>
        </div>
        <div class="sg-info">
          <div class="sg-name" id="sg-name"></div>
          <div class="sg-value"><span id="sg-value">—</span><span class="sg-unit" id="sg-unit"></span></div>
          <div class="sg-label" id="sg-label"></div>
          <div class="sg-secondary" id="sg-secondary" hidden></div>
        </div>
      </div>
      ${c.show_forecast ? `
      <div class="sg-hist-toggle${forecastOpen ? " sg-open sg-static" : ""}" id="sg-hist-toggle">
        ${forecastOpen ? "" : `<svg width="15" height="15" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
        <span id="sg-hist-label"></span>
      </div>
      <div class="sg-hist${forecastOpen ? " sg-open" : ""}" id="sg-hist"><div id="sg-hist-body"></div></div>
      ` : ""}
    `;

    this.appendChild(card);
    this._tickMax = undefined;
    this._el = {};
    for (const id of [
      "sg-wrap", "sg-gauge", "sg-snow-group", "sg-overflow", "sg-ticks",
      "sg-name", "sg-value", "sg-unit", "sg-label", "sg-secondary",
      "sg-hist-toggle", "sg-hist", "sg-hist-label", "sg-hist-body",
    ]) {
      this._el[id] = card.querySelector("#" + id);
    }

    this._el["sg-wrap"].addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        detail: { entityId: this._config.entity },
        bubbles: true,
        composed: true,
      }));
    });

    if (c.show_forecast && !this._forecastStatic && this._el["sg-hist-toggle"]) {
      this._el["sg-hist-toggle"].addEventListener("click", (ev) => {
        ev.stopPropagation();
        this._forecastOpen = !this._forecastOpen;
        this._el["sg-hist-toggle"].classList.toggle("sg-open", this._forecastOpen);
        this._el["sg-hist"].classList.toggle("sg-open", this._forecastOpen);
      });
    }
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const c = this._config;
    const t = SG_T[sgLang(c, this._hass)];
    const stateObj = this._hass.states[c.entity];
    const card = this.querySelector("ha-card");

    const title = c.name || stateObj?.attributes?.friendly_name || c.entity;
    this._el["sg-name"].textContent = title;
    this._el["sg-label"].textContent = c.label || "";

    const depthSource = stateObj?.attributes?.unit_of_measurement || "cm";
    const depth = sgSnowDisplay(depthSource, c.unit);
    const tickMax = c.max_level * depth.factor;
    if (this._tickMax !== tickMax) {
      this._el["sg-ticks"].innerHTML = this._ticks(tickMax);
      this._tickMax = tickMax;
    }

    const rawVal = stateObj ? parseFloat(stateObj.state) : NaN;
    const isUnavailable = !stateObj || stateObj.state === "unavailable" || stateObj.state === "unknown" || !Number.isFinite(rawVal);

    card.classList.toggle("sg-unavailable", isUnavailable);

    if (isUnavailable) {
      this._el["sg-value"].textContent = t.unavailable;
      this._el["sg-unit"].textContent = "";
      this._el["sg-snow-group"].style.transform = `translateY(${SG_SCALE_HEIGHT}px)`;
      this._el["sg-overflow"].style.display = "none";
      this._el["sg-gauge"].classList.remove("sg-snowing");
    } else {
      const val = Math.max(0, rawVal);
      this._el["sg-value"].textContent = (val * depth.factor).toFixed(c.decimals);
      this._el["sg-unit"].textContent = depth.unit;

      const ratio = Math.min(1, val / c.max_level);
      const dy = (1 - ratio) * SG_SCALE_HEIGHT;
      this._el["sg-snow-group"].style.transform = `translateY(${dy.toFixed(1)}px)`;
      this._el["sg-overflow"].style.display = val > c.max_level ? "" : "none";
      this._el["sg-gauge"].classList.toggle("sg-snowing", c.animate_flakes && val > 0);
    }

    // Secondary entities
    const secList = Array.isArray(c.secondary_entities) ? c.secondary_entities : [];
    const secEl = this._el["sg-secondary"];
    if (secList.length === 0) {
      secEl.hidden = true;
      secEl.innerHTML = "";
    } else {
      const rows = [];
      for (const item of secList) {
        const eid = typeof item === "string" ? item : item?.entity;
        if (!eid) continue;
        const st = this._hass.states[eid];
        const sName = (typeof item === "object" && item.name) || st?.attributes?.friendly_name || eid;
        const source = st?.attributes?.unit_of_measurement || "";
        const requested = (typeof item === "object" && item.unit) ||
          (sgIsSnowUnit(source) && sgIsSnowUnit(c.unit) ? c.unit : "");
        const { unit, factor } = sgSnowDisplay(source, requested);
        const num = st ? parseFloat(st.state) : NaN;
        const sVal = !st || st.state === "unavailable" || st.state === "unknown"
          ? t.unavailable
          : Number.isNaN(num)
            ? st.state
            : `${(num * factor).toFixed(c.decimals)}${unit ? " " + unit : ""}`;
        rows.push(`<div class="sg-sec-line"><span>${sgEsc(sName)}</span><span class="sg-sec-val">${sgEsc(sVal)}</span></div>`);
      }
      secEl.innerHTML = rows.join("");
      secEl.hidden = rows.length === 0;
    }

    // Multi-day forecast line chart
    if (c.show_forecast && this._el["sg-hist-label"] && this._el["sg-hist-body"]) {
      const fEntity = c.forecast_entity || c.entity;
      const fState = this._hass.states[fEntity];
      const forecast = fState?.attributes?.forecast;
      if (forecast && typeof forecast === "object" && Object.keys(forecast).length > 0) {
        const source = c.forecast_source_unit || fState.attributes.forecast_unit ||
          fState.attributes.unit_of_measurement || "cm";
        const requested = c.forecast_unit || (sgIsSnowUnit(c.unit) ? c.unit : "");
        const { unit, factor } = sgSnowDisplay(source, requested);
        const entries = Object.entries(forecast).slice(0, c.forecast_days).map(([date, value]) => {
          const num = Number(value);
          return [date, Number.isFinite(num) ? Math.max(0, num) : 0];
        });
        const maxDay = Math.max(1, ...entries.map(([, num]) => num));
        const lang = sgLang(c, this._hass);
        const W = 300;
        const padX = entries.length <= 4 ? 42 : entries.length <= 7 ? 28 : 18;
        const topY = 24;
        const baseY = 78;
        const plotH = baseY - topY;
        const stepX = entries.length > 1 ? (W - 2 * padX) / (entries.length - 1) : 0;
        const compact = entries.length > 5;
        const dense = entries.length > 9;
        const title = t.forecastTitle.replace("{days}", String(entries.length));
        this._el["sg-hist-label"].textContent = compact && unit ? `${title} (${unit})` : title;

        const pts = entries.map(([dateStr, num], idx) => {
          const x = entries.length === 1 ? W / 2 : padX + idx * stepX;
          const y = baseY - (num / maxDay) * plotH;
          let dayLabel = dateStr;
          if (idx === 0 && !compact) dayLabel = t.today;
          else if (idx === 1 && !compact) dayLabel = t.tomorrow;
          else {
            const d = new Date(dateStr + "T12:00:00");
            if (!Number.isNaN(d.getTime())) {
              dayLabel = dense
                ? String(d.getDate())
                : d.toLocaleDateString(lang, { weekday: "short" });
            }
          }
          const showDay = !dense || idx === 0 || idx === entries.length - 1 || idx % 2 === 0;
          const showVal = !dense || num > 0 || idx === 0 || idx === entries.length - 1;
          const display = (num * factor).toFixed(c.decimals);
          const valText = !compact && unit ? `${display} ${unit}` : display;
          return { x, y, dayLabel, showDay, showVal, valText };
        });

        const linePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const areaD = pts.length > 1
          ? `M ${pts[0].x.toFixed(1)} ${baseY} L ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ")} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} Z`
          : "";
        const valFontSize = compact ? "9px" : "11px";
        const dayFontSize = compact ? "9.5px" : "10.5px";
        const dotR = dense ? "3" : "4";

        this._el["sg-hist-body"].innerHTML = `
          <svg class="sg-line-chart" viewBox="0 0 ${W} 102" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="sg-fc-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#5ba0e6" stop-opacity="0.35"/>
                <stop offset="100%" stop-color="#5ba0e6" stop-opacity="0.03"/>
              </linearGradient>
            </defs>
            <line class="sg-line-grid" x1="14" y1="${topY}" x2="${W - 14}" y2="${topY}" stroke-dasharray="3 3" opacity="0.5"/>
            <line class="sg-line-grid" x1="14" y1="${baseY}" x2="${W - 14}" y2="${baseY}"/>
            ${areaD ? `<path d="${areaD}" fill="url(#sg-fc-area)"/>` : ""}
            ${pts.length > 1 ? `<polyline class="sg-line-path" points="${linePts}"/>` : ""}
            ${pts.map((p) => `
              <circle class="sg-line-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dotR}"/>
              ${p.showVal ? `<text class="sg-line-val" style="font-size:${valFontSize}" x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}">${sgEsc(p.valText)}</text>` : ""}
              ${p.showDay ? `<text class="sg-line-day" style="font-size:${dayFontSize}" x="${p.x.toFixed(1)}" y="${baseY + 16}">${sgEsc(p.dayLabel)}</text>` : ""}
            `).join("")}
          </svg>
        `;
      } else {
        this._el["sg-hist-label"].textContent = t.forecastTitle.replace("{days}", String(c.forecast_days));
        this._el["sg-hist-body"].innerHTML = `<div class="sg-no-data">${sgEsc(t.noForecast)}</div>`;
      }
    }
  }
}

class SnowGaugeCardEditor extends HTMLElement {
  setConfig(config) {
    const prevLen = Array.isArray(this._config?.secondary_entities) ? this._config.secondary_entities.length : 0;
    const nextLen = Array.isArray(config?.secondary_entities) ? config.secondary_entities.length : 0;
    const prevLang = this._config?.language;
    this._config = { ...config };
    if (!this._rendered || prevLen !== nextLen || prevLang !== config?.language) {
      this._render();
    } else {
      const tubeEl = this.querySelector("#e-tube");
      if (tubeEl) tubeEl.value = config?.tube_style || "frosted";
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first && this._config) {
      this._render();
    } else {
      this.querySelectorAll("ha-entity-picker").forEach((picker) => {
        picker.hass = hass;
      });
    }
  }

  _emit(newConfig) {
    this._config = newConfig;
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: newConfig },
      bubbles: true,
      composed: true,
    }));
  }

  _render() {
    if (!this._config) return;
    this._rendered = true;
    const c = this._config;
    const t = SG_T[sgLang(c, this._hass)];
    const secondary = Array.isArray(c.secondary_entities) ? c.secondary_entities : [];

    this.innerHTML = `
      <style>
        .sge-form { display: flex; flex-direction: column; gap: 12px; padding: 8px 0; }
        .sge-sec { font-size: 0.85em; font-weight: 700; text-transform: uppercase; color: var(--secondary-text-color); margin-top: 6px; }
        .sge-row { display: flex; flex-direction: column; gap: 4px; }
        .sge-row label { font-size: 0.85em; color: var(--primary-text-color); }
        .sge-row input, .sge-row select, .sge-sec-name {
          padding: 8px 10px; border-radius: 4px; border: 1px solid var(--divider-color, #ccc);
          background: var(--card-background-color, #fff); color: var(--primary-text-color); font: inherit;
          box-sizing: border-box; width: 100%;
        }
        .sge-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .sge-check { display: flex; align-items: center; gap: 8px; font-size: 0.9em; cursor: pointer; }
        .sge-sec-item { display: grid; grid-template-columns: 1.4fr 1fr auto; gap: 8px; align-items: center; }
        .sge-color-wrap { display: flex; align-items: center; gap: 8px; }
        .sge-color-wrap input[type="color"] { width: 42px; height: 36px; padding: 2px; border-radius: 4px; cursor: pointer; flex: none; }
        .sge-slider-wrap { display: flex; align-items: center; gap: 10px; }
        .sge-slider-wrap input[type="range"] { flex: 1; padding: 0; border: none; background: transparent; cursor: pointer; }
        .sge-slider-val { min-width: 36px; text-align: right; font-weight: 600; font-size: 0.9em; color: var(--primary-text-color); }
        .sge-btn { padding: 8px 12px; border-radius: 4px; border: 1px solid var(--divider-color, #ccc);
          background: var(--secondary-background-color, #eee); color: var(--primary-text-color); cursor: pointer; font: inherit; }
        ha-entity-picker { display: block; width: 100%; }
      </style>
      <div class="sge-form">
        <div class="sge-sec">${sgEsc(t.secDisplay)}</div>
        <ha-entity-picker id="e-entity" allow-custom-entity></ha-entity-picker>
        <div class="sge-grid">
          <div class="sge-row">
            <label>${sgEsc(t.name)}</label>
            <input id="e-name" value="${sgEsc(c.name || "")}">
          </div>
          <div class="sge-row">
            <label>${sgEsc(t.label)}</label>
            <input id="e-label" value="${sgEsc(c.label || "")}">
          </div>
        </div>
        <div class="sge-grid">
          <div class="sge-row">
            <label>${sgEsc(t.unitOpt)}</label>
            <input id="e-unit" value="${sgEsc(c.unit || "")}" placeholder="cm / in">
          </div>
          <div class="sge-row">
            <label>${sgEsc(t.language)}</label>
            <select id="e-lang">
              <option value="auto"${!c.language || c.language === "auto" ? " selected" : ""}>${sgEsc(t.auto)}</option>
              ${Object.entries(SG_LANGNAMES).map(([k, v]) => `<option value="${k}"${c.language === k ? " selected" : ""}>${sgEsc(v)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="sge-sec">${sgEsc(t.secGauge)}</div>
        <div class="sge-grid">
          <div class="sge-row">
            <label>${sgEsc(t.max)}</label>
            <input id="e-max" type="number" min="1" step="1" value="${sgEsc(c.max_level ?? 20)}">
          </div>
          <div class="sge-row">
            <label>${sgEsc(t.decimals)}</label>
            <input id="e-dec" type="number" min="0" max="3" step="1" value="${sgEsc(c.decimals ?? 1)}">
          </div>
        </div>
        <div class="sge-grid">
          <div class="sge-row">
            <label>${sgEsc(t.color)}</label>
            <div class="sge-color-wrap">
              <input id="e-color-picker" type="color" value="${sgEsc(/^#[0-9a-f]{6}$/i.test(c.snow_color || "") ? c.snow_color : "#dceeff")}">
              <input id="e-color" value="${sgEsc(c.snow_color || "#dceeff")}">
            </div>
          </div>
          <div class="sge-row">
            <label>${sgEsc(t.tubeOpt)}</label>
            <select id="e-tube">
              <option value="frosted"${(c.tube_style || "frosted") === "frosted" ? " selected" : ""}>${sgEsc(t.tubeFrosted)}</option>
              <option value="clear"${c.tube_style === "clear" ? " selected" : ""}>${sgEsc(t.tubeClear)}</option>
              <option value="ice"${c.tube_style === "ice" ? " selected" : ""}>${sgEsc(t.tubeIce)}</option>
              <option value="dark"${c.tube_style === "dark" ? " selected" : ""}>${sgEsc(t.tubeDark)}</option>
            </select>
          </div>
        </div>
        <label class="sge-check"><input id="e-stake" type="checkbox"${c.show_stake !== false ? " checked" : ""}> ${sgEsc(t.stake)}</label>
        <label class="sge-check"><input id="e-flakes" type="checkbox"${c.animate_flakes !== false ? " checked" : ""}> ${sgEsc(t.flakes)}</label>

        <div class="sge-sec">${sgEsc(t.secChart)}</div>
        <label class="sge-check"><input id="e-show-fc" type="checkbox"${c.show_forecast ? " checked" : ""}> ${sgEsc(t.showForecast)}</label>
        <label class="sge-check"><input id="e-exp-fc" type="checkbox"${c.forecast_expanded ? " checked" : ""}> ${sgEsc(t.forecastExpanded)}</label>
        <div class="sge-row">
          <label>${sgEsc(t.forecastDays)}</label>
          <div class="sge-slider-wrap">
            <input id="e-fc-days" type="range" min="1" max="16" step="1" value="${sgEsc(c.forecast_days ?? 3)}">
            <span class="sge-slider-val" id="e-fc-days-val">${sgEsc(c.forecast_days ?? 3)} d</span>
          </div>
        </div>
        <ha-entity-picker id="e-fc-entity" allow-custom-entity></ha-entity-picker>
        <div class="sge-grid">
          ${[["forecast_unit", t.forecastUnit], ["forecast_source_unit", t.forecastSourceUnit]].map(([key, label]) => `
            <div class="sge-row">
              <label for="e-${key}">${sgEsc(label)}</label>
              <select id="e-${key}">
                <option value="">${sgEsc(t.unitDefault)}</option>
                ${["cm", "in"].map((unit) => `<option value="${unit}"${c[key] === unit ? " selected" : ""}>${unit}</option>`).join("")}
              </select>
            </div>
          `).join("")}
        </div>

        <div class="sge-sec">${sgEsc(t.secSecondary)}</div>
        <div id="e-sec-list" style="display:flex;flex-direction:column;gap:8px;">
          ${secondary.map((item, idx) => {
            const sname = typeof item === "object" ? item?.name || "" : "";
            return `
              <div class="sge-sec-item" data-idx="${idx}">
                <ha-entity-picker class="sge-sec-entity" allow-custom-entity></ha-entity-picker>
                <input class="sge-sec-name" value="${sgEsc(sname)}" placeholder="${sgEsc(t.secName)}">
                <button type="button" class="sge-btn sge-sec-del">✕</button>
              </div>
            `;
          }).join("")}
        </div>
        <button type="button" class="sge-btn" id="e-sec-add">+ ${sgEsc(t.addSecondary)}</button>
      </div>
    `;

    const bindVal = (id, key, transform) => {
      const el = this.querySelector(id);
      if (!el) return;
      el.addEventListener("change", () => {
        const next = { ...this._config };
        const val = transform ? transform(el) : el.value;
        if (val === "" || val === undefined) delete next[key];
        else next[key] = val;
        this._emit(next);
      });
    };

    const setupPicker = (el, value, label, onChange) => {
      if (!el) return;
      el.hass = this._hass;
      el.includeDomains = ["sensor"];
      if (label) el.label = label;
      el.value = value || "";
      el.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        onChange(ev.detail?.value || "");
      });
    };

    setupPicker(this.querySelector("#e-entity"), c.entity, t.entity, (val) => {
      const next = { ...this._config };
      if (!val) delete next.entity;
      else next.entity = val;
      this._emit(next);
    });

    setupPicker(this.querySelector("#e-fc-entity"), c.forecast_entity, t.forecastEntity, (val) => {
      const next = { ...this._config };
      if (!val) delete next.forecast_entity;
      else next.forecast_entity = val;
      this._emit(next);
    });

    bindVal("#e-name", "name");
    bindVal("#e-label", "label");
    bindVal("#e-unit", "unit");
    bindVal("#e-forecast_unit", "forecast_unit");
    bindVal("#e-forecast_source_unit", "forecast_source_unit");
    bindVal("#e-lang", "language");
    bindVal("#e-max", "max_level", (el) => Math.max(1, parseFloat(el.value) || 20));
    bindVal("#e-dec", "decimals", (el) => Math.min(3, Math.max(0, parseInt(el.value, 10) || 0)));
    const colorPicker = this.querySelector("#e-color-picker");
    const colorText = this.querySelector("#e-color");
    colorPicker?.addEventListener("input", () => {
      if (colorText) colorText.value = colorPicker.value;
      this._emit({ ...this._config, snow_color: colorPicker.value });
    });
    colorText?.addEventListener("change", () => {
      const val = colorText.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(val) && colorPicker) colorPicker.value = val;
      const next = { ...this._config };
      if (!val) delete next.snow_color;
      else next.snow_color = val;
      this._emit(next);
    });
    bindVal("#e-tube", "tube_style");
    bindVal("#e-stake", "show_stake", (el) => el.checked);
    bindVal("#e-flakes", "animate_flakes", (el) => el.checked);
    bindVal("#e-show-fc", "show_forecast", (el) => el.checked);
    bindVal("#e-exp-fc", "forecast_expanded", (el) => el.checked);
    const fcDaysEl = this.querySelector("#e-fc-days");
    const fcDaysValEl = this.querySelector("#e-fc-days-val");
    fcDaysEl?.addEventListener("input", () => {
      const days = Math.min(16, Math.max(1, parseInt(fcDaysEl.value, 10) || 3));
      if (fcDaysValEl) fcDaysValEl.textContent = `${days} d`;
      this._emit({ ...this._config, forecast_days: days });
    });

    this.querySelector("#e-sec-add")?.addEventListener("click", () => {
      const next = {
        ...this._config,
        secondary_entities: [...secondary, { entity: "" }],
      };
      this._emit(next);
      this._render();
    });

    this.querySelectorAll(".sge-sec-item").forEach((row) => {
      const idx = parseInt(row.dataset.idx, 10);
      const entEl = row.querySelector(".sge-sec-entity");
      const nameEl = row.querySelector(".sge-sec-name");
      const delEl = row.querySelector(".sge-sec-del");
      const curItem = secondary[idx];
      const curEntity = typeof curItem === "string" ? curItem : curItem?.entity || "";

      const updateRow = (newEntity) => {
        const list = [...(this._config.secondary_entities || [])];
        const entityVal = newEntity !== undefined ? newEntity : (entEl?.value || "");
        list[idx] = nameEl.value ? { entity: entityVal, name: nameEl.value } : { entity: entityVal };
        this._emit({ ...this._config, secondary_entities: list });
      };

      setupPicker(entEl, curEntity, "", (val) => updateRow(val));
      nameEl?.addEventListener("change", () => updateRow(entEl?.value));
      delEl?.addEventListener("click", () => {
        const list = secondary.filter((_, i) => i !== idx);
        const next = { ...this._config };
        if (list.length) next.secondary_entities = list;
        else delete next.secondary_entities;
        this._emit(next);
        this._render();
      });
    });
  }
}

customElements.define("snow-gauge-card", SnowGaugeCard);
customElements.define("snow-gauge-card-editor", SnowGaugeCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "snow-gauge-card",
  name: "Snow Gauge Card",
  preview: true,
  description: "A graduated snow gauge card with animated snowpack, snow stake, secondary metrics, and 3-day forecast chart.",
});
