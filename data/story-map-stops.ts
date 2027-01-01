/**
 * Phase 1 story-map stops, keyed by book slug.
 * Phase 2 can add the remaining books here without changing the page shell.
 * `id` is the stable deep-link hash, e.g. /map#noah.
 */

export const STORY_MAP_BOOK_SLUGS = [
  "noah-and-gods-big-promise",
  "moses-and-the-red-sea",
  "daniel-and-the-lions",
] as const;

export type StoryMapBookSlug = (typeof STORY_MAP_BOOK_SLUGS)[number];

export const STORY_MAP_STOP_IDS = ["noah", "moses", "daniel"] as const;

export type StoryMapStopId = (typeof STORY_MAP_STOP_IDS)[number];

export type StoryMapStop = {
  id: StoryMapStopId;
  slug: StoryMapBookSlug;
  characterName: string;
  placeName: string;
  modernLocation: string;
  traditionalSite: boolean;
  traditionalLabel: string | null;
  scripture: string;
  story: string;
  wonder: string;
  latitude: number;
  longitude: number;
  openBiblePlace: string;
  pinAlt: string;
  sceneAlt: string;
  pinSource: string;
  sceneSource: string;
  printableHref: string | null;
  printableLabel: string | null;
};

export const STORY_MAP_STOPS: Record<StoryMapBookSlug, StoryMapStop> = {
  "noah-and-gods-big-promise": {
    id: "noah",
    slug: "noah-and-gods-big-promise",
    characterName: "Noah",
    placeName: "Mount Ararat",
    modernLocation: "eastern Turkey",
    traditionalSite: true,
    traditionalLabel: "traditional site",
    scripture: "Genesis 6–9 (KJV)",
    story:
      "God told Noah to build a big boat called an ark. Noah obeyed, and the animals came aboard two by two. It rained and rained, but God kept Noah's family safe. When the flood was over, God put a rainbow in the sky as His promise.",
    wonder: "What do you think the animals sounded like inside the ark?",
    latitude: 39.70289295384448,
    longitude: 44.29818047261773,
    openBiblePlace: "Ararat",
    pinAlt: "Noah, from Noah and God's Big Promise",
    sceneAlt: "Noah welcoming the animals onto the ark, from Noah and God's Big Promise",
    pinSource: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg",
    sceneSource: "public/play/puzzles/drive/noah-and-gods-big-promise.jpg",
    printableHref: "/resources/noah-and-gods-big-promise-coloring-page.pdf",
    printableLabel: "Free coloring page",
  },
  "moses-and-the-red-sea": {
    id: "moses",
    slug: "moses-and-the-red-sea",
    characterName: "Moses",
    placeName: "The Red Sea crossing",
    modernLocation: "exact place unknown",
    traditionalSite: true,
    traditionalLabel: "traditional site",
    scripture: "Exodus 14 (KJV)",
    story:
      "God's people were leaving Egypt, and the Red Sea was in front of them. Moses lifted his rod, and God made a dry path right through the water! Everyone walked across safely, and they sang to thank God.",
    wonder: "How would it feel to walk between walls of water?",
    latitude: 29.94658,
    longitude: 32.425144,
    openBiblePlace: "Pi-hahiroth",
    pinAlt: "Moses, from Moses and the Red Sea",
    sceneAlt: "God's people standing at the Red Sea, from Moses and the Red Sea",
    pinSource: "public/covers/moses.png",
    sceneSource: "public/play/puzzles/drive/moses-and-the-red-sea.jpg",
    printableHref: "/resources/moses-and-the-red-sea-coloring-page.pdf",
    printableLabel: "Free coloring page",
  },
  "daniel-and-the-lions": {
    id: "daniel",
    slug: "daniel-and-the-lions",
    characterName: "Daniel",
    placeName: "Babylon",
    modernLocation: "near Hillah in modern Iraq",
    traditionalSite: false,
    traditionalLabel: null,
    scripture: "Daniel 6 (KJV)",
    story:
      "Daniel loved God and prayed to Him every day, even when the king's new law said not to. Daniel was put in a den of hungry lions. But God sent His angel to shut the lions' mouths, and in the morning Daniel was safe!",
    wonder: "What would you like to talk to God about today?",
    latitude: 32.53650368616845,
    longitude: 44.42088287373876,
    openBiblePlace: "Babylon",
    pinAlt: "Daniel, from Daniel and the Lions",
    sceneAlt: "Daniel praying in the lions' den, from Daniel and the Lions",
    pinSource: "public/play/puzzles/drive/daniel-and-the-lions.jpg",
    sceneSource: "public/play/puzzles/drive/daniel-and-the-lions.jpg",
    printableHref: "/resources/daniel-and-the-lions-coloring-page.pdf",
    printableLabel: "Free coloring page",
  },
};

export const STORY_MAP_STOP_LIST: readonly StoryMapStop[] = STORY_MAP_BOOK_SLUGS.map(
  (slug) => STORY_MAP_STOPS[slug],
);
