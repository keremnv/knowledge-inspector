import { IconPreview } from "./panels/IconPreview";
import { SQLiteTablesPage } from "./sqlite/SQLiteTablesPage";
import { SourceWorkspace } from "./source/SourceWorkspace";
import { inspectorEntry } from "./entry";
import { DefinitionsPage } from "./ontology/DefinitionsPage";
import { ControlsGallery } from "./ui/ControlsGallery";

export default function App() {
  const entry = inspectorEntry(window.location.pathname);
  if (entry === "icons") return <IconPreview />;
  if (entry === "controls") return <ControlsGallery />;
  if (entry === "definitions") return <DefinitionsPage />;
  if (entry === "sqlite") return <SQLiteTablesPage />;
  return <SourceWorkspace />;
}
