import { useEffect } from "react";
import { appIconUrl } from "./appIcon";
import { useBrowserTheme } from "../styles/useBrowserTheme";

export function useAppIcon(worldId: string | undefined) {
  const mode = useBrowserTheme();
  useEffect(() => {
    const icon = document.createElement("link");
    icon.rel = "icon";
    icon.type = "image/svg+xml";
    icon.href = appIconUrl(worldId ?? "world", mode);
    document.head.appendChild(icon);
    return () => icon.remove();
  }, [worldId, mode]);
}
