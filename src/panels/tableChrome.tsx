/**
 * The TABLES dock's subject chrome.
 *
 * World, the legacy Purpose frontier, and governed Obligations are subjects in
 * one panel, not parallel applications. The handle still says Tables; these
 * buttons say which read contract is open. A relation or derivation is a
 * subject you navigated to — named in the bar, not a third tab.
 */

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, Ref } from "react";
import { PanelClose } from "./panelChrome";
import { Button, Field } from "../ui/controls";
import { Data } from "../ui/Data";

export function TableHeader({ title, titleIsData = false, meta, subjects, actions, onClose, heading = false, className = "" }: {
  title?: string; titleIsData?: boolean; meta?: ReactNode; subjects?: ReactNode; actions?: ReactNode;
  onClose: () => void; heading?: boolean; className?: string;
}) {
  const said = titleIsData ? <Data>{title}</Data> : title;
  return <header className={`table__bar ${className}`}>
    {subjects}
    {title || meta ? <div className="table__said">
      {title && (heading ? <h2 tabIndex={-1} data-focus-subject title={title}>{said}</h2> : <b tabIndex={-1} data-focus-subject>{said}</b>)}
      {meta ? <span className="table__meta">{meta}</span> : null}
    </div> : null}
    <div className="table__actions">{actions}<PanelClose onClose={onClose} /></div>
  </header>;
}

/** The existing table-bar chip, for small actions outside the bar as well. */
export function TableAction({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Button className={`table__action ${className}`} {...props} />;
}

export function TableFooter({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className="table__foot" {...props}>{children}</div>;
}

/** Search is local to the table subject, independent of the global finder. */
export function TableSearch({ value, onChange, label, placeholder = label, inputRef, onClear = () => onChange(""), clearLabel = "clear search", clearable = Boolean(value), maxLength, children }: {
  value: string; onChange: (value: string) => void; label: string; placeholder?: string;
  maxLength?: number; inputRef?: Ref<HTMLInputElement>; onClear?: () => void; clearLabel?: string; clearable?: boolean;
  /** Deliberately submitted retrieval can supply its own action; World remains live. */
  children?: ReactNode;
}) {
  // The panel field (src/ui/controls.tsx): its clear sits inside it, at its
  // end, so it keeps its width while typing; actions beside it keep their place.
  return <div className="table__search">
    <Field inputRef={inputRef} maxLength={maxLength} type="search" label={label} placeholder={placeholder} value={value} onChange={onChange}
      onClear={onClear} clearLabel={clearLabel} clearable={clearable}
      onKeyDown={(event) => {
        if (event.key === "Escape" && clearable) {
          event.stopPropagation();
          onClear();
        }
      }} />
    {children}
  </div>;
}
