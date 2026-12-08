/**
 * The pinned Chinook files for live specs: their paths, and whether
 * `prepare.py --view-copy` has been run here.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

export const DATA = "examples/chinook/data";
export const UPSTREAM = join(DATA, "Chinook_Sqlite.sqlite");
export const VIEW_COPY = join(DATA, "Chinook_Sqlite.with-view.sqlite");
export const UPSTREAM_SHA256 = "bdf635be69850bd3be09c9a2dbeef7ddfb80036bd3ef3381383cd03b61e4a61a";

/** Whether `prepare.py --view-copy` has been run here. */
export const prepared = () => existsSync(UPSTREAM) && existsSync(VIEW_COPY);
