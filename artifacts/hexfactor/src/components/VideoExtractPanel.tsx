import { useEffect, useMemo, useRef, useState } from "react";
import { useUpload } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Loader2, X, Film } from "lucide-react";
import { toast } from "sonner";
import type { UploadedImage } from "./FrameDropZone";

interface VideoExtractPanelProps {
  file: File;
  basePath: string;
  onExtracted: (images: UploadedImage[]) => void;
  onCancel: () => void;
}

const MIN_FPS = 1;
const MAX_FPS = 12;
const DEFAULT_FPS = 4;
const HARD_CAP_FRAMES = 200;

function stripExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

export function VideoExtractPanel({ file, basePath, onExtracted, onCancel }: VideoExtractPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewUrl = useMemo(() => URL.createObjectURL(file), [file]);
  const [duration, setDuration] = useState<number | null>(null);
  const [fps, setFps] = useState<number>(DEFAULT_FPS);
  const [extracting, setExtracting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelRef = useRef(false);

  const { uploadFile } = useUpload({ basePath: `${basePath}/api/storage` });

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Compute candidate frame count from FPS and duration
  const rawCount = duration ? Math.max(1, Math.round(duration * fps)) : 0;
  const cappedCount = Math.min(rawCount, HARD_CAP_FRAMES);
  const isCapped = rawCount > HARD_CAP_FRAMES;

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    const d = v.duration;
    if (Number.isFinite(d) && d > 0) {
      setDuration(d);
    } else {
      setDuration(null);
    }
  };

  const seekTo = (video: HTMLVideoElement, t: number): Promise<void> =>
    new Promise((resolve, reject) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
        resolve();
      };
      const onError = () => {
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
        reject(new Error("Video seek error"));
      };
      video.addEventListener("seeked", onSeeked);
      video.addEventListener("error", onError);
      video.currentTime = Math.min(t, Math.max(0, (video.duration || t) - 0.0001));
    });

  const handleExtract = async () => {
    if (!duration || !videoRef.current || !canvasRef.current) return;
    setExtracting(true);
    cancelRef.current = false;
    const total = cappedCount;
    setProgress({ done: 0, total });

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      toast.error("Canvas not supported");
      setExtracting(false);
      return;
    }

    const baseName = stripExt(file.name);
    const pad = String(total).length;
    const uploaded: UploadedImage[] = [];

    for (let i = 0; i < total; i++) {
      if (cancelRef.current) break;
      // Evenly spaced timestamps; sample at the midpoint of each interval to avoid the very first/last frame issues
      const t = total === 1 ? duration / 2 : (i + 0.5) * (duration / total);
      try {
        await seekTo(video, t);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob: Blob | null = await new Promise((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9),
        );
        if (!blob) throw new Error("Failed to encode frame");
        const idxStr = String(i + 1).padStart(pad, "0");
        const frameName = `${baseName}_${idxStr}.jpg`;
        const frameFile = new File([blob], frameName, { type: "image/jpeg" });
        const res = await uploadFile(frameFile);
        if (!res) throw new Error("Upload failed");
        uploaded.push({
          objectPath: res.objectPath,
          originalName: frameName,
          contentType: "image/jpeg",
        });
        setProgress({ done: i + 1, total });
      } catch (err) {
        toast.error(`Failed to extract frame ${i + 1} of ${total}`);
        // continue with remaining frames
      }
    }

    setExtracting(false);
    if (uploaded.length > 0) {
      onExtracted(uploaded);
      toast.success(`Extracted ${uploaded.length} frame${uploaded.length === 1 ? "" : "s"} from ${file.name}`);
    }
    // Auto-close the panel after extraction completes — whether or not the user cancelled
    // mid-run. Already-extracted frames have already been emitted to the parent.
    onCancel();
  };

  const handleCancel = () => {
    if (extracting) {
      cancelRef.current = true;
    } else {
      onCancel();
    }
  };

  const clampFps = (n: number): number => {
    if (!Number.isFinite(n)) return DEFAULT_FPS;
    return Math.max(MIN_FPS, Math.min(MAX_FPS, Math.round(n)));
  };

  return (
    <Card className="rounded-2xl border-2 border-secondary/40" data-testid={`video-extract-panel-${file.name}`}>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-start gap-4">
          <div className="w-32 h-20 rounded-lg overflow-hidden bg-black flex items-center justify-center shrink-0">
            <video
              ref={videoRef}
              src={previewUrl}
              onLoadedMetadata={handleLoadedMetadata}
              muted
              playsInline
              preload="auto"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 font-fredoka font-bold text-lg">
              <Film className="h-4 w-4 text-secondary" />
              <span className="truncate">{file.name}</span>
            </div>
            {duration !== null ? (
              <div className="text-sm text-muted-foreground">
                Duration: {duration.toFixed(2)}s
              </div>
            ) : (
              <div className="text-sm text-muted-foreground inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Reading video…
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCancel}
            className="h-8 w-8 p-0"
            data-testid={`video-extract-cancel-${file.name}`}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {duration !== null && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2 gap-3">
                <Label className="font-bold">Frames per second</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={MIN_FPS}
                    max={MAX_FPS}
                    step={1}
                    value={fps}
                    onChange={(e) => setFps(clampFps(parseInt(e.target.value, 10)))}
                    disabled={extracting}
                    className="h-8 w-20 text-center"
                    data-testid={`video-extract-fps-input-${file.name}`}
                    aria-label="Frames per second"
                  />
                  <span className="text-xs text-muted-foreground">
                    min {MIN_FPS} · max {MAX_FPS}
                  </span>
                </div>
              </div>
              <Slider
                value={[fps]}
                min={MIN_FPS}
                max={MAX_FPS}
                step={1}
                onValueChange={(v) => setFps(clampFps(v[0] ?? DEFAULT_FPS))}
                disabled={extracting}
                data-testid={`video-extract-fps-${file.name}`}
              />
            </div>

            <div className="rounded-xl bg-muted/40 p-3 text-sm space-y-1">
              <div>
                Will extract <span className="font-bold" data-testid={`video-extract-count-${file.name}`}>{cappedCount}</span> frame
                {cappedCount === 1 ? "" : "s"}.
              </div>
              <div className="text-muted-foreground">
                That's what it costs a player to unlock them all.
                {isCapped && (
                  <span className="text-destructive">
                    {" "}Capped at {HARD_CAP_FRAMES} (lower the FPS to reduce).
                  </span>
                )}
              </div>
            </div>

            {progress && (
              <div className="text-sm font-medium" data-testid={`video-extract-progress-${file.name}`}>
                {progress.done} of {progress.total} extracted
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={handleCancel}>
                {extracting ? "Stop" : "Cancel"}
              </Button>
              <Button
                type="button"
                onClick={handleExtract}
                disabled={extracting}
                data-testid={`video-extract-confirm-${file.name}`}
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Extracting…
                  </>
                ) : (
                  "Extract frames"
                )}
              </Button>
            </div>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />
      </CardContent>
    </Card>
  );
}
