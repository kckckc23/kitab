"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { PhotoButton } from "@/components/PhotoButton";
import type { Message } from "@/lib/i18n";

type Props = { onPick: (file: File) => void; onClose: () => void };

function cameraError(e: unknown): Message {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError") return "Kitab can’t use the camera. Allow it in your browser’s site settings, or upload a photo.";
  if (name === "NotFoundError") return "No camera was found on this device. Upload a photo instead.";
  return "Something went wrong. Try again.";
}

/** Takes a photo of a page with the device's camera. */
export function CameraDialog({ onPick, onClose }: Props) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Message | null>(null);

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | null = null;
    dialog.current?.showModal();
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 2560 }, height: { ideal: 1440 } } })
      .then((camera) => {
        stream = camera;
        if (closed) camera.getTracks().forEach((t) => t.stop());
        else if (video.current) video.current.srcObject = camera;
      })
      .catch((e: unknown) => { if (!closed) setError(cameraError(e)); });
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function takePhoto() {
    const frame = video.current;
    if (!frame) return;
    const canvas = document.createElement("canvas");
    canvas.width = frame.videoWidth;
    canvas.height = frame.videoHeight;
    canvas.getContext("2d")?.drawImage(frame, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) { setError("Something went wrong. Try again."); return; }
      onClose();
      onPick(new File([blob], `page-${Date.now()}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  }

  return (
    <dialog ref={dialog} className="language-dialog camera-dialog" aria-labelledby="camera-title" onClose={onClose}>
      <div className="language-body">
        <header>
          <h2 id="camera-title">{t("Hold the page up to the camera")}</h2>
          <button type="button" className="text-button" onClick={() => dialog.current?.close()}>{t("Close")}</button>
        </header>
        {error ? <p className="correction" role="alert">{t(error)}</p> : (
          <div className="camera-view">
            <video ref={video} autoPlay playsInline muted aria-label={t("Hold the page up to the camera")} onLoadedMetadata={() => setReady(true)} />
            <span className="viewfinder" aria-hidden="true" />
          </div>
        )}
        <div className="actions">
          {error ? null : <button type="button" className="button" disabled={!ready} onClick={takePhoto}>{ready ? t("Take photo") : t("Starting camera…")}</button>}
          <PhotoButton source="library" className="button button-quiet" onPick={(file) => { onClose(); onPick(file); }}>{t("Upload a photo")}</PhotoButton>
        </div>
      </div>
    </dialog>
  );
}
