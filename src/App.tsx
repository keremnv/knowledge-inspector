import { IconPreview } from "./panels/IconPreview";
import { SQLiteTablesPage } from "./sqlite/SQLiteTablesPage";
import { SourceWorkspace } from "./source/SourceWorkspace";
import { inspectorEntry } from "./entry";
import { DefinitionsPage } from "./ontology/DefinitionsPage";
import { usePath } from "./panels/PageLink";
import { ControlsGallery } from "./ui/ControlsGallery";

export default function App() {
  const entry = inspectorEntry(usePath());
  if (entry === "icons") return <IconPreview />;
  if (entry === "controls") return <ControlsGallery />;
  if (entry === "definitions") return <DefinitionsPage />;
  if (entry === "sqlite") return <SQLiteTablesPage />;
  return <SourceWorkspace />;
}
