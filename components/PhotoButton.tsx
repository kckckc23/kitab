"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { CameraDialog } from "@/components/CameraDialog";

type Props = {
  /** "camera" takes a new photo. "library" picks one already on the device. */
  source: "camera" | "library";
  onPick: (file: File) => void;
  className?: string;
  children: ReactNode;
};

/**
 * Phones open their own camera app, which focuses best on small print. Computers ignore
 * `capture` and would show a file window, so there the webcam opens inside Kitab.
 */
export function PhotoButton({ source, onPick, className = "button", children }: Props) {
  const [cameraOpen, setCameraOpen] = useState(false);

  function onClick(e: MouseEvent) {
    const isPhone = window.matchMedia("(pointer: coarse)").matches;
    if (source === "library" || isPhone || !navigator.mediaDevices?.getUserMedia) return;
    e.preventDefault();
    setCameraOpen(true);
  }

  return (
    <>
      <label className={className}>
        <input
          type="file"
          accept="image/*"
          capture={source === "camera" ? "environment" : undefined}
          className="sr-only"
          onClick={onClick}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // lets the same photo be picked twice in a row
            if (file) onPick(file);
          }}
        />
        {children}
      </label>
      {cameraOpen ? <CameraDialog onPick={onPick} onClose={() => setCameraOpen(false)} /> : null}
    </>
  );
}
