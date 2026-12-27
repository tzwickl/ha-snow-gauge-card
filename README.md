# Snow Gauge Card

[![Validate](https://github.com/tzwickl/ha-snow-gauge-card/actions/workflows/validate.yml/badge.svg)](https://github.com/tzwickl/ha-snow-gauge-card/actions/workflows/validate.yml)
[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/tzwickl/ha-snow-gauge-card)](https://github.com/tzwickl/ha-snow-gauge-card/releases)

A custom Lovelace card for [Home Assistant](https://www.home-assistant.io/) designed for snow depth and snowfall forecast sensors (such as [Open-Meteo Snow Forecast](https://github.com/tzwickl/open_meteo_snow)).

![Snow Gauge Card](https://raw.githubusercontent.com/tzwickl/ha-snow-gauge-card/main/docs/screenshot.png)

## Features

- **Graduated SVG Snow Gauge** — smoothly animated snowpack inside a customizable tube (`frosted`, `clear`, `ice`, `dark`) with tick marks in the selected display unit, optional wooden snow stake, and overflow snow cap.
- **Animated Snowflakes** — rotating 6-pointed ice crystals and drifting snow motes when the sensor value is `> 0`.
- **Secondary Entities** — display related metrics side-by-side (e.g., expected snowfall in the next 6h, 24h, today, or tomorrow).
- **Multi-Day Forecast Line Chart** — expandable (or always-visible) SVG line & area chart (`1–16` configurable days) reading the `forecast` attribute from `open_meteo_snow`'s `Expected Snowfall Today` sensor.
- **Native Visual Editor** — GUI configuration with Home Assistant entity pickers, color picker, forecast days slider (`1–16`), and English (`en`) / German (`de`) translations.

## Installation

### Option 1: HACS (Recommended)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=tzwickl&repository=ha-snow-gauge-card&category=plugin)

1. Open **HACS** in Home Assistant.
2. Search for **Snow Gauge Card** and click **Download**.
3. Refresh your browser when prompted.

*(If it does not appear yet, add `https://github.com/tzwickl/ha-snow-gauge-card` via **HACS → three-dots menu → Custom repositories** with category **Dashboard**.)*

### Option 2: Manual Installation

1. Copy `snow-gauge-card.js` to your Home Assistant `www/lovelace/` directory.
2. Go to **Settings → Dashboards → Resources** and add:
   - **URL:** `/local/lovelace/snow-gauge-card.js`
   - **Resource type:** `JavaScript Module`

## Configuration

Add **Snow Gauge Card** from the dashboard card picker (it auto-detects snow sensors) or configure it in YAML:

```yaml
type: custom:snow-gauge-card
entity: sensor.home_current_snow_depth
name: Snow Forecast
label: Current Snow Depth
unit: in
max_level: 20
decimals: 1
tube_style: frosted
snow_color: "#dceeff"
show_stake: true
animate_flakes: true
show_forecast: true
forecast_expanded: true
forecast_days: 7
forecast_entity: sensor.home_expected_snowfall_today
forecast_source_unit: cm
secondary_entities:
  - entity: sensor.home_expected_snowfall_next_6h
    name: Next 6h
  - entity: sensor.home_expected_snowfall_next_24h
    name: Next 24h
  - entity: sensor.home_expected_snowfall_tomorrow
    name: Tomorrow
```

### Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `entity` | string | **Required** | Primary snow sensor entity ID. |
| `name` | string | Entity name | Card title. |
| `label` | string | `""` | Subtitle below the primary value. |
| `unit` | string | Sensor unit | Set to `cm` or `in` to convert snow depth. Other values are custom labels. |
| `max_level` | number | `20` | Full-scale maximum in the depth sensor’s reported unit. |
| `decimals` | number | `1` | Decimal places (`0–3`). |
| `snow_color` | string | `"#dceeff"` | Hex color for the snowpack. |
| `tube_style` | string | `"frosted"` | Tube appearance: `frosted`, `clear`, `ice`, or `dark`. |
| `show_stake` | boolean | `true` | Show the wooden snow stake beside the tube. |
| `animate_flakes` | boolean | `true` | Animate falling snowflakes when value `> 0`. |
| `show_forecast` | boolean | `false` | Show the forecast line chart section. |
| `forecast_expanded` | boolean | `false` | Keep the forecast chart always visible. |
| `forecast_days` | number | `3` | Number of forecast days to plot (`1–16`). |
| `forecast_entity` | string | `entity` | Entity providing the `forecast` attribute. |
| `forecast_unit` | string | Card unit or forecast data unit | Set to `cm` or `in` to override the chart display unit. |
| `forecast_source_unit` | string | Auto | Set to `cm` or `in` when the raw forecast values use a different unit from the forecast sensor state. Auto checks the sensor’s `forecast_unit` attribute, then `unit_of_measurement`, then defaults to `cm`. |
| `secondary_entities` | list | `[]` | List of `{ entity, name?, unit? }` entries. |
| `language` | string | `"auto"` | `auto`, `en`, or `de`. |

### Unit conversion

In the example above, `max_level: 20` sets a full gauge at 20 cm if the depth sensor reports centimeters. Selecting inches changes the value and tick labels. The fill and overflow thresholds still use the sensor's reported values.

Open-Meteo Snow supplies forecast values in centimeters. Set `forecast_source_unit: cm` if Home Assistant reports the forecast sensor state in inches. To display the forecast and depth in different units, set `forecast_unit` separately. Secondary sensors reporting `cm` or `in` follow the card's `unit` by default. An individual secondary entry can set its own `unit`.

## License

MIT — see [LICENSE](LICENSE).
