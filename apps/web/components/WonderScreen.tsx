"use client";

import BuzzMuteButton, { type BuzzMuteControl } from "./BuzzMuteButton";
import { useEffect, useRef, useState } from "react";

type CameraState = "idle" | "requesting" | "live" | "denied" | "unavailable";

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read the photo."));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.72);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the photo."));
    };
    image.src = url;
  });
}

function BuzzOrb() {
  return (
    <span className="wonder-orb" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M12 1.4c.35 3.7 1.55 5.35 5.1 6.6C13.55 9.25 12.35 10.9 12 14.6c-.35-3.7-1.55-5.35-5.1-6.6C10.45 6.75 11.65 5.1 12 1.4z" />
        <path d="M18.2 13.2c.18 1.5.7 2.15 2.1 2.6-1.4.45-1.92 1.1-2.1 2.6-.18-1.5-.7-2.15-2.1-2.6 1.4-.45 1.92-1.1 2.1-2.6z" />
      </svg>
    </span>
  );
}

export default function WonderScreen({
  photo,
  asking,
  askError,
  pill,
  placeLabel,
  buzzMute,
  onPhoto,
  onBack,
  onMemories,
  onAsk,
  onWander,
}: {
  photo: string | null;
  asking: boolean;
  askError: string | null;
  pill: string;
  placeLabel: string | null;
  buzzMute?: BuzzMuteControl;
  onPhoto: (dataUrl: string) => void;
  onBack: () => void;
  onMemories: () => void;
  onAsk: () => void;
  onWander: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState((current) => (current === "live" || current === "requesting" ? "idle" : current));
  }

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (cameraState !== "live" || !video || !stream) return;
    if (video.srcObject !== stream) video.srcObject = stream;
    void video.play().catch(() => {
      setCameraState("unavailable");
      setCameraError("Camera isn't available. Upload a photo instead.");
    });
  }, [cameraState]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  async function enableCamera() {
    if (cameraState === "requesting") return;
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unavailable");
      setCameraError("Camera isn't available on this device. Upload a photo instead.");
      return;
    }
    setCameraState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState("live");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotFoundError" || name === "NotReadableError" || name === "OverconstrainedError") {
        setCameraState("unavailable");
        setCameraError("No camera is available. Upload a photo instead.");
        return;
      }
      setCameraState("denied");
      setCameraError("Camera permission denied. Upload a photo instead.");
    }
  }

  function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCameraError("Camera isn't ready yet. Tap the shutter again, or upload a photo.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not capture a frame. Upload a photo instead.");
      return;
    }
    ctx.drawImage(video, 0, 0);
    onPhoto(canvas.toDataURL("image/jpeg", 0.72));
    setCameraError(null);
    stopCamera();
  }

  function onShutter() {
    if (cameraState === "live") {
      captureFrame();
      return;
    }
    void enableCamera();
  }

  const status =
    cameraError ||
    (cameraState === "requesting"
      ? "Asking for the camera…"
      : cameraState === "live"
        ? "Camera is on. Tap the shutter to capture."
        : !photo
          ? "Tap the shutter for the camera, or upload a photo."
          : null);

  const needsUpload = cameraState === "denied" || cameraState === "unavailable";

  const shutterLabel = cameraState === "live" ? "Capture photo" : "Turn on camera";

  return (
    <section className="wonder">
      <div className="wonder-view">
        <video ref={videoRef} className="wonder-media" playsInline muted autoPlay hidden={cameraState !== "live"} />
        {photo && cameraState !== "live" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={placeLabel ? `${placeLabel}, Chiang Mai` : "Photo you captured"}
            className="wonder-media"
          />
        ) : null}
      </div>
      <div className="wonder-top">
        <button type="button" className="wonder-back" aria-label="Back to the walk" onClick={onBack}>
          ‹
        </button>
        <div className="wonder-pill">{pill}</div>
        <button type="button" className="wonder-back" aria-label="Memories" onClick={onMemories}>
          ☆
        </button>
      </div>
      <div className="wonder-frame">
        {status ? <p className="wonder-status">{status}</p> : null}
        <span className="wonder-label">{placeLabel || "not identified yet"}</span>
      </div>
      <div className="wonder-controls">
        <div className="wonder-card">
          <div className="wonder-buzz">
            <BuzzOrb />
            <div className="flex-1">
              <strong>Wonder with Buzz</strong>
              <p>Curious about something?</p>
            </div>
            {buzzMute ? <BuzzMuteButton {...buzzMute} /> : null}
          </div>
          <button
            type="button"
            className="wonder-chip"
            disabled={!photo || asking}
            aria-describedby={!photo ? "wonder-photo-hint" : undefined}
            onClick={onAsk}
          >
            {asking ? "Asking Buzz…" : "What is this, and why is it here? ↗"}
          </button>
          {!photo ? (
            <p id="wonder-photo-hint" className="wonder-hint">
              Take or upload a photo first.
            </p>
          ) : null}
          {askError ? <p className="wonder-error">{askError}</p> : null}
        </div>
        <div className="wonder-shutter-row">
          {needsUpload ? (
            <button type="button" className="wonder-upload" onClick={() => fileRef.current?.click()}>
              Upload
            </button>
          ) : (
            <span aria-hidden />
          )}
          <button type="button" className="wonder-shutter" aria-label={shutterLabel} onClick={onShutter} />
          <span aria-hidden />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="wonder-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void compressImage(file)
              .then((dataUrl) => {
                onPhoto(dataUrl);
                setCameraError(null);
              })
              .catch((error: unknown) => {
                setCameraState("idle");
                setCameraError(error instanceof Error ? error.message : "Could not read the photo.");
              });
          }}
        />
      </div>
      <nav className="wander-nav" aria-label="Primary">
        <button type="button" onClick={onWander}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M3 18Q9 6 15 12T21 3M3 18l5 1M21 3l-1 5" />
          </svg>
          Wander
        </button>
        <button type="button" className="on">
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
          Wonder
        </button>
        <button type="button" onClick={onMemories}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 20S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 12-9 12Z" />
          </svg>
          Remember
        </button>
      </nav>
    </section>
  );
}
