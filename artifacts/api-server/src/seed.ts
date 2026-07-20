import { db, flipbooksTable, flipbookFramesTable } from "@workspace/db";
import { sql } from "drizzle-orm";

function id(prefix: string, i: number) {
  return `${prefix}_seed_${i}_${Math.random().toString(36).slice(2, 8)}`;
}

type SampleFrame = { name: string; mediaUrl?: string };
type Sample = { name: string; frames: (string | SampleFrame)[] };

const AXOLOTL_CAPYBARA_FRAMES: SampleFrame[] = [
  { name: "kling_20260419_axolotl_capybara_3978_0_01", mediaUrl: "/objects/uploads/a0d39b55-2cde-415a-bdae-5c166dd017a4" },
  { name: "kling_20260419_axolotl_capybara_3978_0_02", mediaUrl: "/objects/uploads/559c40e4-f37f-4e87-abd8-f0352c44a4bb" },
  { name: "kling_20260419_axolotl_capybara_3978_0_03", mediaUrl: "/objects/uploads/1ceac751-b637-43ef-b7b0-658253fa5db3" },
  { name: "kling_20260419_axolotl_capybara_3978_0_04", mediaUrl: "/objects/uploads/e983634c-b51b-4a1b-b082-b93509e37429" },
  { name: "kling_20260419_axolotl_capybara_3978_0_05", mediaUrl: "/objects/uploads/6792533e-d267-4833-b45f-307776b576ea" },
  { name: "kling_20260419_axolotl_capybara_3978_0_06", mediaUrl: "/objects/uploads/9ad6d1cb-838d-41e7-ace5-2904e9d4f4a1" },
  { name: "kling_20260419_axolotl_capybara_3978_0_07", mediaUrl: "/objects/uploads/84cc0852-4b63-4751-aa43-1b76e3f9ad4a" },
  { name: "kling_20260419_axolotl_capybara_3978_0_08", mediaUrl: "/objects/uploads/885a74e2-e933-480a-bf84-f5521ea3a8a0" },
  { name: "kling_20260419_axolotl_capybara_3978_0_09", mediaUrl: "/objects/uploads/8c4d8ffc-c19d-499c-aeb2-d3f3a3cc63b8" },
  { name: "kling_20260419_axolotl_capybara_3978_0_10", mediaUrl: "/objects/uploads/86a26345-ac65-4724-840b-43a27c3e4ac5" },
  { name: "kling_20260419_axolotl_capybara_3978_0_11", mediaUrl: "/objects/uploads/5ba86496-c31f-461b-8bac-fe6376a7d7fe" },
  { name: "kling_20260419_axolotl_capybara_3978_0_12", mediaUrl: "/objects/uploads/cceb0e48-7e76-4997-a3a6-091b35e8c39c" },
  { name: "kling_20260419_axolotl_capybara_3978_0_13", mediaUrl: "/objects/uploads/2fdbb9ac-4927-4aa7-aa16-a97745db51a3" },
  { name: "kling_20260419_axolotl_capybara_3978_0_14", mediaUrl: "/objects/uploads/80f3c007-4f5d-4075-bcb4-cbcc211e9b51" },
  { name: "kling_20260419_axolotl_capybara_3978_0_15", mediaUrl: "/objects/uploads/8c6d3afc-97ca-45ec-b9f3-84403efb23f5" },
  { name: "kling_20260419_axolotl_capybara_3978_0_16", mediaUrl: "/objects/uploads/2e40b776-15d1-4aa3-8742-f054bb84d262" },
  { name: "kling_20260419_axolotl_capybara_3978_0_17", mediaUrl: "/objects/uploads/278c9eed-38f4-4148-be00-0164c57ccee3" },
  { name: "kling_20260419_axolotl_capybara_3978_0_18", mediaUrl: "/objects/uploads/f1cb1174-2be6-4440-9400-b9b8dcf11d4c" },
  { name: "kling_20260419_axolotl_capybara_3978_0_19", mediaUrl: "/objects/uploads/eef559f3-e354-4c8d-abfa-7d448561a36e" },
  { name: "kling_20260419_axolotl_capybara_3978_0_20", mediaUrl: "/objects/uploads/6be74001-1469-4ac4-aba7-ba1923ce2638" },
];

const SAMPLES: Sample[] = [
  {
    name: "Bouncing Ball",
    frames: ["A ball lifts", "A ball arcs", "A ball lands", "A ball squashes", "A ball rebounds", "A ball settles"],
  },
  {
    name: "Sunrise",
    frames: ["Dark horizon", "First glow", "Pink sky", "Sun peeks", "Golden hour", "Full daylight"],
  },
  {
    name: "Galloping Horse",
    frames: ["Stand", "Leap", "Stretch", "Tuck", "Land", "Stride"],
  },
  {
    name: "Blooming Flower",
    frames: ["Bud", "Crack", "Petals open", "Half-bloom", "Full bloom", "Bee arrives"],
  },
  {
    name: "Axolotl and Capybara",
    frames: AXOLOTL_CAPYBARA_FRAMES,
  },
];

async function main() {
  const [{ c }] = (await db.select({ c: sql<number>`count(*)::int` }).from(flipbooksTable)) as Array<{ c: number }>;
  if (c > 0) {
    console.log(`Already have ${c} flipbooks; skipping seed.`);
    process.exit(0);
  }
  for (let i = 0; i < SAMPLES.length; i++) {
    const sample = SAMPLES[i]!;
    const fbId = id("fb", i);
    await db.insert(flipbooksTable).values({
      id: fbId,
      name: sample.name,
      ownerUserId: "seed",
    });
    const frames = sample.frames.map((entry, fi) => {
      const f: SampleFrame = typeof entry === "string" ? { name: entry } : entry;
      return {
        id: id("fr", fi),
        flipbookId: fbId,
        position: fi + 1,
        name: f.name,
        mediaUrl:
          f.mediaUrl ?? `https://picsum.photos/seed/${encodeURIComponent(sample.name + "-" + fi)}/600/400`,
        mediaType: "image",
      };
    });
    await db.insert(flipbookFramesTable).values(frames);
    console.log(`Seeded ${sample.name} with ${frames.length} frames`);
  }
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
