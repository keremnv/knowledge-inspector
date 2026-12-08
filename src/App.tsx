import "./world/worldStyles";
import { IconPreview } from "./world/IconPreview";
import { SQLiteTablesPage } from "./sqlite/SQLiteTablesPage";
import { SourceWorkspace } from "./source/SourceWorkspace";
import { inspectorEntry } from "./entry";
import { ControlsGallery } from "./ui/ControlsGallery";

export default function App() {
  const entry = inspectorEntry(window.location.pathname);
  if (entry === "icons") return <IconPreview />;
  if (entry === "controls") return <ControlsGallery />;
  if (entry === "sqlite") return <SQLiteTablesPage />;
  return <SourceWorkspace />;
}
