# Chinook: what the database stores, and one reader's reading of it

The pinned sample for Knowledge Inspector, a real, independently published SQLite file:

- **Source** (`ki open`): the tables, records, keys and references exactly as stored, from a private read-only capture.
- **A demo ontology** (`--reading examples/chinook/ossie`, then `/definitions`): Chinook as a record shop, in current Apache Ossie. Written for this repository to use everything the definition canvas can draw: a broader kind (`Person`), an item that only links two others (`InvoiceLine`; folding it onto its line is off for now), a link kept in its own table (`Playlist includes Track`), and one concept the database does not record (`RecordLabel`). It is JSON, so it needs nothing installed.
- **Its semantic model** (`examples/chinook/ossie/chinook.semantic_model.json`): the eleven tables with the keys and foreign keys the database declares, written out from its schema, and two metrics written for this example. The mapping names it.
- **A reading** (`ki open … --reading docs/format-test/chinook/ossie`): an Apache Ossie ontology and mapping, written for this repository, that names Chinook's artists, albums, tracks, playlists and invoices and says how each is made from rows. The database's author did not write it. Serving it does not make it true; it makes it inspectable against the rows it reads ([reading contract](../../docs/READING_CONTRACT.md)).
- **The structural page** (`/sqlite`, development only): `adapters/sqlite/server.py` reads the file by reference on every request.

## Dataset and licence

The data is the **Chinook Database**, v1.4.5:
- Project: <https://github.com/lerocha/chinook-database>
- Release: <https://github.com/lerocha/chinook-database/releases/tag/v1.4.5>
- Asset: `Chinook_Sqlite.sqlite`, 1,067,008 bytes.
- SHA-256, measured on download (not taken from upstream): `bdf635be69850bd3be09c9a2dbeef7ddfb80036bd3ef3381383cd03b61e4a61a`.
- Inspected with SQLite 3.51.1 (Python `sqlite3`).

Nothing from the dataset is committed here. `prepare.py` downloads the pinned asset, or verifies a copy you already have.

> Chinook Database — Copyright (c) 2008-2024 Luis Rocha
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## What the file contains

These facts were read from the artifact, not from documentation:
- **Objects:** 11 tables and **no views**. Upstream Chinook defines none; the view used later in this demo is added to a separate copy.
- **Rows:**

  | Table | Rows | Table | Rows |
  |---|---|---|---|
  | Album | 347 | InvoiceLine | 2,240 |
  | Artist | 275 | MediaType | 5 |
  | Customer | 59 | Playlist | 18 |
  | Employee | 8 | PlaylistTrack | 8,715 |
  | Genre | 25 | Track | 3,503 |
  | Invoice | 412 | | |

- **Primary keys:** each table has a single integer key, except `PlaylistTrack`, whose key is the composite `(PlaylistId, TrackId)`.
- **Foreign keys:**
  - `Album.ArtistId → Artist`
  - `Track.AlbumId → Album`, `Track.MediaTypeId → MediaType`, `Track.GenreId → Genre`
  - `InvoiceLine.InvoiceId → Invoice`, `InvoiceLine.TrackId → Track`
  - `Invoice.CustomerId → Customer`
  - `Customer.SupportRepId → Employee`, `Employee.ReportsTo → Employee`
  - `PlaylistTrack.PlaylistId → Playlist`, `PlaylistTrack.TrackId → Track`
  - None of these references is orphaned.
- **Values worth watching:**
  - `Track.Composer` is null in 978 rows.
  - Prices (`NUMERIC(10,2)`) are stored as SQLite REAL, for example `0.99`.
  - Every `InvoiceLine.Quantity` is `1`.
  - Names keep their spelling, for example `Antônio Carlos Jobim`.
  - 199 track names repeat, so a name is a label and never an identity.

## Prepare and verify

From the repository root, with Python 3 and Node (`npm ci` done once):

```bash
python3 examples/chinook/prepare.py                 # download v1.4.5, verify SHA-256
# or, offline, with a copy you already have:
python3 examples/chinook/prepare.py --from ~/Downloads/Chinook_Sqlite.sqlite

python3 examples/chinook/prepare.py --view-copy     # optional: the view working copy
python3 examples/chinook/prepare.py --verify        # any time: hash, size, mtime, sidecars
```

- Files land in `examples/chinook/data/`, which is gitignored.
- A file whose SHA-256 is not the pinned one is refused.
- The prepared upstream file is made read-only on disk (mode 0444). `--from` only reads your file: it is verified, then copied byte-for-byte.
- `--verify` prints the SHA-256, size, modification time (ns) and any `-journal`, `-wal` or `-shm` sidecars. Run it before and after a demo; both must be identical.

## Run

```bash
ki open examples/chinook/data/Chinook_Sqlite.sqlite
ki open examples/chinook/data/Chinook_Sqlite.sqlite --reading docs/format-test/chinook/ossie   # with the reading (needs PyYAML)
```

From a checkout without the wheel, `python3 bin/ki open …` does the same once the frontend is built (see [Build and develop](../../docs/BUILD_AND_DEVELOPMENT.md)).

With the reading, switch the tables dock to `chinook_reading`: 275 artists, 347 albums, 3,503 tracks, 18 playlists, 412 invoices, 2,240 invoice lines and 8 employees. Open Album 1: "this is titled For Those About To Rock We Salute You", "this is listed under AC/DC"; AC/DC has two albums listed under it, each read from its `Album` row, and the `Artist` row says it is AC/DC in the reading.

## The structural page

```bash
python3 adapters/sqlite/server.py --db examples/chinook/data/Chinook_Sqlite.sqlite
VITE_SQLITE_TARGET=http://127.0.0.1:8139 npm run dev     # then open http://127.0.0.1:5173/sqlite
```

The structural adapter opens the file read-only for every request, so it always shows the file as it is now. The SHA-256 in its header was taken once, at startup. Expected:

1. **Header:** `Chinook_Sqlite.sqlite`, `SHA-256 bdf635be6985…`, `11 tables · 0 views`. Album opens first: primary key `AlbumId`, foreign key `ArtistId → Artist (ArtistId)`, and "Record keys verified for structural navigation. Row order: declared key."
2. **Track:** three foreign keys (`MediaTypeId`, `GenreId`, `AlbumId`). Row 2, *Balls to the Wall*, shows `Composer` as `NULL`, and `UnitPrice` `0.99`, as stored.
3. **PlaylistTrack** (the joining table): primary key `PlaylistId + TrackId`, verified, so its rows page in key order: `1–50 of 8715`.
4. **InvoiceLine:** two foreign keys. **Next** shows `51–100 of 2240`.
5. **A foreign-key link,** such as `TrackId → Track (TrackId)`, opens the **table** at its first row. Its tooltip says so: "table-level; does not follow to the referenced record".

## Optional — a SQL view, in a copy

`views/invoice_line_customer.sql` is a view written for this demo, reviewed as source text:
- **What it does:** an inner join of each `InvoiceLine` to its `Invoice` on the declared foreign key, exposing the invoice's recorded `CustomerId` beside the line's references.
- **What it doesn't do:** no filtering, no aggregation, no computed values.
- **Disclosure:** the statement itself carries "NOT part of upstream Chinook", so SQLite stores that disclosure with the view.

`prepare.py --view-copy` applies it to `data/Chinook_Sqlite.with-view.sqlite`, a separate file with its own SHA-256 (`58997c8b6c08…` with SQLite 3.51.1; measured, not guaranteed across SQLite versions). It then re-checks that the upstream file is unchanged. **The copy is not the upstream artifact,** and its capture digest differs.

Opened with `ki open`, the view `InvoiceLineCustomer` is listed with the tables and its rows can be read, but it is table-only: a view has no stored key, so its rows are not records and nothing links to them.

## Tests

```bash
python3 examples/chinook/test_chinook.py      # the pinned file, the view copy and the structural adapter
python3 -m unittest adapters.reading.test_reading -v   # includes the reading's conformance items over Chinook
```

- Both skip what needs the prepared files until `prepare.py --view-copy` has run.
- They check that the prepared files' SHA-256, modification time and sidecar set are unchanged after being read.
- The Source browser suite (`npx playwright test -c playwright.source.config.ts`) uses the same files.

## Files

- `prepare.py`: pinned download or local verification, `--verify`, `--view-copy`.
- `views/invoice_line_customer.sql`: the view variant.
- `test_chinook.py`: checks of the files and the structural adapter.
- `data/`: prepared files (gitignored).
- The reading lives with the format test: `docs/format-test/chinook/ossie/`.
