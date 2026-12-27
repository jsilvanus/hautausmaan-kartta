# Hautausmaan kartta

Interactive cemetery map overlay prototype for Riihimäen seurakunta. It pairs a raster base map image with an interactive SVG vector overlay so visitors can select or click cemetery sections (*osastot*) and named areas (*alueet*) to highlight them.

This is a static client-side project with no `package.json`, build step, database, or external dependencies.

## Files

| File | Description |
|---|---|
| `index.html` | Demo page showcasing both inline and modal map modes alongside mock burial and contact data. |
| `map-overlay.js` | Standalone vanilla JavaScript module (`MapOverlay`, with optional CommonJS `module.exports`) that loads the raster image and SVG overlay, builds the grouped `<select>` control, and handles highlighting. |
| `hautausmaa-kartta-v1-image.jpg` | Raster base map image (`2551x1654` JPEG). |
| `hautausmaa-kartta-v1-vectors.svg` | Vector overlay SVG containing 41 `<path>` elements for cemetery sections (`.osastot`) and named areas/roads (`.alueet`). |
| `hautausmaa-kartta-v1.svg` | Combined Boxy SVG source file containing the embedded base64 JPEG `<image>` and vector `<path>` layers. |
| `run-server.ps1` | PowerShell helper script that runs `python -m http.server` (or `python3`) bound to `127.0.0.1` with automatic restart. |
| `run-server.sh` | Bash helper script that runs `python3 -m http.server` (or `python`) bound to `127.0.0.1` with automatic restart. |
| `extract_jpeg_dims.py` | Standalone Python helper script for inspecting JPEG SOF dimensions (note: uses a hardcoded local `jpeg_path`). |

## Running Locally

Because `map-overlay.js` loads the SVG overlay with `fetch()`, serve the directory over HTTP rather than opening `index.html` via `file://`.

### Windows (PowerShell)

```powershell
.\run-server.ps1
# Optional parameters:
.\run-server.ps1 -Port 8000 -Directory . -RestartDelay 2
```

### Linux / macOS / Git Bash

```bash
./run-server.sh [port] [directory]
# Example:
./run-server.sh 8000 .
```

Then open `http://127.0.0.1:8000/` in a browser.

## `MapOverlay` Usage

Include `map-overlay.js` and initialize one or more map views with `MapOverlay.init(options)`:

```html
<div id="inline-map" style="height: 480px;"></div>
<script src="map-overlay.js"></script>
<script>
  MapOverlay.init({
    mode: 'inline',
    container: '#inline-map',
    svgPath: 'hautausmaa-kartta-v1-vectors.svg',
    imagePath: 'hautausmaa-kartta-v1-image.jpg'
  });
</script>
```

### Options

| Option | Type | Default | Description |
|---|---|---|---|
| `mode` | `'inline' \| 'modal'` | `'inline'` | Renders directly into `container`, or attaches a trigger button that opens a modal dialog. |
| `container` | `string \| Element` | `'body'` | CSS selector or DOM `Element` used when `mode` is `'inline'`. |
| `svgPath` | `string` | `'hautausmaa-kartta-v1-vectors.svg'` | URL/path of the SVG vector overlay fetched via `fetch()`. |
| `imagePath` | `string` | `'hautausmaa-kartta-v1-image.jpg'` | URL/path of the raster base image rendered underneath the SVG. |
| `buttonText` | `string` | `'Avaa kartta'` | Label for the modal trigger button in `'modal'` mode. If an element with `id="dummy-btn"` exists on the page, it is enabled and reused instead of appending a new button. |

## SVG Overlay Structure

`map-overlay.js` aligns the SVG overlay to the natural pixel dimensions of the loaded raster image (`viewBox="0 0 <naturalWidth> <naturalHeight>"` with `preserveAspectRatio="xMidYMid meet"`) and parses elements with `id` attributes into two `<optgroup>` sections:

- **Osastot** (`.osastot` with `data-osasto`): Sorted with non-numeric/Roman section keys first, numeric keys in ascending order, and `M` placed last. Note that in `hautausmaa-kartta-v1-vectors.svg`, 35 section paths use `data-osasto` while `O-III` uses `data-osastot="III"`.
- **Alueet** (`.alueet` with `data-alue` and optional `data-nimi`): Ordered with `kappeli` first, `huoltorakennus` second, and remaining areas alphabetically (`parkkipaikka`, `eteläinen tie` / *Koivukadun tien alue*, `pohjoinen tie` / *Kolehmaisenkadun tien alue*).

Selecting an option from the dropdown or clicking a matching SVG shape highlights that element with a translucent green fill (`rgba(0,180,0,0.45)`).
