import { useState } from "react";
import { Link } from "wouter";
import { useUser } from "@clerk/react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type GameMode = "practice" | "regular" | "expert";

interface ModeMeta {
  mode: GameMode;
  title: string;
  description: string;
  badgeText: string;
  // Pill chip when this mode is the selected one in the picker.
  pillActive: string;
  // Short ribbon under the pill describing the selected mode.
  badge: string;
}

const MODES: ModeMeta[] = [
  {
    mode: "practice",
    title: "Practice",
    description:
      "One hex, friendly times tables up to 12. Perfect for warming up.",
    badgeText: "Easiest",
    pillActive: "bg-blue-500 text-white shadow-md",
    badge: "bg-blue-100 text-blue-700",
  },
  {
    mode: "regular",
    title: "Regular",
    description:
      "A single hex with bigger products like 48, 60, 72. The classic Hexfactor puzzle.",
    badgeText: "Recommended",
    pillActive: "bg-purple-500 text-white shadow-md",
    badge: "bg-purple-100 text-purple-700",
  },
  {
    mode: "expert",
    title: "Expert",
    description:
      "Hex of hexes — six sub-puzzles feed a final mega hex. For seasoned solvers.",
    badgeText: "Hardest",
    pillActive: "bg-green-500 text-white shadow-md",
    badge: "bg-green-100 text-green-700",
  },
];

interface MarketingHomeProps {
  /**
   * Start a session in the chosen mode. Passed in by the parent (Play page)
   * so the picker launches a board inline instead of navigating away. The
   * parent is responsible for queueing the click safely if the engine isn't
   * ready yet (Clerk still loading).
   */
  onPick: (mode: GameMode) => void;
  /**
   * Initial pill selection. Defaults to "regular" (the recommended mode).
   * The parent passes its persisted preference (`nextMode`) so a returning
   * player sees the difficulty they last picked.
   */
  defaultMode?: GameMode;
}

export default function MarketingHome({
  onPick,
  defaultMode = "regular",
}: MarketingHomeProps) {
  // Local pill selection. We don't push this back to the parent until the
  // user actually clicks Play — `onPick` updates the parent's persisted mode
  // as a side effect of starting a session.
  const [selected, setSelected] = useState<GameMode>(defaultMode);
  const selectedMeta =
    MODES.find((m) => m.mode === selected) ?? MODES[1];
  // Gate guest-facing content directly on Clerk's user state (rather than
  // <Show>) so first paint shows the guest copy immediately. <Show> hides
  // both branches while Clerk is still loading, which made the save-progress
  // panel pop in late and confused first-time visitors.
  const { isLoaded, isSignedIn } = useUser();
  const showGuestContent = !isLoaded || !isSignedIn;
  return (
    <div className="flex flex-col items-center min-h-[calc(100vh-4rem)] p-4 space-y-16">
      {/* Hero */}
      <div className="text-center space-y-6 max-w-2xl mt-12">
        <h1 className="flex items-end justify-center gap-1 sm:gap-2 font-fredoka font-extrabold tracking-tight text-primary leading-none drop-shadow-xl">
          <span className="text-6xl sm:text-7xl md:text-8xl translate-y-[20%]">
            He
          </span>
          <Logo className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 text-primary -mx-1 sm:-mx-1.5 translate-y-[30%]" />
          <span className="text-6xl sm:text-7xl md:text-8xl translate-y-[20%]">
            factor
          </span>
        </h1>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground font-fredoka tracking-tight">
          Every answer paints a frame.
        </h2>
        <p className="text-xl text-muted-foreground font-medium">
          A number puzzle that collects community flipbooks, one solve at a
          time.
        </p>
      </div>

      {/* Mode picker — primary CTA. A single big Play button paired with a
          segmented pill toggle. Designed to read as one focused action
          attached to the hero, not as a row of equal-weight cards parallel
          to the supporting "How it works" section below. */}
      <section className="w-full max-w-2xl flex flex-col items-center gap-5 -mt-4">
        <div
          role="radiogroup"
          aria-label="Difficulty"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-muted/60 border border-border shadow-inner"
        >
          {MODES.map((m) => {
            const active = m.mode === selected;
            return (
              <button
                key={m.mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelected(m.mode)}
                className={`px-5 sm:px-6 py-2 rounded-full font-fredoka font-semibold text-sm sm:text-base transition-all ${
                  active
                    ? m.pillActive
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m.title}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center text-center gap-2 max-w-md min-h-[5.5rem]">
          <span
            className={`text-[11px] font-bold font-fredoka uppercase tracking-wide px-3 py-1 rounded-full ${selectedMeta.badge}`}
          >
            {selectedMeta.badgeText}
          </span>
          <p className="text-sm text-muted-foreground">
            {selectedMeta.description}
          </p>
        </div>

        <Button
          size="lg"
          onClick={() => onPick(selected)}
          className="h-14 px-12 rounded-full font-fredoka font-bold text-lg shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5"
        >
          Play
        </Button>
        <p className="text-xs text-muted-foreground">
          {showGuestContent
            ? "No account required — your progress is saved on this device."
            : "Jump back in where you left off."}
        </p>
      </section>

      {/* Save-progress prompt — only useful for guests. Default-visible while
          Clerk loads so first paint shows the nudge; once we know the user is
          signed in, we hide it. */}
      {showGuestContent && (
        <section className="w-full max-w-2xl">
          <Card className="border-2 border-primary/30 shadow-md rounded-3xl bg-primary/5">
            <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
              <h3 className="font-fredoka text-2xl font-bold text-foreground">
                Want to save your progress across devices?
              </h3>
              <p className="text-muted-foreground max-w-md">
                Create a free account to keep your unlocked flipbook cards,
                track solves, and pick up where you left off on any device.
              </p>
              <div className="flex flex-col sm:flex-row items-stretch gap-3 w-full sm:w-auto pt-2">
                <Link href="/sign-up">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto text-base px-8 h-12 rounded-full font-fredoka font-semibold shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5 bg-primary text-primary-foreground"
                  >
                    Create account
                  </Button>
                </Link>
                <Link href="/sign-in">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto text-base px-8 h-12 rounded-full font-fredoka font-semibold border-2 bg-background hover:bg-muted transition-all"
                  >
                    Sign in
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* How it works */}
      <section className="w-full max-w-5xl pb-16 space-y-4">
        <div className="text-center">
          <h3 className="font-fredoka text-2xl md:text-3xl font-bold text-foreground">
            How it works
          </h3>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          <Card className="border-2 border-blue-300 shadow-md rounded-3xl bg-card text-center">
            <CardHeader className="items-center">
              <div className="w-12 h-12 [clip-path:polygon(50%_0%,100%_25%,100%_75%,50%_100%,0%_75%,0%_25%)] bg-blue-100 flex items-center justify-center text-blue-700 font-fredoka font-bold text-2xl mb-4">
                1
              </div>
              <CardTitle className="font-fredoka text-2xl text-foreground">
                Solve the hex
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Six numbers sit on a hexagon. Spot the hidden answer.
              </p>
            </CardContent>
          </Card>
          <Card className="border-2 border-purple-300 shadow-md rounded-3xl bg-card text-center">
            <CardHeader className="items-center">
              <div className="w-12 h-12 [clip-path:polygon(50%_0%,100%_25%,100%_75%,50%_100%,0%_75%,0%_25%)] bg-purple-100 flex items-center justify-center text-purple-700 font-fredoka font-bold text-2xl mb-4">
                2
              </div>
              <CardTitle className="font-fredoka text-2xl text-foreground">
                Win a card
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Each completed puzzle unlocks a random frame in a
                community-created flipbook collection.
              </p>
            </CardContent>
          </Card>
          <Card className="border-2 border-green-300 shadow-md rounded-3xl bg-card text-center">
            <CardHeader className="items-center">
              <div className="w-12 h-12 [clip-path:polygon(50%_0%,100%_25%,100%_75%,50%_100%,0%_75%,0%_25%)] bg-green-100 flex items-center justify-center text-green-700 font-fredoka font-bold text-2xl mb-4">
                3
              </div>
              <CardTitle className="font-fredoka text-2xl text-foreground">
                Finish the flipbook
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Collect every frame in a flipbook to watch the whole
                animation play.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
