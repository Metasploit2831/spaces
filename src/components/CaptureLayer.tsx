import { useEffect, useState } from "react";
import { CaptureButton } from "./CaptureButton";
import { CapturePill } from "./CapturePill";
import { DraftPayload } from "../types/space";

type HoverCapture = {
  video?: HTMLVideoElement;
  x: number;
  y: number;
  payload: DraftPayload;
};

export function CaptureLayer() {
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  const [hoverCapture, setHoverCapture] = useState<HoverCapture | null>(null);

  useEffect(() => {
    const handleMouseUp = () => {
      setTimeout(() => {
        const active = window.getSelection();
        const text = active?.toString().trim();
        if (!active || !text || active.rangeCount === 0) {
          setSelection(null);
          return;
        }
        const rect = active.getRangeAt(0).getBoundingClientRect();
        setSelection({
          text,
          x: Math.min(window.innerWidth - 170, rect.left + rect.width / 2 - 70),
          y: Math.max(12, rect.top - 46),
        });
      }, 0);
    };

    const handleMouseOver = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("[data-spaces-root]")) return;
      // Players often cover the actual video with custom controls. Hit-test
      // the rendered video rectangle instead of relying on event.target.
      const inside = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return rect.width >= 48 && rect.height >= 32 &&
          event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
      };
      const video = target.closest("video") || Array.from(document.querySelectorAll("video")).find(inside);
      const frame = target.closest("iframe") as HTMLIFrameElement | null;
      const embedded = frame && /youtube(?:-nocookie)?\.com\/embed|player\.vimeo\.com\/video|dailymotion\.com\/embed|twitch\.tv\/|instagram\.com\/.*embed/i.test(frame.src) ? frame : null;
      if (video || embedded) {
        const rect = (video || embedded)!.getBoundingClientRect();
        const article = target.closest("article") || video?.closest("article");
        const post = article?.querySelector('a[href*="/status/"] time')?.closest("a") as HTMLAnchorElement | null;
        const permalink = post || article?.querySelector<HTMLAnchorElement>('a[href*="/status/"], a[href*="/reel/"], a[href*="/p/"], a[href*="/video/"]');
        const preview = article?.querySelector<HTMLImageElement>('img[src*="video_thumb"], img[src*="ext_tw_video_thumb"], img[src*="amplify_video_thumb"]');
        const raw = video?.currentSrc || video?.src || "";
        const src = /^https?:\/\//i.test(raw) && !/\.(m3u8|mpd)(?:$|\?)/i.test(raw) ? raw : undefined;
        const url = permalink?.href || embedded?.src || location.href;
        setHoverCapture({
          x: Math.max(8, Math.min(rect.left + 8, window.innerWidth - 40)),
          y: Math.max(8, Math.min(rect.top + 8, window.innerHeight - 40)),
          video: video instanceof HTMLVideoElement ? video : undefined,
          payload: { type: "video", src, url, thumbnail: (video instanceof HTMLVideoElement ? video.poster : "") || preview?.currentSrc || preview?.src || undefined, content: article?.querySelector('[data-testid="tweetText"]')?.textContent || video?.getAttribute("aria-label") || document.title || "Captured video" },
        });
        return;
      }
      const image = target.closest("img") as HTMLImageElement | null;
      const media = target.closest("video,audio") as HTMLMediaElement | null;
      const link = target.closest("a") as HTMLAnchorElement | null;

      if (image) {
        const rect = image.getBoundingClientRect();
        setHoverCapture({
          x: rect.right - 22,
          y: rect.top + 10,
          payload: {
            type: "image",
            src: image.currentSrc || image.src,
            content: image.alt || "Captured image",
          },
        });
        return;
      }

      if (media) {
        const rect = media.getBoundingClientRect();
        setHoverCapture({
          x: rect.right - 22,
          y: rect.top + 10,
          payload: {
            type: media.tagName.toLowerCase() === "audio" ? "audio" : "video",
            src: (media.currentSrc || media.getAttribute("src") || "").startsWith("blob:") ? undefined : media.currentSrc || media.getAttribute("src") || undefined,
            url: window.location.href,
            content: document.title,
          },
        });
        return;
      }

      if (link?.href) {
        const rect = link.getBoundingClientRect();
        setHoverCapture({
          x: Math.min(window.innerWidth - 44, rect.right + 8),
          y: rect.top - 2,
          payload: {
            type: /\.(mp4|mov|webm)$/i.test(link.href) ? "video" : /\.(mp3|wav|m4a)$/i.test(link.href) ? "audio" : "link",
            url: link.href,
            content: link.textContent?.trim() || link.href,
          },
        });
      }
    };

    const clearHover = () => setHoverCapture(null);
    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("mouseover", handleMouseOver, true);
    document.addEventListener("scroll", clearHover, true);
    return () => {
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("scroll", clearHover, true);
    };
  }, []);

  return (
    <>
      {selection ? <CapturePill {...selection} /> : null}
      {hoverCapture ? <CaptureButton {...hoverCapture} /> : null}
    </>
  );
}
