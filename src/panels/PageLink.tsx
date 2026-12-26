import { useEffect, useState, type ReactNode } from "react";

/**
 * A link to another of the application's pages, which changes the page without
 * loading it again: a load would show the browser's own white in between. A
 * press meant for the browser (a new tab, a new window) is left to it.
 */
export function PageLink({ to, children }: { to: string; children: ReactNode }) {
  return <a href={to} onClick={(event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }}>{children}</a>;
}

/** The path of the page to show: the address, as links and the browser's own Back change it. */
export function usePath(): string {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const changed = () => setPath(window.location.pathname);
    window.addEventListener("popstate", changed);
    return () => window.removeEventListener("popstate", changed);
  }, []);
  return path;
}
