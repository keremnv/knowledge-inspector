/**
 * The World page's stylesheets, in the order it loaded them. The World page
 * is gone (roadmap item 15), but it was imported on every page, so the Source
 * workspace grew to rely on its rules (`WorldPage.css`, `WorldCanvas.css` and
 * `ProblemNotice.css` style shared table, canvas and notice classes) and on
 * their place in the cascade. Imported once, first, from App; item 10 sorts
 * the rules Source uses into its own sheets and drops the rest.
 */
import "./overlayChrome";
import "./ProblemNotice.css";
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
