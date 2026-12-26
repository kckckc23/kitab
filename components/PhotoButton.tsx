"use client";

import type { ReactNode } from "react";

type Props = { onPick: (file: File) => void; className?: string; children: ReactNode };

/** A file input styled as a button. Phones offer both the camera and the photo library. */
export function PhotoButton({ onPick, className = "button", children }: Props) {
  return (
    <label className={className}>
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // lets the same photo be picked twice in a row
          if (file) onPick(file);
        }}
      />
      {children}
    </label>
  );
}
