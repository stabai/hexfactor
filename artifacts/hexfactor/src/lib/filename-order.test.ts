import { describe, expect, it } from "vitest";
import { sortByDetectedNumericOrder } from "./filename-order";

const run = (xs: string[]) =>
  sortByDetectedNumericOrder(xs.map((name) => ({ name }))).map((x) => x.name);

describe("sortByDetectedNumericOrder", () => {
  it("sorts frame_NNN.png by numeric suffix", () => {
    expect(run(["frame_002.png", "frame_001.png", "frame_010.png"])).toEqual([
      "frame_001.png",
      "frame_002.png",
      "frame_010.png",
    ]);
  });

  it("sorts IMG-NN.jpg numerically", () => {
    expect(run(["IMG-12.jpg", "IMG-3.jpg", "IMG-13.jpg"])).toEqual([
      "IMG-3.jpg",
      "IMG-12.jpg",
      "IMG-13.jpg",
    ]);
  });

  it("sorts shot.N.jpeg with numeric infix", () => {
    expect(run(["shot.4.jpeg", "shot.2.jpeg", "shot.10.jpeg"])).toEqual([
      "shot.2.jpeg",
      "shot.4.jpeg",
      "shot.10.jpeg",
    ]);
  });

  it("preserves original order when no pattern matches", () => {
    expect(run(["alpha.png", "beta.png", "gamma.png"])).toEqual([
      "alpha.png",
      "beta.png",
      "gamma.png",
    ]);
  });

  it("returns a single item unchanged", () => {
    expect(run(["frame_001.png"])).toEqual(["frame_001.png"]);
  });

  it("places non-matching items after the sorted matched ones", () => {
    expect(run(["frame_002.png", "random.png", "frame_001.png"])).toEqual([
      "frame_001.png",
      "frame_002.png",
      "random.png",
    ]);
  });

  it("requires at least 2 matches to trigger sorting", () => {
    // Only one frame_NNN — should fall back to original order.
    expect(run(["frame_001.png", "alpha.png", "beta.png"])).toEqual([
      "frame_001.png",
      "alpha.png",
      "beta.png",
    ]);
  });
});
