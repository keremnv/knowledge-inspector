/**
 * The World page's stylesheets, in the order it loaded them. The World page
 * is gone (roadmap item 15), but it was imported on every page, so the Source
 * workspace grew to rely on its rules (`WorldPage.css`, `WorldCanvas.css` and
 * `ProblemNotice.css` style shared table, canvas and notice classes) and on
 * their place in the cascade. Imported once, first, from App; item 10 sorts
 * the rules Source uses into its own sheets and drops the rest.
 */
import "./worldOverlayChrome";
import "./ProblemNotice.css";
import "./SchemaCanvas";
import "./tableChrome";
import "./WorldOverlay";
import "./ReaderChrome";
import "./ReaderDisclosure";
import "./Instrument";
import "../styles/Swap";
import "./WorldResize";
import "../styles/presence.css";
import "./WorldPage.css";
import "./WorldShell.css";
import "./WorldFinder.css";
import "./WorldReader.css";
import "./WorldCanvas.css";
import "./WorldOverlay.css";
import "./worldOverlayChrome.css";
