# Yitran Dashboard

This is a static, framework-free dashboard that can be opened directly as `index.html`. All styles, application scripts, and the SheetJS library are stored locally; there are no runtime network dependencies.

## Folder structure

- `index.html` contains the landing page, dashboard skeleton, panel headings, and local asset references.
- `css/` contains the landing, base, layout, component, hero, and modal stylesheets.
- `js/lib/xlsx.mini.min.js` contains the extracted SheetJS library.
- `js/` contains configuration, parsing, aggregation, modal UI, section renderers, and the application entry point.

## Script load order

The landing page opens first. Uploading a report uses the existing local-file parser and sub-division picker; the dashboard appears after a sub-division is selected. Each renderer updates its own panel body rather than rebuilding the page.

The classic scripts at the end of `index.html` load in dependency order: SheetJS, configuration, parser, aggregator, modal UI, header/left/hero/right/bottom renderers, then `main.js`. They share application code through `window.Yitran`.
