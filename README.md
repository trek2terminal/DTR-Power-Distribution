# Yitran Dashboard

This is a static, framework-free dashboard that can be opened directly as `index.html`. All styles, application scripts, and the SheetJS library are stored locally; there are no runtime network dependencies.

## Folder structure

- `index.html` contains the landing page, dashboard skeleton, panel headings, and local asset references.
- `css/` contains the landing, base, layout, component, hero, and modal stylesheets.
- `js/lib/xlsx.mini.min.js` contains the extracted SheetJS library.
- `js/` contains configuration, parsing, aggregation, modal UI, section renderers, and the application entry point.

## Script load order

The landing page opens first. Uploading a report uses the existing local-file parser and sub-division picker; the dashboard appears after a sub-division is selected. Each renderer updates its own panel body rather than rebuilding the page.

The importer supports both the single-sheet "Installation details" report and the multi-sheet "DT-wise DCU installation" report. It scans every worksheet for a usable header row, skips non-report sheets, and also accepts CSV files.

The classic scripts at the end of `index.html` load in dependency order: configuration, parser, aggregator, modal UI, header/left/hero/right/bottom renderers, then `main.js`. They share application code through `window.Yitran`. The local SheetJS library is loaded on the first valid report parse, and the All Entries renderer is loaded when that view is first opened, rather than during initial page startup.

To check report samples against the accepted subdivision totals, run `node tests\import-reports.js <format-b.xlsx> <format-a.xlsx>`.
