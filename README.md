# Yitran DTR Power Distribution Dashboard

![Technology](https://img.shields.io/badge/Technology-HTML%20%7C%20CSS%20%7C%20JavaScript-0ea5e9)
![Data Formats](https://img.shields.io/badge/Data-XLSX%20%7C%20XLS%20%7C%20CSV-22c55e)
![Framework](https://img.shields.io/badge/Framework-None-64748b)
![Processing](https://img.shields.io/badge/Processing-Browser%20Only-8b5cf6)

A professional, responsive dashboard for analysing Distribution Transformer (DT/DTR) and DCU installation surveys. Yitran converts a local `.xlsx`, `.xls`, or `.csv` report into subdivision-level KPIs, status distributions, capacity charts, installation trends, pending reasons, recent records, and a geographical footprint map.

The application is fully static and framework-free. Reports are parsed locally in the browser; there is no backend, database, login requirement, API integration, or report upload.

## Live Demo

The live application is hosted on GitHub Pages:

**[Open the Yitran DTR Power Distribution Dashboard](https://trek2terminal.github.io/DTR-Power-Distribution/)**

---

## Try the Built-In Demo

The landing page includes a **View demo** button next to **Browse file**. It loads a bundled sample report and opens the complete dashboard immediately, with no file upload or account required.

The demo contains:

- 92 diverse transformer records
- Installed, not-installed, pending, and duplicate statuses
- Capacity values from 25 kVA to 1250 kVA
- Installation dates spanning 2025–2026
- Multiple pending reasons and GPS coordinates
- A 92-entry All Entries view

While viewing the demo, a **Back to landing** button appears in the dashboard app bar. It clears the demo data from the current session and returns to the landing page.

The demo report is stored at [assets/demo-report.csv](assets/demo-report.csv). It is loaded locally by the browser and is not uploaded anywhere.

## Table of Contents

- [Live Demo](#live-demo)
- [Try the Built-In Demo](#try-the-built-in-demo)
- [Key Capabilities](#key-capabilities)
- [How the Application Works](#how-the-application-works)
- [Dashboard Overview](#dashboard-overview)
- [Supported Report Formats](#supported-report-formats)
- [Required and Optional Columns](#required-and-optional-columns)
- [Status and Duplicate Handling](#status-and-duplicate-handling)
- [Privacy and Data Handling](#privacy-and-data-handling)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Scripts and Modules](#scripts-and-modules)
- [Testing](#testing)
- [Configuration](#configuration)
- [Browser and Accessibility Support](#browser-and-accessibility-support)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)

## Key Capabilities

- Explore the complete dashboard instantly with the bundled **View demo** action.
- Upload `.xlsx`, `.xls`, or `.csv` reports through the file picker or drag-and-drop.
- Read every worksheet in a workbook and automatically skip sheets that do not contain report headers.
- Detect and support multiple DCU installation report layouts.
- Display sub-division choices with record count and installation percentage.
- Calculate total, installed, not-installed, and duplicate DT counts.
- Calculate active/installed and non-duplicate monitored capacity in kVA.
- Show installation progress by serial number or installation date.
- Rank pending installation reasons and transformer capacity buckets.
- Plot valid latitude/longitude records on an aspect-correct subdivision map.
- Review recent entries or open a searchable, filterable, sortable **All Entries** view.
- Highlight an entry on the map from the All Entries modal.
- Detect unusual capacity values, unknown statuses, missing coordinates, and missing installed capacity.
- Provide animated counters, charts, modal transitions, tooltips, and reduced-motion support; demo dashboards use the same motion as uploaded reports.
- Return from a demo dashboard to the landing page from the dashboard app bar.
- Run entirely from local files after the project is downloaded.

## How the Application Works

1. The user opens the landing page and chooses the built-in demo or drops/chooses a report.
2. The demo or uploaded file is passed to the same browser-side parsing pipeline.
3. The parser validates the file extension and file size.
4. SheetJS loads locally from `js/lib/xlsx.mini.min.js` and reads the workbook or CSV.
5. The parser searches for a usable header row in every worksheet.
6. Recognised column aliases are mapped to internal record fields.
7. Rows are normalised into DT records containing subdivision, name, status, capacity, reason, GPS coordinates, date, and serial number.
8. The sub-division selector shows the available subdivisions and their installation percentages.
9. Selecting a subdivision aggregates the relevant records and renders all dashboard panels.
10. Demo dashboards use the same visual motion as uploaded reports and expose **Back to landing**.
11. Changing sub-division or uploading a new report starts the same analysis flow again.

No report data is sent to a server or persisted by the application.

## Dashboard Overview

### Header and KPI Cards

The dashboard header identifies the selected sub-division, report date or file date, installation rate, and data source. The KPI row displays:

- Total registered DTs
- Installed DTs and percentage
- Not-installed DTs and percentage
- Duplicate DT records and percentage
- Active/installed capacity in kVA

### Total Assets Matrix

Shows:

- Total DT count for the selected subdivision
- Monitored capacity across non-duplicate records
- A cumulative installation curve
- Monthly additions when installation dates are available
- Serial-number progress when dates are unavailable

The application prefers installation-date aggregation when valid dates exist and falls back to serial-number aggregation otherwise.

### Not-Installed Reasons

Ranks the reasons reported for pending DT installations. Long or unknown reasons are shortened or grouped into an **Other** bucket by the aggregation logic.

### Status Breakdown

Separates records into:

- **Installed**
- **Not Installed**
- **Duplicates**

It includes both counts and percentages, status cards, ring gauges, progress bars, and a compact spectrum distribution.

### Capacity Distribution

Groups DT records by kVA capacity. The chart shows up to nine of the most frequent ratings, preserves an unavailable/N/A bucket when appropriate, and combines remaining lower-priority ratings into **Other**.

### Recent Entries

Displays up to four recent or first DT entries. Date-based reports show the newest dated records; reports without dates show entries in survey/serial order.

The **View More** control opens the All Entries modal.

### All Entries View

The All Entries view is loaded only when first opened. It provides:

- Pagination in batches of 50 records
- Text search across location/name, reason, remarks, capacity, and serial number
- Status, reason, and capacity filters
- Sorting by serial, location, capacity, status, and installation date
- Ascending/descending sort cycling
- Record details including name, status, capacity, reason, remarks, date, sheet, and coordinates
- A **Show on map** action for records with valid GPS coordinates

### Geographical Footprint

Valid latitude and longitude values are projected to a two-dimensional subdivision map. Points are colour-coded by DT status and include hover/click details. Records with missing or invalid GPS data are not drawn.

### Hero Visualisation

The central hero panel presents an animated status sphere and ring bands representing installed, pending, and duplicate records. It includes aggregate count and active/pending/duplicate callouts.

### Data Quality Warnings

The header shows a data-quality chip when the selected subdivision contains:

- Unusual capacity values outside the application's standard kVA list
- Installed DTs with no usable capacity
- Unknown status text
- Missing or unusable coordinates

The warning chip exposes a concise summary and detail tooltip.

## Supported Report Formats

### Format A: Installation Details

Format A represents each DT/DTR row in a standard installation-details worksheet. The parser recognises the following status-style header:

- `Installation Status`

Format A normally includes installation date and richer status/detail fields.

### Format B: DT-Wise DCU Installation

Format B is a multi-sheet report. The parser checks each worksheet for:

- A sub-division column
- A DTR/DT name column
- A status column
- Optional capacity, reason, remarks, GPS, date, and serial columns

Format B may place sub-division records across multiple sheets. The sheet name is used as a fallback sub-division value when no sub-division cell is present.

### CSV

CSV files are supported and are loaded as a single table. Column names must contain or match the recognised aliases described below.

## Required and Optional Columns

The parser requires both of these fields:

| Internal Field | Accepted Header Aliases |
|---|---|
| DTR Name | `DTR Name`, `DT Name`, `DTR`, `Transformer Name`, `Location` |
| Installation Status | `Installation Status`, `Status` |

Optional fields are detected using aliases:

| Internal Field | Accepted Header Examples |
|---|---|
| Sub-Division | `Sub-Division`, `SubDivision`, `Subdiv`, `SD` |
| Capacity | `DT Capacity`, `DTR Capacity`, `Capacity`, `Capacity kVA`, `kVA` |
| Reason | `Reason` |
| Remarks | `Remarks`, `Remark` |
| Latitude | `DCU Latitude`, `DTR Latitude`, `Latitude`, `Lat` |
| Longitude | `DCU Longitude`, `DTR Longitude`, `Longitude`, `Lon`, `Lng`, `Long` |
| Installation Date | `Installation DateTime`, `Installation Date`, `DateTime`, `Date` |
| Serial Number | `Sl No`, `S No`, `Serial No`, `Sr No` |

Header matching is case-insensitive and ignores spaces and punctuation. It can match exact aliases or aliases used as a column-name prefix.

## Status and Duplicate Handling

Status text is normalised into one of three categories:

| Category | Recognised Examples |
|---|---|
| Installed | `Done`, `Installed`, `Complete` |
| Not Installed | `Not Installed`, `Not Possible`, `Pending`, `Cancelled` |
| Duplicate | Text containing `Duplicate` |

Unrecognised status values are retained as raw status text and are also reported as a data-quality warning. Unknown status values are currently aggregated as **Not Installed** unless they contain a recognised duplicate or installed indicator.

For Format A records, the parser can promote a not-installed row to **Duplicate** when:

- The reason or remarks contain duplicate information, or
- The same DTR name appears more than once in the same sub-division.

## Privacy and Data Handling

- Files stay inside the current browser session.
- No report or derived analytics are uploaded to an external service.
- The application does not use cookies or browser storage for report data.
- Only the motion preference is stored locally in browser storage.
- Workbook parsing uses a local, bundled SheetJS distribution.
- Reopening or refreshing the page clears the in-memory report.
- Duplicate and capacity calculations are derived from the imported rows only.

## Getting Started

### Requirements

- A modern desktop or mobile browser
- Optional: Node.js for running the Node-based test scripts
- Optional: a local static server for browser development

There is no package installation or build step.

### Run Directly

Open [index.html](index.html) in a modern browser.

For browsers or environments that restrict local scripts or file APIs, serve the project with a local static server:

```powershell
cd "E:\TSECL Project\DTR-Power-Distribution"
python -m http.server 8080
```

Then open `http://localhost:8080`.

> Node.js and Python are only needed for local development/testing. The application itself does not depend on a package manager or runtime server.

### Use the Dashboard

1. Open the landing page.
2. Click **View demo** to open the bundled sample dashboard, or click **Upload file** and drop a report onto the upload area.
3. Wait for demo loading or report parsing to complete.
4. Select a sub-division for uploaded reports.
5. Review the dashboard panels.
6. Use **View More** for paginated, searchable records.
7. Use **Change Sub-Division** to switch the active analysis.
8. Use **Upload New File** to replace the current report.
9. Use **Back to landing** to leave the demo and return to the landing page.

## Project Structure

```text
DTR-Power-Distribution/
├── index.html                 # Landing page and dashboard markup
├── assets/
│   ├── favicon.svg
│   ├── yitran-logo.png
│   ├── demo-report.csv         # Bundled 92-record demonstration dataset
│   └── fonts/                 # Locally bundled fonts and licences
├── css/
│   ├── base.css               # Global base styles
│   ├── components.css         # Cards, controls, charts, tables
│   ├── fonts.css              # Local font declarations
│   ├── hero.css               # Central visualisation
│   ├── landing.css            # Upload landing screen
│   ├── layout.css             # Dashboard panel layout
│   ├── modals.css             # Upload, subdivision, and entries dialogs
│   ├── motion.css             # Motion and pointer interactions
│   └── tokens.css             # Colours, spacing, timing, typography
├── js/
│   ├── config.js              # Labels, aliases, statuses, and format helpers
│   ├── parser.js              # File loading and report normalisation
│   ├── aggregate.js           # Subdivision metrics and data-quality checks
│   ├── main.js                # Application lifecycle and event bindings
│   ├── ui-modals.js           # Upload and sub-division dialogs
│   ├── render-header.js       # Header and KPI rendering
│   ├── render-left.js         # Assets, reasons, and recent entries
│   ├── render-hero.js         # Central status visualisation
│   ├── render-right.js         # Status and capacity panels
│   ├── render-bottom.js       # Spectrum and geographical map
│   ├── render-entries.js      # Lazy-loaded All Entries view
│   ├── motion.js              # Counters, transitions, tooltip and pointer motion
│   ├── fit.js                 # Responsive text fitting
│   └── lib/xlsx.mini.min.js   # Bundled spreadsheet library
├── tests/
│   └── import-reports.js      # Report-sample acceptance assertions
└── tools/
    └── import-test.js          # Synthetic edge-case and sample importer tests
```

## Scripts and Modules

| Module | Responsibility |
|---|---|
| `config.js` | Labels, status colours, standard kVA ratings, reason mappings, column aliases, and formatting |
| `parser.js` | File validation, SheetJS loading, header discovery, row normalisation, format detection |
| `aggregate.js` | Subdivision metrics, percentages, curves, reasons, capacity buckets, and warnings |
| `main.js` | Upload flow, subdivision selection, dashboard mounting, and action routing |
| `ui-modals.js` | Upload, error, progress, subdivision, and toast interfaces |
| `render-header.js` | Header values, KPI updates, and quality-warning chip |
| `render-left.js` | Installation curve, reason bars, and recent-entry table |
| `render-hero.js` | SVG status sphere, ring segments, arrows, and callouts |
| `render-right.js` | Status cards, ring gauges, and capacity distribution |
| `render-bottom.js` | Status spectrum and GPS footprint projection |
| `render-entries.js` | Lazy-loaded record browser, filters, sorting, and pagination |
| `motion.js` | Animated counters, dashboard transitions, tooltips, and interaction effects |
| `fit.js` | Viewport-safe text fitting |

## Testing

Node.js is required only for automated tests.

### Import a Pair of Known Report Samples

```powershell
node tests\import-reports.js <format-b.xlsx> <format-a.xlsx>
```

This verifies:

- Format detection
- Subdivision totals
- Installed/not-installed/duplicate counts
- Installed and active kVA totals
- Pending reason totals
- Recent-entry order
- Date versus serial curve mode
- Import and data-quality metadata

### Run Synthetic and Edge-Case Tests

```powershell
node tools\import-test.js
```

This tool checks synthetic workbook/CSV cases and, when present, sample reports in the `samples/` directory.

The sample runner expects:

```text
samples/
├── ED-I_Banamalipur_DT_Wise_DCU_Installation.xlsx
└── dcu_installation_details_<sample-name>.xlsx
```

## Configuration

Most product labels and data rules are centralised in [js/config.js](js/config.js).

Editable areas include:

- `LABELS`: visible text and accessibility labels
- `colors`: installed, pending, and duplicate visual colours
- `REASON_MAP`: recognised pending-reason patterns
- `STANDARD_KVA`: standard transformer capacity values used by quality checks
- `COLUMN_ALIASES`: spreadsheet header aliases
- `CURVE_FALLBACK`: fallback installation curve mode

## Browser and Accessibility Support

- Uses native browser APIs and does not require third-party UI frameworks.
- Supports keyboard navigation in sub-division and All Entries dialogs.
- Uses semantic buttons, dialog roles, labels, live regions, and SVG accessible names.
- Provides visible hover/focus states and motion-reduced alternatives.
- Keeps the dashboard's active hero and chart motion while reducing expensive full-screen background and pointer effects for smoother rendering.
- Animated SVG and counter effects pause or disable when the document is hidden.
- `prefers-reduced-motion: reduce` disables motion where supported.
- Responsive CSS adjusts the landing, dashboard, charts, tables, and dialogs.

## Troubleshooting

### Unsupported File Type

Only filenames ending in `.xlsx`, `.xls`, or `.csv` are accepted.

### Missing Required Columns

The worksheet must contain a DTR/DT name column and an installation status column. Check headers for extra merged-row text or unsupported alternate names.

### No Sub-Divisions Found

Add a sub-division column or ensure each workbook sheet name represents a subdivision. Subdivision values cannot be blank in every row.

### CSV Values Look Incorrect

Save the CSV with UTF-8 encoding and ensure one header row is used. The parser reads CSV values as a local spreadsheet through the bundled SheetJS library.

### Map Shows No Points

Latitude and longitude must be numeric and within valid ranges:

- Latitude: `-90` to `90`
- Longitude: `-180` to `180`

Values of `0, 0` are treated as unusable.

### Date-Based Curve Is Missing

The report must contain parseable installation dates. Supported dates include ISO-style dates and `DD-MM-YYYY h:mm:ss AM/PM` values. If no valid dates exist, the application uses serial-number progress.

### Script or Asset Does Not Load

Serve the project from a local static server instead of opening it through a restricted `file://` environment. Verify that the following paths exist:

- `assets/`
- `css/`
- `js/main.js`
- `js/lib/xlsx.mini.min.js`

## Limitations

- The dashboard analyses one imported report at a time.
- Report records are held in memory and are cleared on refresh.
- The application does not export PDF or spreadsheet reports.
- The map is a coordinate-based footprint, not a base-map tile service.
- Capacity calculations exclude duplicate rows from active/total monitored capacity only where duplicate status is recognised.
- Header aliases must resemble one of the configured names.
- Custom data transformations require changes to `js/config.js` or `js/parser.js`.
