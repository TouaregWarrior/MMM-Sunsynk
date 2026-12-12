# MMM-Sunsynk

A read-only solar, battery and household energy monitoring module for [MagicMirror²](https://magicmirror.builders/), developed by **TouaregWarrior**. It displays energy flows from the Sunsynk Connect cloud service in a compact, colour-coded diagram.

## Example

**Compact mode**

![MMM-Sunsynk compact mode](MMM-Sunsynk.png)

**Detailed mode**

![MMM-Sunsynk detailed mode](MMM-Sunsynk-detailed.png)

## Features

- Live solar generation, grid import/export, household consumption and battery charge/discharge.
- Battery state of charge and optional generator branch.
- Animated directional arrows with configurable speed and colour thresholds.
- Automatic W/kW formatting, custom header and optional update time.
- Detailed, compact and flow-only display modes.
- Daily consumption breakdown, proportional colour bar and energy totals.
- Estimated solar self-sufficiency accounting for battery energy origin.
- Historical data recovery, independent refresh intervals and optional statistics footer.
- Demo mode and diagnostic logging.

## Requirements

- MagicMirror² with Node.js 20 or later.
- Internet access and a Sunsynk Connect account (not required in demo mode).
- Host timezone matching the plant timezone.
- No additional npm dependencies.

The module uses an unofficial cloud API. UK Region 2 authentication and live data have been tested on a Raspberry Pi; other regions and inverter configurations have not been independently verified. This is not an official Sunsynk product.

## Installation

```sh
cd ~/MagicMirror/modules
git clone https://github.com/TouaregWarrior/MMM-Sunsynk.git
```

Create a credentials file outside the web-served module directory, using the same operating system account that runs MagicMirror:

```sh
mkdir -p ~/.config/mmm-sunsynk
chmod 700 ~/.config/mmm-sunsynk
nano ~/.config/mmm-sunsynk/credentials.json
chmod 600 ~/.config/mmm-sunsynk/credentials.json
```

Enter your own credentials locally:

```json
{"username":"YOUR_EMAIL","password":"YOUR_PASSWORD"}
```

Never publish this file or share access tokens. For multiple plants, set `plantId` in the module configuration or credentials file. Add the module to `~/MagicMirror/config/config.js` using the example below, then restart MagicMirror.

## Updating

```sh
cd ~/MagicMirror/modules/MMM-Sunsynk
git pull
```

Restart MagicMirror. For PM2 installations:

```sh
pm2 restart MagicMirror
```

Credentials remain outside the module directory. For ZIP installations, replace the module files instead of using `git pull`.

## Configuration

### Minimal configuration

```js
{
  module: "MMM-Sunsynk",
  position: "top_right",
  config: {}
},
```

### Full configuration (defaults)

Set your own plant ID if you have multiple plants, and your battery capacity in kWh for battery-origin tracking. Credentials remain in the separate credentials file.

```js
{
  module: "MMM-Sunsynk",
  position: "top_right",
  config: {
    // Plant Configuration
    apiRegion: "sunsynk",
    plantId: null,
    authMethod: "rsa",
    batteryCapacityKWh: null,
    showGenerator: false,
    reverseBattery: false,
    reverseGrid: false,

    // General Display Settings
    header: "Sunsynk Energy Flow",
    width: "350px",
    displayMode: "detailed",
    useColour: true,
    showUpdateTime: true,

    // Daily Statistics
    showConsumptionBreakdown: true,
    showDailySummary: true,
    showStatisticsFooter: false,

    // Refresh Intervals (milliseconds)
    updateInterval: 60000, // 1 minute
    dailyUpdateInterval: 300000, // 5 minutes

    // Animation Settings
    animateFlow: true,
    animationSpeed: 2,
    variableAnimationSpeed: true,

    // Power Flow Thresholds (watts)
    solarThresholds: [500,2000,4000],
    gridImportThresholds: [500,2000,5000],
    gridExportThresholds: [500,2000,4000],
    batteryChargeThresholds: [500,2000,3000],
    batteryDischargeThresholds: [500,2000,3000],
    homeThresholds: [500,2000,5000],
    generatorThresholds: [500,2000,5000],

    // Development and Diagnostics
    debug: false,
    demoMode: false,
  }
},
```

## Configuration Options

| Option | Default | Description |
|---|---|---|
| **Plant Configuration** | | |
| `apiRegion` | `"sunsynk"` | Region 2; use `"inteless"` for Region 1. |
| `plantId` | `null` | Optional plant ID; otherwise discover automatically. |
| `authMethod` | `"rsa"` | RSA authentication; `"auto"` is an RSA alias, `"legacy"` is explicit opt-in only. |
| `batteryCapacityKWh` | null | Nominal total battery capacity in kWh; enables estimated origin tracking |
| `showGenerator` | false | Show generator branch |
| `reverseBattery` | false | Reverse battery sign convention if needed |
| `reverseGrid` | false | Reverse grid sign convention if needed |
| **General Display Settings** | | |
| `header` | `"Sunsynk Energy Flow"` | Custom title; empty string hides the entire header. |
| `width` | 350px | Diagram width |
| `displayMode` | detailed | detailed, compact or flow (diagram only) |
| `useColour` | true | Colour-coded flows or monochrome |
| `showUpdateTime` | true | Last successful fetch time, not measurement time |
| **Daily Statistics** | | |
| `showConsumptionBreakdown` | true | Daily consumption and source split when available |
| `showDailySummary` | true | Generated, imported and exported totals |
| `showStatisticsFooter` | false | Show daily estimation, timestamp, gaps and stale-data details |
| **Refresh Intervals (milliseconds)** | | |
| `updateInterval` | 60000 | Live refresh in milliseconds (60000 = 1 minute; minimum 60000). Logger may upload less often. |
| `dailyUpdateInterval` | 300000 | Daily history refresh in milliseconds (300000 = 5 minutes; minimum 60000). |
| **Animation Settings** | | |
| `animateFlow` | true | Animate directional chevrons |
| `animationSpeed` | 2 | Medium-level traversal time in seconds |
| `variableAnimationSpeed` | true | Scale traversal duration by power level |
| **Power Flow Thresholds (watts)** | | |
| `solarThresholds` | [500,2000,4000] | Solar thresholds in watts |
| `gridImportThresholds` | [500,2000,5000] | Import thresholds in watts |
| `gridExportThresholds` | [500,2000,4000] | Export thresholds in watts |
| `batteryChargeThresholds` | [500,2000,3000] | Charge thresholds in watts |
| `batteryDischargeThresholds` | [500,2000,3000] | Discharge thresholds in watts |
| `homeThresholds` | [500,2000,5000] | Household thresholds in watts |
| `generatorThresholds` | [500,2000,5000] | Generator thresholds in watts |
| **Development and Diagnostics** | | |
| `debug` | `false` | Log API stages and endpoint status without credentials or tokens. |
| `demoMode` | false | Use labelled sample data without credentials |

Each threshold array contains three strictly increasing positive watt values. Invalid arrays fall back to defaults. Zero flow is grey and static. Active flows use four shades: solar and export green, import red, battery discharge amber, charge blue, home and generator grey to white. Traversal duration multipliers are 1.6, 1, 0.75 and 0.55 respectively (minimum 0.5 seconds). Daily colours are fixed.

Positive battery means discharge; positive grid means import. Confirm against the portal. Missing readings show a dash. Failed requests retain the last reading and back off. No inverter settings are written. Daily totals are estimated by integrating adjacent five-minute power samples. Isolated missing five-minute samples are linearly interpolated and counted in the optional footer and debug logs. Larger gaps are skipped and marked incomplete. Source attribution is an estimate: grid is allocated to charging first, then remaining supply is allocated to household demand; unexplained demand is unallocated. A tilde (~) marks an estimated self-sufficiency percentage. Daily totals and source attribution remain estimates even when the footer is hidden. Self-sufficiency estimates direct solar and solar-origin battery supply divided by household consumption. Grid-origin battery energy is excluded. The model assumes proportional mixing, uses SOC and configured capacity, and saves prior-day origin state outside the module. Unknown initial energy or ambiguous charging produces an estimated range; incomplete history displays a dash. The range is model-dependent, not a guaranteed physical bound. Previous-day history is requested once at startup or day rollover to recover battery origin when available. Prior-day state is reused only when readings reach 23:55; the five-minute midnight boundary is approximated. Without capacity, battery origin remains unknown. Solar generation uses the realtime etoday counter when available; other totals remain integrated estimates because their cumulative reporting period has not been verified.

## Troubleshooting

Enable `debug: true` and inspect `pm2 logs MagicMirror --lines 50 --nostream`. Compare flow directions and daily figures with the Sunsynk portal. History failures retain same-day totals and do not stop live updates. Daylight-saving transition days may be incomplete. Do not include credentials or tokens in issue reports.

The module uses the unofficial Sunsynk Connect plant energy flow, daily history and realtime endpoints. Authentication protocol reference: [SunSynk HA Integration](https://github.com/MarcinG81/SunSynk_HA_Integration/blob/main/custom_components/sunsynk/api/auth.py).

## Development

Run `npm test` to check JavaScript syntax and run calculation tests. Set `demoMode: true` to test the display without an account. See the [Code of Conduct](CODE_OF_CONDUCT.md) before contributing.

## License

[MIT License](LICENSE).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Support

If you find this module useful and would like to support its development, you can buy me a coffee.

[![Buy Me a Coffee](https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png)](https://buymeacoffee.com/touaregwarrior)

For bug reports and suggestions, use [GitHub Issues](https://github.com/TouaregWarrior/MMM-Sunsynk/issues).
