import { useCallback, useRef, useState } from "react";
import { useUpload } from "@workspace/object-storage-web";
import { UploadCloud, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { sortByDetectedNumericOrder } from "@/lib/filename-order";

const IMAGE_MIME_RE = /^image\/(png|jpe?g|gif|webp)$/i;
const VIDEO_MIME_RE = /^video\/(mp4|webm|quicktime|x-quicktime|mov)$/i;

export interface UploadedImage {
  objectPath: string;
  originalName: string;
  contentType: string;
}

interface FrameDropZoneProps {
  onImagesUploaded: (images: UploadedImage[]) => void;
  onVideoSelected: (file: File) => void;
  basePath: string;
}

interface InFlight {
  id: string;
  name: string;
  progress: number;
  error?: string;
}

function isImage(file: File) {
  return IMAGE_MIME_RE.test(file.type) || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
}
function isVideo(file: File) {
  return VIDEO_MIME_RE.test(file.type) || /\.(mp4|webm|mov|qt)$/i.test(file.name);
}

export function FrameDropZone({ onImagesUploaded, onVideoSelected, basePath }: FrameDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [inFlight, setInFlight] = useState<InFlight[]>([]);
  const { uploadFile } = useUpload({ basePath: `${basePath}/api/storage` });

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      const images: File[] = [];
      const videos: File[] = [];
      const rejected: string[] = [];
      for (const f of files) {
        if (isImage(f)) images.push(f);
        else if (isVideo(f)) videos.push(f);
        else rejected.push(f.name);
      }
      if (rejected.length > 0) {
        toast.error(`Skipped unsupported files: ${rejected.join(", ")}`);
      }

      for (const v of videos) onVideoSelected(v);

      if (images.length === 0) return;

      const ordered = sortByDetectedNumericOrder(images.map((f) => ({ name: f.name, file: f })));
      const sortedFiles = ordered.map((o) => o.file);

      const tracked: InFlight[] = sortedFiles.map((f) => ({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
        name: f.name,
        progress: 0,
      }));
      setInFlight((prev) => [...prev, ...tracked]);

      const results: (UploadedImage | null)[] = await Promise.all(
        sortedFiles.map(async (f, i) => {
          const id = tracked[i].id;
          try {
            setInFlight((prev) =>
              prev.map((p) => (p.id === id ? { ...p, progress: 10 } : p)),
            );
            const res = await uploadFile(f);
            if (!res) {
              setInFlight((prev) =>
                prev.map((p) => (p.id === id ? { ...p, error: "Upload failed" } : p)),
              );
              toast.error(`Failed to upload ${f.name}`);
              return null;
            }
            setInFlight((prev) =>
              prev.map((p) => (p.id === id ? { ...p, progress: 100 } : p)),
            );
            return {
              objectPath: res.objectPath,
              originalName: f.name,
              contentType: f.type || "application/octet-stream",
            };
          } catch (err) {
            setInFlight((prev) =>
              prev.map((p) => (p.id === id ? { ...p, error: "Upload failed" } : p)),
            );
            toast.error(`Failed to upload ${f.name}`);
            return null;
          }
        }),
      );

      // remove finished ones after a short delay so the user sees completion
      setTimeout(() => {
        setInFlight((prev) => prev.filter((p) => !tracked.some((t) => t.id === p.id) || p.error));
      }, 800);

      const ok = results.filter((r): r is UploadedImage => r !== null);
      if (ok.length > 0) onImagesUploaded(ok);
    },
    [onImagesUploaded, onVideoSelected, uploadFile],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      void handleFiles(files);
    },
    [handleFiles],
  );

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  return (
    <div className="space-y-3">
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        data-testid="frame-drop-zone"
        className={`flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-8 cursor-pointer transition-colors ${
          dragActive
            ? "border-primary bg-primary/10"
            : "border-muted-foreground/30 bg-muted/20 hover:bg-muted/40"
        }`}
      >
        <UploadCloud className="h-10 w-10 text-primary" />
        <div className="text-center">
          <div className="font-fredoka text-xl font-bold">Drop images or videos here</div>
          <div className="text-sm text-muted-foreground mt-1">
            or click to browse — multiple files supported (png, jpg, gif, webp, mp4, webm, mov)
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime,.mov"
          className="hidden"
          data-testid="frame-drop-zone-input"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            void handleFiles(files);
            e.target.value = "";
          }}
        />
      </div>

      {inFlight.length > 0 && (
        <div className="space-y-1.5" data-testid="upload-progress-list">
          {inFlight.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-2 text-sm bg-muted/40 rounded-md px-3 py-1.5"
            >
              {f.error ? (
                <X className="h-4 w-4 text-destructive" />
              ) : f.progress >= 100 ? (
                <span className="h-4 w-4 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px]">
                  ✓
                </span>
              ) : (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              )}
              <span className="truncate flex-1">{f.name}</span>
              <span className="text-xs text-muted-foreground">
                {f.error ? f.error : f.progress >= 100 ? "Done" : `${f.progress}%`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
