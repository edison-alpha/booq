"use client";

import { useEffect, useState } from "react";
import { IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Skeleton } from "@/components/loading/skeleton";
import { FullModal } from "@/components/modal/full-modal";
import { Select } from "@/components/select/select";
import { MEDIA_SIZES, pxOf, useMediaSize, type MediaSize } from "@/lib/media-size";

export type ViewFile = {
  id: string;
  name: string;
  url: string | null;
  mime?: string | null;
  kind?: string;
  size?: string;
};

export type FileType = "image" | "video" | "audio" | "pdf" | "text" | "other";

const TEXT_EXT = ["txt", "md", "csv", "json", "log", "html", "xml", "yml", "yaml", "srt", "vtt"];

/** What a file is, from its type and its name. Uploads from browsers often have an empty or generic type. */
export function fileType(f: Pick<ViewFile, "name" | "mime">): FileType {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = f.mime ?? "";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext))
    return "image";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg"].includes(ext)) return "audio";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime.startsWith("text/") || mime === "application/json" || TEXT_EXT.includes(ext))
    return "text";
  return "other";
}

function TextBody({ url }: { url: string }) {
  const [state, setState] = useState<{ text?: string; error?: string }>({});
  useEffect(() => {
    let live = true;
    setState({});
    fetch(url)
      .then((r) =>
        r.ok ? r.text() : Promise.reject(new Error(`The file could not be read (${r.status}).`)),
      )
      .then(
        (t) =>
          live &&
          setState({
            text:
              t.length > 300_000
                ? `${t.slice(0, 300_000)}\n\n... shortened, download the file for the rest.`
                : t,
          }),
      )
      .catch((e: Error) => live && setState({ error: e.message }));
    return () => {
      live = false;
    };
  }, [url]);
  if (state.error) return <p className="m-auto text-[13px] text-red">{state.error}</p>;
  if (state.text === undefined) return <Skeleton className="m-6 h-64 w-full" />;
  return (
    <pre className="m-0 h-full w-full overflow-auto whitespace-pre-wrap break-words p-6 font-mono text-[13px] leading-relaxed text-t2">
      {state.text}
    </pre>
  );
}

function Body({ f }: { f: ViewFile }) {
  const type = fileType(f);
  const [imageSize] = useMediaSize("image");
  const [videoSize] = useMediaSize("video");
  if (!f.url)
    return (
      <p className="m-auto text-[13px] text-t3">
        This file is not stored in booq, so there is nothing to show.
      </p>
    );
  if (type === "image")
    return (
      <div className="flex size-full overflow-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={f.url}
          alt={f.name}
          style={{
            width: pxOf("image", imageSize),
            maxWidth: imageSize === "full" ? "none" : "100%",
          }}
          className={
            imageSize === "fit"
              ? "m-auto max-h-full max-w-full object-contain p-4"
              : "m-auto h-auto shrink-0 p-4"
          }
        />
      </div>
    );
  if (type === "video")
    return (
      <video
        key={f.id}
        src={f.url}
        controls
        autoPlay
        playsInline
        style={{ width: pxOf("video", videoSize), maxWidth: "100%" }}
        className="m-auto max-h-full bg-black"
      />
    );
  if (type === "audio")
    return (
      <div className="m-auto flex w-[min(520px,90%)] flex-col items-center gap-4">
        <Icon
          name="music"
          size={48}
          className="text-t3"
        />
        <audio
          key={f.id}
          src={f.url}
          controls
          autoPlay
          className="w-full"
        />
      </div>
    );
  if (type === "pdf")
    return (
      <iframe
        key={f.id}
        src={f.url}
        title={f.name}
        className="size-full border-0 bg-white"
      />
    );
  if (type === "text")
    return (
      <TextBody
        key={f.id}
        url={f.url}
      />
    );
  return (
    <div className="m-auto flex flex-col items-center gap-2 text-center">
      <Icon
        name="doc"
        size={48}
        className="text-t3"
      />
      <b className="text-[15px]">{f.name}</b>
      <span className="text-[13px] text-t3">
        This type of file cannot be previewed. Download it to open it.
      </span>
    </div>
  );
}

/** Picks how big a picture or a video is shown. The choice is kept for next time. */
function SizeSelect({ type }: { type: "image" | "video" }) {
  const [size, setSize] = useMediaSize(type);
  return (
    <Select<MediaSize>
      variant="ghost"
      label={type === "image" ? "Picture size" : "Video size"}
      align="end"
      value={size}
      onChange={setSize}
      options={MEDIA_SIZES[type].map((c) => ({ value: c.value, label: c.label }))}
    />
  );
}

/** Full-screen viewer for any stored file, with previous and next when it is opened from a list. */
export function FileViewer({
  files,
  index,
  onIndex,
  onDownload,
}: {
  files: ViewFile[];
  index: number | null;
  onIndex: (i: number | null) => void;
  onDownload?: (f: ViewFile) => void;
}) {
  const f = index === null ? null : (files[index] ?? null);
  useEffect(() => {
    if (index === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && index < files.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, files.length, onIndex]);
  return (
    <FullModal
      open={!!f}
      onOpenChange={(o) => !o && onIndex(null)}
      z={200}
      title={
        f && (
          <>
            <span className="truncate">{f.name}</span>
            {f.size && <span className="shrink-0 text-xs font-normal text-t3">{f.size}</span>}
          </>
        )
      }
      actions={
        f && (
          <>
            {files.length > 1 && index !== null && (
              <>
                <span className="px-1 text-xs text-t3">
                  {index + 1} / {files.length}
                </span>
                <IconButton
                  icon="chevronLeft"
                  label="Previous file"
                  tone="plain"
                  small
                  disabled={index === 0}
                  onClick={() => onIndex(index - 1)}
                />
                <IconButton
                  icon="chevronRight"
                  label="Next file"
                  tone="plain"
                  small
                  disabled={index === files.length - 1}
                  onClick={() => onIndex(index + 1)}
                />
              </>
            )}
            {(fileType(f) === "image" || fileType(f) === "video") && (
              <SizeSelect type={fileType(f) as "image" | "video"} />
            )}
            {onDownload && f.url && (
              <IconButton
                icon="download"
                label="Download"
                tone="plain"
                small
                onClick={() => onDownload(f)}
              />
            )}
          </>
        )
      }
    >
      {f && (
        <div className="flex min-h-0 min-w-0 flex-1 items-stretch overflow-hidden bg-black/30">
          <Body f={f} />
        </div>
      )}
    </FullModal>
  );
}
