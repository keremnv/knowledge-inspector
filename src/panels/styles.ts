/**
 * The World page's stylesheets, in the order it loaded them. The World page
 * is gone (roadmap item 15), but it was imported on every page, so the Source
 * workspace grew to rely on its rules (`page.css` and `canvas.css` style shared
 * table and canvas classes) and on their place in the cascade. Imported once,
 * first, from App. The rules nothing used were dropped on 2026-12-22; sorting
 * the rest into Source's own sheets is still to do (roadmap item 10).
 */
import "./overlayChrome";
import "../styles/selectionAnts.css";
import "./tableChrome";
import "./Overlay";
import "./ReaderChrome";
import "./ReaderDisclosure";
import "./Instrument";
import "../styles/Swap";
import "./Resize";
import "../styles/presence.css";
import "./page.css";
import "./shell.css";
import "./finder.css";
import "./reader.css";
import "../canvas/canvas.css";
import "./Overlay.css";
import "./overlayChrome.css";
