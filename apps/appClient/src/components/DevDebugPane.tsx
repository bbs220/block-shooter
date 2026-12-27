import { useEffect } from "react";
import { getSharedPane } from "../hooks/useTweakPane";

const DevDebugPane = () => {
  useEffect(() => {
    const pane = getSharedPane();
    if (!pane) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === "h") {
        pane.hidden = !pane.hidden;
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return null;
};

export default DevDebugPane;
