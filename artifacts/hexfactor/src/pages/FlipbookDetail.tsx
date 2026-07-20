import { useState, useEffect } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetFlipbook,
  useGetMyCurrentFlipbook,
  useSetMyCurrentFlipbook,
  getGetMyCurrentFlipbookQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Lock, Play, Pause, Printer, Sparkles, CheckCircle2, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

function getMediaUrl(url: string | null, basePath: string) {
  if (!url) return "";
  if (url.startsWith("/objects/")) {
    return `${basePath}/api/storage${url}`;
  }
  return url;
}

export default function FlipbookDetail() {
  const [, params] = useRoute("/flipbooks/:id");
  const id = params?.id || "";
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  
  const { data: flipbook, isPending } = useGetFlipbook(id);
  const { data: currentFlipbook } = useGetMyCurrentFlipbook();
  const queryClient = useQueryClient();
  const setCurrent = useSetMyCurrentFlipbook({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMyCurrentFlipbookQueryKey() });
      },
    },
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const isCurrent = currentFlipbook?.flipbookId === id;

  if (isPending) {
    return <div className="container max-w-5xl py-8 px-4 text-center font-fredoka text-xl text-muted-foreground">Loading flipbook...</div>;
  }

  if (!flipbook) {
    return <div className="container max-w-5xl py-8 px-4 text-center font-fredoka text-xl text-destructive">Flipbook not found.</div>;
  }

  const progressPercent = flipbook.totalFrames > 0 
    ? (flipbook.unlockedCount / flipbook.totalFrames) * 100 
    : 0;

  const handlePrintAll = () => {
    document.body.classList.add('print-root');
    window.print();
    document.body.classList.remove('print-root');
  };

  return (
    <div className="container max-w-5xl py-8 px-4 space-y-8 relative">
      <Link href="/flipbooks" className="inline-flex items-center text-muted-foreground hover:text-foreground font-medium no-print">
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to flipbooks
      </Link>
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 no-print">
        <div className="space-y-4 max-w-2xl">
          <div className="inline-block text-sm font-bold text-secondary bg-secondary/10 px-3 py-1 rounded-md">
            #{flipbook.number}
          </div>
          <h1 className="text-4xl md:text-5xl font-black font-fredoka text-foreground">{flipbook.name}</h1>
          
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium text-muted-foreground">
              <span>{flipbook.unlockedCount} of {flipbook.totalFrames} frames unlocked</span>
              <span>{Math.round(progressPercent)}%</span>
            </div>
            <Progress value={progressPercent} className="h-3 bg-muted [&>div]:bg-primary" />
          </div>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          {isCurrent ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary border-2 border-primary/30 px-4 py-2 font-fredoka font-bold">
              <CheckCircle2 className="h-4 w-4" /> Now playing
            </div>
          ) : !flipbook.complete ? (
            <Button
              onClick={() => setCurrent.mutate({ data: { flipbookId: id } })}
              disabled={setCurrent.isPending}
              className="rounded-full font-fredoka bg-secondary hover:bg-secondary/90 text-secondary-foreground"
            >
              <Sparkles className="mr-2 h-4 w-4" /> Play this flipbook next
            </Button>
          ) : null}
          <Button onClick={handlePrintAll} variant="outline" className="rounded-full font-fredoka border-2">
            <Printer className="mr-2 h-4 w-4" /> Print unlocked cards
          </Button>
          {flipbook.complete && (
            <Button onClick={() => setIsPlaying(true)} className="rounded-full font-fredoka bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg">
              <Play className="mr-2 h-4 w-4" /> Watch flipbook
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {flipbook.frames.map((frame) => (
          <div key={frame.position} className="print-card h-full">
            <Card className={`h-full rounded-3xl overflow-hidden border-2 transition-all ${
              frame.unlocked ? 'border-primary/20 shadow-md hover:border-primary/50' : 'border-dashed bg-muted/30 border-muted opacity-80'
            }`}>
              <CardContent className="p-4 flex flex-col h-full">
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  Frame {frame.position}
                </div>
                
                <div className="flex-1 min-h-[200px] w-full rounded-2xl overflow-hidden bg-muted/50 mb-4 flex items-center justify-center relative">
                  {frame.unlocked ? (
                    frame.mediaType === 'video' ? (
                      <video src={getMediaUrl(frame.mediaUrl, basePath)} controls className="w-full h-full object-contain absolute inset-0" />
                    ) : (
                      <img src={getMediaUrl(frame.mediaUrl, basePath)} alt={frame.name || `Frame ${frame.position}`} className="w-full h-full object-contain absolute inset-0" />
                    )
                  ) : (
                    <div className="flex flex-col items-center justify-center text-muted-foreground opacity-50 absolute inset-0">
                      <Lock className="h-12 w-12 mb-2" />
                      <span className="font-fredoka text-xl font-bold">Locked</span>
                    </div>
                  )}
                </div>
                
                <div className="font-fredoka font-bold text-lg text-center truncate">
                  {frame.unlocked ? frame.name : "???"}
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {isPlaying && (
          <FlipbookPlayer 
            frames={flipbook.frames.filter(f => f.unlocked)} 
            onClose={() => setIsPlaying(false)}
            basePath={basePath}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

const PLAYER_FPS_OPTIONS = [4, 8, 12, 24];
const PLAYER_DEFAULT_FPS = 8;

function FlipbookPlayer({ frames, onClose, basePath }: { frames: any[], onClose: () => void, basePath: string }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fps, setFps] = useState(PLAYER_DEFAULT_FPS);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || frames.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % frames.length);
    }, Math.max(1000 / fps, 30));
    return () => window.clearInterval(timer);
  }, [frames.length, fps, paused]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') { e.preventDefault(); setPaused(p => !p); }
      if (e.key === 'ArrowRight') { setPaused(true); setCurrentIndex(p => (p + 1) % frames.length); }
      if (e.key === 'ArrowLeft') { setPaused(true); setCurrentIndex(p => (p - 1 + frames.length) % frames.length); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [frames.length, onClose]);

  const frame = frames[currentIndex];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <Card
        className="rounded-3xl border-2 w-full max-w-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold font-fredoka">Watch flipbook</h2>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground">
                Frame {currentIndex + 1} / {frames.length}
                {frame?.name ? ` · ${frame.name}` : ""}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                aria-label="Close"
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full aspect-square rounded-2xl bg-muted overflow-hidden flex items-center justify-center">
            {frame && (
              frame.mediaType === 'video' ? (
                <video
                  key={frame.frameId ?? currentIndex}
                  src={getMediaUrl(frame.mediaUrl, basePath)}
                  autoPlay
                  loop
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  key={frame.frameId ?? currentIndex}
                  src={getMediaUrl(frame.mediaUrl, basePath)}
                  alt={frame.name ?? ""}
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              )
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPaused((p) => !p)}
              disabled={frames.length <= 1}
            >
              {paused ? (
                <>
                  <Play className="h-4 w-4 mr-1" /> Play
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 mr-1" /> Pause
                </>
              )}
            </Button>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-muted-foreground mr-1">Speed:</span>
              {PLAYER_FPS_OPTIONS.map((f) => (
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

          <div className="text-center text-xs text-muted-foreground">
            Space to pause · ← → to step · Esc to close
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
