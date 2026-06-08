"use client";

import { useEffect } from "react";

export default function ProtectMedia() {
  useEffect(() => {
    const blockContext = (e: MouseEvent) => {
      if (e.target instanceof HTMLImageElement || e.target instanceof HTMLVideoElement) {
        e.preventDefault();
      }
    };

    const blockDrag = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement || e.target instanceof HTMLVideoElement) {
        e.preventDefault();
      }
    };

    const blockKeys = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey && ["s", "S", "u", "U"].includes(e.key)) ||
        (e.ctrlKey && e.shiftKey && ["I", "i", "C", "c", "J", "j"].includes(e.key)) ||
        e.key === "F12" ||
        e.key === "PrintScreen"
      ) {
        e.preventDefault();
      }
    };

    // iOS: block long-press save on images
    const blockTouchHold = (e: TouchEvent) => {
      if (e.target instanceof HTMLImageElement || e.target instanceof HTMLVideoElement) {
        e.preventDefault();
      }
    };

    document.addEventListener("contextmenu", blockContext);
    document.addEventListener("dragstart", blockDrag);
    document.addEventListener("keydown", blockKeys);
    document.addEventListener("touchstart", blockTouchHold, { passive: false });

    return () => {
      document.removeEventListener("contextmenu", blockContext);
      document.removeEventListener("dragstart", blockDrag);
      document.removeEventListener("keydown", blockKeys);
      document.removeEventListener("touchstart", blockTouchHold);
    };
  }, []);

  return null;
}
