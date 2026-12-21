# README screenshots

The [README](../README.md) images are unedited PNG captures of the installed
Source application. `canvas.png` and `table-reader.png` were recaptured on 2026-12-21 from `main` at `55033f2`; `schema.png` is the 2026-10-27 capture. They are not mockups.
The product source, CSS, data and rendered elements were not altered for capture.

## Capture and data

- Viewport and PNG size: 1440 × 900, device scale factor 1, browser zoom 100%.
- Appearance: dark, with light-mode versions of the canvas and table captures (`canvas-light.png`, `table-reader-light.png`, taken with the app's own light toggle). The README shows the light versions to readers whose system uses light mode. The schema uses the application’s own black focus palette.
- Build (21 Dec recapture): Node.js 22.23.5, Vite 7.3.6; `scripts/build_release.py` built the wheel.
- Installed runtime (21 Dec recapture): `ki 0.1.0` in a fresh virtual environment, launched from an empty directory with `--no-browser`; Python 3.13.18, SQLite 3.53.1, Chrome for Testing 158.0.8127.88 on Linux, driven by Playwright with ordinary clicks, typing and one canvas wheel zoom.
- The 27 Oct captures used Node.js 22.22.1, Python 3.13.12, SQLite 3.51.1 and Chrome 155.0.8059.39, with manual canvas arrangement at 1.5× canvas zoom.
- Data: the public Chinook v1.4.5 SQLite sample. See [dataset provenance and licensing](../examples/chinook/README.md#dataset-and-licence), including the upstream MIT notice.

The original database’s SHA-256, byte size, modification time and empty sidecar
list were identical before and after capture. Its SHA-256 is
`bdf635be69850bd3be09c9a2dbeef7ddfb80036bd3ef3381383cd03b61e4a61a`.
The temporary service was stopped and its private capture released afterwards.

## Reproduce the record investigation

Prepare Chinook and launch it using the [installation instructions](../README.md#installation-and-quickstart).
Name each table's records before opening them: press the naming column's name in the table's header and choose `name records by this`.

| Table | Naming column |
| --- | --- |
| Track | Name |
| Album | Title |
| Artist | Name |
| Genre | Name |

1. Search Track for `Evil Walks` and select TrackId 10.
2. Follow `AlbumId=1` to Album 1, “For Those About To Rock We Salute You”.
3. Follow the album’s `ArtistId=1` to Artist 1, AC/DC.
4. Search Track for `Inject The Venom` and select TrackId 8. Follow its `AlbumId=1` to the existing album.
5. Revisit each track and follow its `GenreId=1` to Genre 1, Rock.

This gives exactly five records and five displayed references. Neither a group
expansion nor inferred links are needed. Other declared references remain undrawn.

### Canvas

Close Tables and the Reader. The 21 Dec capture keeps the canvas's own
placement of the five records (no manual dragging) and applies one small canvas
zoom. Evil Walks, the last record opened, is the current record (dotted
outline). The album, its artist, both tracks and Rock are connected by the five
followed references, with no overlapping records or crossing connections.

The full album title is shortened inside its disc. Its complete name appears in
the README caption; the screenshot itself has not been relabeled.

### Table and Reader

Open Track, filter to `Evil Walks` and select TrackId 10. Keep both panels open,
with the recorded values and dotted foreign-key controls visible in the Reader.
The canvas keeps the same five records.

### Schema

Enter `schema`, enable `names` in its filter, and keep the table catalogue open.
Frame all 11 tables and 11 declared foreign keys. The image retains the schema’s
fixed ring, its crossing lines and small relationship captions. The README links
to the full-resolution original instead of enlarging or replacing those labels.

## Original PNGs

These files are byte-identical to the captures:

| File | Pixels | SHA-256 |
| --- | --- | --- |
| [canvas.png](images/readme/canvas.png) | 1440 × 900 | `010e346c80deacc7bfa43dc8a3d1e24d1b9cf693377460651fcc2c5524e59ced` |
| [table-reader.png](images/readme/table-reader.png) | 1440 × 900 | `7cbdb6d5accc9b3ae4bea5bc4f6cd2f5da9ba804622152cf43bdfcbb5c7b5d3f` |
| [canvas-light.png](images/readme/canvas-light.png) | 1440 × 900 | `2d86dd88d0f2edd6c95c685d5eb3d6da9e06b758a242cdefc9d6b089e548d28f` |
| [table-reader-light.png](images/readme/table-reader-light.png) | 1440 × 900 | `ec1bda8dc3c515d881e2f2e69ff3cba50f37adf5dd8df4a196f977058cdc0754` |
| [schema.png](images/readme/schema.png) | 1440 × 900 | `4f38d1fccb635fdc405147052c1a8db45af0a2101424e9af1ba754e52eda93df` |
