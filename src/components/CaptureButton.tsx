import { Plus } from "lucide-react";
import { setSpacesPayload } from "../lib/dragPayload";
import { getPageSource } from "../lib/sourceMetadata";
import { DraftPayload } from "../types/space";

type CaptureButtonProps = {
  x: number;
  y: number;
  payload: DraftPayload;
  video?: HTMLVideoElement;
};

export function CaptureButton({ x, y, payload, video }: CaptureButtonProps) {
  return (
    <button
      data-spaces-root
      draggable
      onDragStart={(event) => {
        event.stopPropagation();
        let thumbnail = payload.thumbnail;
        if (video && video.readyState >= 2 && video.videoWidth) {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = Math.min(480, video.videoWidth);
            canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
            canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbnail = canvas.toDataURL("image/jpeg", 0.75);
          } catch { /* Cross-origin media: retain poster or URL fallback. */ }
        }
        setSpacesPayload(event.dataTransfer, { ...payload, thumbnail, ...getPageSource() });
      }}
      className="fixed z-[2147483646] grid h-8 w-8 cursor-grab place-items-center rounded-md border border-zinc-800 bg-zinc-950 text-mint shadow-2xl transition hover:scale-105 active:cursor-grabbing"
      style={{ left: x, top: y }}
      title={payload.type === "video" ? "Drag video into Spaces" : "Add to Spaces"}
      aria-label={payload.type === "video" ? "Drag video into Spaces" : "Add to Spaces"}
    >
      <Plus size={16} />
    </button>
  );
}
