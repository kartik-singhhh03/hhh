import { useEffect, useRef } from "react";

/** Calls `onClose` when someone presses or moves the focus outside of `root` while it is open. */
export function useOutsideClose(root, open, onClose) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open) return undefined;
    const check = (event) => {
      if (!root.current?.contains(event.target)) latest.current();
    };
    document.addEventListener("pointerdown", check);
    document.addEventListener("focusin", check);
    return () => {
      document.removeEventListener("pointerdown", check);
      document.removeEventListener("focusin", check);
    };
  }, [root, open]);
}
