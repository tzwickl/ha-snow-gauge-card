# Snow Gauge Card

A custom Lovelace card for Home Assistant inspired by `ha-pluviometer-card`, designed for snow depth and snowfall forecast sensors (such as **Open-Meteo Snow Forecast**).

## Features

- **Graduated SVG Snow Gauge**: Smoothly animated snowpack inside a customizable tube (`frosted`, `clear`, `ice`, `dark`) with `cm` tick marks, optional wooden snow stake, overflow snow cap, and animated falling snowflakes when the value is `> 0`.
- **Secondary Entities**: Display related metrics side-by-side (e.g., expected snowfall in the next 6h, 24h, today, or tomorrow).
- **3-Day Forecast Bar Chart**: Expandable (or always-visible) 3-day bar chart reading the `forecast` attribute from `open_meteo_snow`'s `Expected Snowfall Today` sensor.
- **Visual Editor & Bilingual UI**: Full GUI configuration editor with English and German (`en`, `de`) translations.

## Installation

### Local Setup (via `static/lovelace`)

1. Ensure `snow-gauge-card.js` is in `static/lovelace/snow-gauge-card.js` and run `./sync_static_folder.sh`.
2. In Home Assistant, go to **Settings → Dashboards → Resources** and add:
   - **URL:** `/local/lovelace/snow-gauge-card.js`
   - **Resource type:** JavaScript Module

### Example YAML

```yaml
type: custom:snow-gauge-card
entity: sensor.home_current_snow_depth
name: Snow Forecast
label: Current Snow Depth
max_level: 50
decimals: 1
show_forecast: true
forecast_expanded: true
forecast_entity: sensor.home_expected_snowfall_today
secondary_entities:
  - entity: sensor.home_expected_snowfall_next_6h
    name: Next 6h
  - entity: sensor.home_expected_snowfall_next_24h
    name: Next 24h
  - entity: sensor.home_expected_snowfall_tomorrow
    name: Tomorrow
```
