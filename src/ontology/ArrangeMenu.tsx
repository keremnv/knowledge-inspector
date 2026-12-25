/**
 * The bar's `arrange`: pressed, what is here is laid out again as it was last,
 * and over it are the other ways (`layouts/`). What the one pointed at does, or
 * why it cannot be used now, is said over them.
 */
import { useState } from "react";
import { BarMenu } from "../panels/ShowMenu";
import type { Definitions } from "./definitions";
import { LAYOUTS, LAYOUT_SAYS, whyNot, type LayoutName } from "./layouts";
import type { WorkingSet } from "./workingSet";

export function ArrangeMenu({ definitions, set, onArrange }: { definitions: Definitions; set: WorkingSet; onArrange: (how: LayoutName) => void }) {
  const [at, setAt] = useState<LayoutName | null>(null);
  const said = at ?? set.how, refused = whyNot(definitions, set, said);
  // One that cannot be used any more, `rings` with nothing selected, gives way to the one there is always.
  const again = whyNot(definitions, set, set.how) ? "near" : set.how;
  return <BarMenu name="arrange" title="lay out what is here again" disabled={!!whyNot(definitions, set, again)} onPress={() => onArrange(again)}>
    <div className="instrument__group world-ways" role="group" aria-label="Ways to arrange" onMouseLeave={() => setAt(null)}>{LAYOUTS.map((how) => {
      const why = whyNot(definitions, set, how);
      // Not `disabled`: then it could not be pointed at, and would not say why.
      return <button type="button" key={how} className="world-show__filter" aria-pressed={how === set.how} aria-disabled={!!why || undefined} aria-describedby="arrange-says"
        onMouseEnter={() => setAt(how)} onFocus={() => setAt(how)} onClick={() => { if (!why) onArrange(how); }}><span className="world-show__name">{how}</span></button>;
    })}</div>
    <p className="world-show__note" id="arrange-says">{refused ? `${said}: ${refused}` : LAYOUT_SAYS[said]}</p>
  </BarMenu>;
}
