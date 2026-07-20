import { useState } from "react";
import { Link } from "wouter";
import {
  useSearchFlipbooks,
  useListPopularFlipbooks,
  useListMyFlipbooks,
  useListUnlockedFlipbooks,
  useGetMyCurrentFlipbook,
  getSearchFlipbooksQueryKey,
  getListPopularFlipbooksQueryKey,
  getListMyFlipbooksQueryKey,
  getListUnlockedFlipbooksQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Search, Plus, Lock, CheckCircle2 } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { Skeleton } from "@/components/ui/skeleton";

export default function Flipbooks() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const isSearchMode = !!debouncedSearch;

  const searchParams = debouncedSearch ? { q: debouncedSearch } : undefined;
  const { data: searchResults, isPending: isSearching } = useSearchFlipbooks(
    searchParams,
    { query: { enabled: isSearchMode, queryKey: getSearchFlipbooksQueryKey(searchParams) } },
  );

  const { data: unlocked, isPending: isUnlockedPending } = useListUnlockedFlipbooks({
    query: { enabled: !isSearchMode, queryKey: getListUnlockedFlipbooksQueryKey() },
  });
  const { data: mine, isPending: isMinePending } = useListMyFlipbooks({
    query: { enabled: !isSearchMode, queryKey: getListMyFlipbooksQueryKey() },
  });
  const { data: popular, isPending: isPopularPending } = useListPopularFlipbooks({
    query: { enabled: !isSearchMode, queryKey: getListPopularFlipbooksQueryKey() },
  });
  const { data: currentFlipbook } = useGetMyCurrentFlipbook();
  const currentId = currentFlipbook?.flipbookId ?? null;

  return (
    <div className="container max-w-6xl py-8 px-4 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black font-fredoka text-foreground">Flipbooks</h1>
          <p className="text-muted-foreground mt-1">
            Discover, unlock, and collect community animations.
          </p>
        </div>
        <Link href="/flipbooks/new">
          <Button
            size="lg"
            className="rounded-full font-fredoka bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="mr-2 h-5 w-5" /> Create new
          </Button>
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <Input
          placeholder="Search by name or number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 h-12 rounded-full border-2 focus-visible:ring-primary text-lg"
        />
      </div>

      {isSearchMode ? (
        <Section
          title="Search Results"
          isPending={isSearching}
          items={searchResults}
          emptyText="No flipbooks match your search yet."
          currentId={currentId}
        />
      ) : (
        <>
          <Section
            title="Unlocked by you"
            isPending={isUnlockedPending}
            items={unlocked}
            hideWhenEmpty
            currentId={currentId}
          />
          <Section
            title="Created by you"
            isPending={isMinePending}
            items={mine}
            hideWhenEmpty
            currentId={currentId}
          />
          <Section
            title="Popular Flipbooks"
            isPending={isPopularPending}
            items={popular}
            emptyText="No flipbooks yet — be the first to create one!"
            currentId={currentId}
          />
        </>
      )}
    </div>
  );
}

type FlipbookSummaryItem = {
  id: string;
  name: string;
  number: number;
  totalFrames: number;
  unlockedCount: number;
};

function Section({
  title,
  isPending,
  items,
  emptyText,
  hideWhenEmpty = false,
  currentId,
}: {
  title: string;
  isPending: boolean;
  items: FlipbookSummaryItem[] | undefined;
  emptyText?: string;
  hideWhenEmpty?: boolean;
  currentId: string | null;
}) {
  if (!isPending && hideWhenEmpty && (!items || items.length === 0)) return null;
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold font-fredoka">{title}</h2>
      {isPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-48 rounded-3xl" />
          ))}
        </div>
      ) : items && items.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map((fb) => (
            <FlipbookCard key={fb.id} flipbook={fb} isCurrent={fb.id === currentId} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-muted/30 rounded-3xl border-2 border-dashed">
          <p className="text-lg text-muted-foreground font-medium">{emptyText}</p>
        </div>
      )}
    </div>
  );
}

function FlipbookCard({
  flipbook,
  isCurrent,
}: {
  flipbook: FlipbookSummaryItem;
  isCurrent: boolean;
}) {
  const progressPercent =
    flipbook.totalFrames > 0 ? (flipbook.unlockedCount / flipbook.totalFrames) * 100 : 0;

  return (
    <Card
      className={`rounded-3xl border-2 transition-colors shadow-sm hover:shadow-md overflow-hidden group ${
        isCurrent ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/50"
      }`}
    >
      <CardContent className="p-5 flex flex-col h-full">
        <div className="flex justify-between items-start mb-4 gap-2">
          <div className="text-sm font-bold text-secondary bg-secondary/10 px-2 py-1 rounded-md">
            #{flipbook.number}
          </div>
          {isCurrent ? (
            <div className="inline-flex items-center gap-1 text-xs font-bold text-primary bg-primary/10 px-2 py-1 rounded-full whitespace-nowrap">
              <CheckCircle2 className="h-3 w-3" /> Now playing
            </div>
          ) : flipbook.unlockedCount === 0 ? (
            <Lock className="h-4 w-4 text-muted-foreground" />
          ) : null}
        </div>

        <h3 className="font-fredoka text-xl font-bold line-clamp-2 mb-4 group-hover:text-primary transition-colors">
          {flipbook.name}
        </h3>

        <div className="mt-auto space-y-3">
          <div className="flex justify-between text-sm font-medium text-muted-foreground">
            <span>
              {flipbook.unlockedCount} of {flipbook.totalFrames} unlocked
            </span>
            <span>{Math.round(progressPercent)}%</span>
          </div>
          <Progress value={progressPercent} className="h-2 bg-muted [&>div]:bg-primary" />

          <Link href={`/flipbooks/${flipbook.id}`} className="block mt-4">
            <Button
              variant={flipbook.unlockedCount > 0 ? "default" : "outline"}
              className="w-full rounded-full font-fredoka"
            >
              Open
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
