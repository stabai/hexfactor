import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useCreateFlipbook,
  getSearchFlipbooksQueryKey,
  getListPopularFlipbooksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { ArrowLeft, Trash2, GripVertical, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { FrameDropZone, type UploadedImage } from "@/components/FrameDropZone";
import { VideoExtractPanel } from "@/components/VideoExtractPanel";

const formSchema = z.object({
  name: z.string().min(1, "Flipbook name is required"),
});
type FormValues = z.infer<typeof formSchema>;

interface FrameItem {
  id: string;
  name: string;
  mediaUrl: string;
  contentType: string;
}

interface PendingVideo {
  id: string;
  file: File;
}

let nextFrameId = 1;
const newFrameId = () => `frame-${nextFrameId++}-${Math.random().toString(36).slice(2, 6)}`;

function stripExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

function uploadedToFrame(u: UploadedImage): FrameItem {
  return {
    id: newFrameId(),
    name: stripExt(u.originalName) || "Frame",
    mediaUrl: u.objectPath,
    contentType: u.contentType,
  };
}

export default function FlipbookNew() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const createFlipbook = useCreateFlipbook();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "" },
  });

  const [frames, setFrames] = useState<FrameItem[]>([]);
  const [pendingVideos, setPendingVideos] = useState<PendingVideo[]>([]);

  const frameSrc = (mediaUrl: string) =>
    mediaUrl.startsWith("/objects/") ? `${basePath}/api/storage${mediaUrl}` : mediaUrl;

  const handleImagesUploaded = (imgs: UploadedImage[]) => {
    setFrames((prev) => [...prev, ...imgs.map(uploadedToFrame)]);
  };

  const handleVideoSelected = (file: File) => {
    setPendingVideos((prev) => [
      ...prev,
      { id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, file },
    ]);
  };

  const handleVideoExtracted = (videoId: string, imgs: UploadedImage[]) => {
    setFrames((prev) => [...prev, ...imgs.map(uploadedToFrame)]);
    setPendingVideos((prev) => prev.filter((v) => v.id !== videoId));
  };

  const handleVideoCancel = (videoId: string) => {
    setPendingVideos((prev) => prev.filter((v) => v.id !== videoId));
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setFrames((prev) => {
      const oldIndex = prev.findIndex((f) => f.id === active.id);
      const newIndex = prev.findIndex((f) => f.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const removeFrame = (id: string) =>
    setFrames((prev) => prev.filter((f) => f.id !== id));

  const renameFrame = (id: string, name: string) =>
    setFrames((prev) => prev.map((f) => (f.id === id ? { ...f, name } : f)));

  const onSubmit = async (data: FormValues) => {
    if (frames.length === 0) {
      toast.error("Add at least one frame before creating the flipbook.");
      return;
    }
    if (frames.some((f) => !f.name.trim())) {
      toast.error("Every frame needs a name.");
      return;
    }
    try {
      const result = await createFlipbook.mutateAsync({
        data: {
          name: data.name,
          frames: frames.map((f) => ({
            name: f.name.trim(),
            mediaType: "image" as const,
            mediaUrl: f.mediaUrl,
          })),
        },
      });
      queryClient.invalidateQueries({ queryKey: getSearchFlipbooksQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListPopularFlipbooksQueryKey() });
      toast.success("Flipbook created!");
      setLocation(`/flipbooks/${result.id}`);
    } catch {
      toast.error("Failed to create flipbook");
    }
  };

  return (
    <div className="container max-w-3xl py-8 px-4">
      <Link
        href="/flipbooks"
        className="inline-flex items-center text-muted-foreground hover:text-foreground mb-6 font-medium"
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to flipbooks
      </Link>

      <div className="mb-8">
        <h1 className="text-4xl font-black font-fredoka text-foreground">Create New Flipbook</h1>
        <p className="text-muted-foreground mt-2">
          Drop images or videos to build your animation. Players will unlock frames one at a time.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card className="rounded-3xl border-2">
            <CardContent className="p-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <Label className="text-lg font-bold font-fredoka">Flipbook Name</Label>
                    <FormControl>
                      <Input
                        placeholder="e.g. Dancing Cat"
                        className="text-lg h-12"
                        data-testid="input-flipbook-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <FrameDropZone
            basePath={basePath}
            onImagesUploaded={handleImagesUploaded}
            onVideoSelected={handleVideoSelected}
          />

          {pendingVideos.length > 0 && (
            <div className="space-y-3" data-testid="video-extract-list">
              {pendingVideos.map((v) => (
                <VideoExtractPanel
                  key={v.id}
                  file={v.file}
                  basePath={basePath}
                  onExtracted={(imgs) => handleVideoExtracted(v.id, imgs)}
                  onCancel={() => handleVideoCancel(v.id)}
                />
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold font-fredoka">Frames</h2>
              <span className="text-sm font-medium text-muted-foreground" data-testid="frame-count">
                {frames.length} frame{frames.length === 1 ? "" : "s"}
              </span>
            </div>

            {frames.length === 0 ? (
              <Card className="rounded-2xl border-2 border-dashed">
                <CardContent className="p-6 text-center text-muted-foreground">
                  No frames yet. Drop some files above to get started.
                </CardContent>
              </Card>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={frames.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-2" data-testid="frame-list">
                    {frames.map((frame, index) => (
                      <SortableFrameRow
                        key={frame.id}
                        frame={frame}
                        index={index}
                        src={frameSrc(frame.mediaUrl)}
                        onRename={(name) => renameFrame(frame.id, name)}
                        onRemove={() => removeFrame(frame.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>

          {frames.length > 0 && (
            <FlipbookPreview
              frames={frames.map((f) => ({ id: f.id, src: frameSrc(f.mediaUrl), name: f.name }))}
            />
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full h-14 text-lg rounded-full font-fredoka font-bold shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 bg-primary text-primary-foreground"
            disabled={createFlipbook.isPending}
            data-testid="button-create-flipbook"
          >
            {createFlipbook.isPending ? "Creating..." : "Create Flipbook"}
          </Button>
        </form>
      </Form>
    </div>
  );
}

interface SortableFrameRowProps {
  frame: FrameItem;
  index: number;
  src: string;
  onRename: (name: string) => void;
  onRemove: () => void;
}

function SortableFrameRow({ frame, index, src, onRename, onRemove }: SortableFrameRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: frame.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <Card
      ref={setNodeRef}
      style={style}
      className="rounded-2xl border-2 border-muted overflow-hidden"
      data-testid={`frame-row-${index}`}
    >
      <CardContent className="p-3 flex items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="touch-none cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-1"
          aria-label={`Reorder frame ${index + 1}`}
          data-testid={`frame-drag-handle-${index}`}
        >
          <GripVertical className="h-5 w-5" />
        </button>
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted shrink-0 flex items-center justify-center">
          <img src={src} alt={frame.name} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider w-12">
            #{index + 1}
          </div>
          <Input
            value={frame.name}
            onChange={(e) => onRename(e.target.value)}
            placeholder="Frame name"
            className="h-9"
            data-testid={`frame-name-${index}`}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          className="text-destructive hover:text-destructive hover:bg-destructive/10"
          data-testid={`frame-remove-${index}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

interface FlipbookPreviewFrame {
  id: string;
  src: string;
  name: string;
}

const FPS_OPTIONS = [4, 8, 12, 24];
const DEFAULT_FPS = 8;

function FlipbookPreview({ frames }: { frames: FlipbookPreviewFrame[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(DEFAULT_FPS);
  const lastCountRef = useRef(frames.length);

  useEffect(() => {
    if (frames.length !== lastCountRef.current) {
      lastCountRef.current = frames.length;
      setIndex((i) => (frames.length === 0 ? 0 : i % frames.length));
    }
  }, [frames.length]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const interval = window.setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, Math.max(1000 / fps, 30));
    return () => window.clearInterval(interval);
  }, [playing, fps, frames.length]);

  const current = frames[Math.min(index, frames.length - 1)];

  return (
    <Card className="rounded-3xl border-2" data-testid="flipbook-preview">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold font-fredoka">Preview</h2>
          <span className="text-sm font-medium text-muted-foreground">
            Frame {Math.min(index + 1, frames.length)} / {frames.length}
            {current ? ` · ${current.name}` : ""}
          </span>
        </div>
        <div className="relative mx-auto w-full max-w-sm aspect-square rounded-2xl bg-muted overflow-hidden flex items-center justify-center">
          {current && (
            <img
              key={current.id}
              src={current.src}
              alt={current.name}
              className="w-full h-full object-contain"
              draggable={false}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPlaying((p) => !p)}
            disabled={frames.length <= 1}
            data-testid="preview-playpause"
          >
            {playing ? (
              <>
                <Pause className="h-4 w-4 mr-1" /> Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-1" /> Play
              </>
            )}
          </Button>
          <div className="flex items-center gap-1 text-xs">
            <span className="text-muted-foreground mr-1">Speed:</span>
            {FPS_OPTIONS.map((f) => (
              <Button
                key={f}
                type="button"
                size="sm"
                variant={fps === f ? "default" : "ghost"}
                className="h-7 px-2"
                onClick={() => setFps(f)}
              >
                {f} fps
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
