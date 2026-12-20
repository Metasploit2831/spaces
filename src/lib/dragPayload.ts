import { DraftPayload } from "../types/space";

export const SPACES_MIME = "application/x-spaces-card";

export function setSpacesPayload(dataTransfer: DataTransfer, payload: DraftPayload) {
  dataTransfer.effectAllowed = "copy";
  dataTransfer.setData(SPACES_MIME, JSON.stringify(payload));
  if (payload.content) dataTransfer.setData("text/plain", payload.content);
  if (payload.url) dataTransfer.setData("text/uri-list", payload.url);
}

export function payloadFromUrl(value: string): DraftPayload {
  const url = value.trim();
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return { type: "text", content: url };
    if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(parsed.pathname)) return { type: "video", src: url, url, content: url };
    if (/^(www\.|m\.)?youtube\.com$|^youtu\.be$|^(www\.|player\.)?vimeo\.com$/i.test(parsed.hostname)) {
      const id = parsed.hostname === "youtu.be" ? parsed.pathname.split("/")[1] : parsed.searchParams.get("v") || parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
      return { type: "video", url, content: url, thumbnail: id && /^[\w-]{11}$/.test(id) ? "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg" : undefined };
    }
    if (/^(www\.|mobile\.)?(x|twitter)\.com$/i.test(parsed.hostname) && /\/status\/\d+/.test(parsed.pathname)) return { type: "video", url, content: "X post / video reference" };
    if (/(^|\.)instagram\.com$/i.test(parsed.hostname) && /^\/(reel|reels|tv)\//.test(parsed.pathname) ||
        /(^|\.)(tiktok\.com|dailymotion\.com|twitch\.tv|loom\.com|wistia\.com)$/i.test(parsed.hostname)) return { type: "video", url, content: url };
    return { type: "link", url, content: url };
  } catch { return { type: "text", content: url }; }
}

export function parseSpacesPayload(dataTransfer: DataTransfer): DraftPayload | null {
  const custom = dataTransfer.getData(SPACES_MIME);
  if (custom) {
    try {
      const payload = JSON.parse(custom) as DraftPayload;
      if (payload.url && (payload.type === "link" || payload.type === "video")) {
        const detected = payloadFromUrl(payload.url);
        if (detected.type === "video") return { ...payload, ...detected, content: payload.content || detected.content, thumbnail: payload.thumbnail || detected.thumbnail, src: detected.src || (payload.src?.startsWith("blob:") ? undefined : payload.src) };
      }
      return payload;
    } catch {
      return null;
    }
  }

  const uri = dataTransfer.getData("text/uri-list");
  if (uri) return payloadFromUrl(uri.split(/\r?\n/).find(line => line && !line.startsWith("#")) || "");

  const text = dataTransfer.getData("text/plain");
  if (text) {
    const maybeUrl = /^https?:\/\//i.test(text.trim());
    return maybeUrl ? payloadFromUrl(text) : { type: "text", content: text };
  }

  return null;
}
