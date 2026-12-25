/**
 * The bar's `arrange`: the ways to lay out what is here (`layouts/`), the one it
 * was last laid out by marked. Pressing one lays out, the marked one again too.
 * What the one pointed at does, or why it cannot be used now, is said over them.
 */
import { useState } from "react";
import { BarMenu } from "../panels/ShowMenu";
import type { Definitions } from "./definitions";
import { LAYOUTS, LAYOUT_SAYS, whyNot, type LayoutName } from "./layouts";
import type { WorkingSet } from "./workingSet";

export function ArrangeMenu({ definitions, set, onArrange }: { definitions: Definitions; set: WorkingSet; onArrange: (how: LayoutName) => void }) {
  const [at, setAt] = useState<LayoutName | null>(null);
  const said = at ?? set.how, refused = whyNot(definitions, set, said);
  return <BarMenu name="arrange">
    <div className="instrument__group world-ways" role="group" aria-label="Ways to arrange" onPointerLeave={() => setAt(null)}>{LAYOUTS.map((how) => {
      const why = whyNot(definitions, set, how);
      // Not `disabled`: then it could not be pointed at, and would not say why.
      return <button type="button" key={how} className="world-show__filter" aria-pressed={how === set.how} aria-disabled={!!why || undefined} aria-describedby="arrange-says"
        onPointerEnter={() => setAt(how)} onFocus={() => setAt(how)} onClick={() => { setAt(how); if (!why) onArrange(how); }}><span className="world-show__name">{how}</span></button>;
    })}</div>
    <p className="world-show__note" id="arrange-says">{refused ? `${said}: ${refused}` : LAYOUT_SAYS[said]}</p>
  </BarMenu>;
}
