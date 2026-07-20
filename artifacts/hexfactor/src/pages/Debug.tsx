import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListPopularFlipbooks,
  useListMyFlipbooks,
  useListUnlockedFlipbooks,
  useDebugGetFlipbookUnlocks,
  useDebugSetFlipbookUnlocks,
  useDebugDeleteFlipbook,
  getDebugGetFlipbookUnlocksQueryKey,
  getGetFlipbookQueryKey,
  getListUnlockedFlipbooksQueryKey,
  getListPopularFlipbooksQueryKey,
  getListMyFlipbooksQueryKey,
  getSearchFlipbooksQueryKey,
  getGetMyDashboardQueryKey,
  getGetMyRecentUnlocksQueryKey,
  type FlipbookSummary,
} from "@workspace/api-client-react";
import { AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { UnlockCelebration } from "./Play";

const isPreview = import.meta.env.DEV;

function FlipbookDebugCard({ flipbook }: { flipbook: FlipbookSummary }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useDebugGetFlipbookUnlocks(flipbook.id);
  const setMutation = useDebugSetFlipbookUnlocks();
  const deleteMutation = useDebugDeleteFlipbook();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data && !dirty) {
      setSelected(new Set(data.frames.filter((f) => f.unlocked).map((f) => f.frameId)));
    }
  }, [data, dirty]);

  const frames = data?.frames ?? [];
  const totalCount = frames.length;
  const selectedCount = selected.size;

  const toggle = (frameId: string) => {
    setDirty(true);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(frameId)) next.delete(frameId);
      else next.add(frameId);
      return next;
    });
  };

  const setAll = (unlock: boolean) => {
    setDirty(true);
    setSelected(unlock ? new Set(frames.map((f) => f.frameId)) : new Set());
  };

  const save = async () => {
    try {
      await setMutation.mutateAsync({
        flipbookId: flipbook.id,
        data: { unlockedFrameIds: Array.from(selected) },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getDebugGetFlipbookUnlocksQueryKey(flipbook.id) }),
        queryClient.invalidateQueries({ queryKey: getGetFlipbookQueryKey(flipbook.id) }),
        queryClient.invalidateQueries({ queryKey: getListUnlockedFlipbooksQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListPopularFlipbooksQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListMyFlipbooksQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getSearchFlipbooksQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetMyDashboardQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetMyRecentUnlocksQueryKey() }),
      ]);
      setDirty(false);
      toast({ title: "Saved", description: `${flipbook.name}: ${selected.size}/${totalCount} unlocked` });
    } catch (err) {
      toast({
        title: "Failed to save",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const reset = () => {
    if (!data) return;
    setSelected(new Set(data.frames.filter((f) => f.unlocked).map((f) => f.frameId)));
    setDirty(false);
  };

  return (
    <Card data-testid={`debug-flipbook-${flipbook.id}`}>
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="font-fredoka text-lg">{flipbook.name}</CardTitle>
          <div className="text-xs text-muted-foreground mt-1">
            {flipbook.id} · {selectedCount}/{totalCount} unlocked
            {dirty ? " · unsaved changes" : ""}
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setAll(true)} disabled={isLoading}>
            All
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAll(false)} disabled={isLoading}>
            None
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={deleteMutation.isPending}
            onClick={async () => {
              const ok = window.confirm(
                `Permanently delete "${flipbook.name}"?\n\nThis removes the flipbook, all its frames, and every user's unlocks for it. This cannot be undone.`,
              );
              if (!ok) return;
              try {
                await deleteMutation.mutateAsync({ flipbookId: flipbook.id });
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: getListUnlockedFlipbooksQueryKey() }),
                  queryClient.invalidateQueries({ queryKey: getListPopularFlipbooksQueryKey() }),
                  queryClient.invalidateQueries({ queryKey: getListMyFlipbooksQueryKey() }),
                  queryClient.invalidateQueries({ queryKey: getSearchFlipbooksQueryKey() }),
                  queryClient.invalidateQueries({ queryKey: getGetMyDashboardQueryKey() }),
                  queryClient.invalidateQueries({ queryKey: getGetMyRecentUnlocksQueryKey() }),
                ]);
                toast({ title: "Deleted", description: `${flipbook.name} has been removed.` });
              } catch (err) {
                toast({
                  title: "Failed to delete",
                  description: err instanceof Error ? err.message : "Unknown error",
                  variant: "destructive",
                });
              }
            }}
          >
            {deleteMutation.isPending ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : frames.length === 0 ? (
          <div className="text-sm text-muted-foreground">No frames in this flipbook.</div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {frames.map((f) => {
              const checked = selected.has(f.frameId);
              return (
                <label
                  key={f.frameId}
                  className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2 cursor-pointer hover:bg-muted/40"
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggle(f.frameId)} />
                  <span className="font-mono text-xs text-muted-foreground w-6">#{f.position}</span>
                  <span className="flex-1 truncate text-sm">{f.name}</span>
                </label>
              );
            })}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button size="sm" variant="ghost" onClick={reset} disabled={!dirty || setMutation.isPending}>
            Reset
          </Button>
          <Button size="sm" onClick={save} disabled={!dirty || setMutation.isPending}>
            {setMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

type PreviewVariant = {
  id: string;
  label: string;
  result: any;
};

const PREVIEW_BASE_PATH = "";

const PREVIEW_VARIANTS: PreviewVariant[] = [
  {
    id: "image-mid",
    label: "Image card (mid-flipbook)",
    result: {
      unlockedFrame: {
        flipbookId: "preview",
        flipbookName: "Doodle Doggos",
        flipbookNumber: 7,
        name: "frame_007_long_gen_filename_a8b3c2.png",
        position: 7,
        totalFrames: 24,
        mediaUrl:
          "https://images.unsplash.com/photo-1507146426996-ef05306b995a?w=600&q=80",
        mediaType: "image",
      },
      flipbookComplete: false,
    },
  },
  {
    id: "image-complete",
    label: "Image card + flipbook completed",
    result: {
      unlockedFrame: {
        flipbookId: "preview",
        flipbookName: "Sunny Skies",
        flipbookNumber: 3,
        name: "final_frame.png",
        position: 12,
        totalFrames: 12,
        mediaUrl:
          "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&q=80",
        mediaType: "image",
      },
      flipbookComplete: true,
    },
  },
  {
    id: "no-frame",
    label: "No new card (already unlocked everything)",
    result: { unlockedFrame: null, flipbookComplete: false },
  },
];

function RewardPreview() {
  const [active, setActive] = useState<PreviewVariant | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-fredoka text-lg">
          Preview reward screen
        </CardTitle>
        <div className="text-xs text-muted-foreground">
          Open the celebration overlay with mock data — no game session needed.
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {PREVIEW_VARIANTS.map((v) => (
          <Button
            key={v.id}
            size="sm"
            variant="outline"
            onClick={() => setActive(v)}
          >
            {v.label}
          </Button>
        ))}
      </CardContent>
      <AnimatePresence>
        {active && (
          <UnlockCelebration
            result={active.result}
            onNext={() => setActive(null)}
            basePath={PREVIEW_BASE_PATH}
            mode="regular"
          />
        )}
      </AnimatePresence>
    </Card>
  );
}

export default function Debug() {
  const popular = useListPopularFlipbooks();
  const mine = useListMyFlipbooks();
  const unlocked = useListUnlockedFlipbooks();

  const allFlipbooks = useMemo(() => {
    const seen = new Map<string, FlipbookSummary>();
    for (const list of [unlocked.data, mine.data, popular.data]) {
      for (const fb of list ?? []) {
        if (!seen.has(fb.id)) seen.set(fb.id, fb);
      }
    }
    return Array.from(seen.values());
  }, [popular.data, mine.data, unlocked.data]);

  if (!isPreview) {
    return (
      <div className="container mx-auto py-12 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Debug</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>This page is only available in the preview build.</p>
            <Link href="/play" className="text-primary underline">
              Back to play
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 space-y-6">
      <header className="space-y-1">
        <h1 className="font-fredoka text-3xl font-bold">Debug</h1>
        <p className="text-sm text-muted-foreground">
          Override which frames are unlocked for any flipbook. Only visible in the dev preview.
        </p>
      </header>

      <RewardPreview />

      <div className="grid gap-4">
        {allFlipbooks.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-sm text-muted-foreground">Loading flipbooks…</CardContent>
          </Card>
        ) : (
          allFlipbooks.map((fb) => <FlipbookDebugCard key={fb.id} flipbook={fb} />)
        )}
      </div>
    </div>
  );
}
