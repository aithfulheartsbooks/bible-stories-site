import type { Book } from "@/app/books";

const EN_DASH = "\u2013";
const AGES = `3${EN_DASH}8`;

/** Google-style title budget. The shorter pattern is used only when the standard title is longer than this. */
export const BOOK_SEO_TITLE_LIMIT = 70;

const STANDARD_TAIL = ` Picture Book for Kids (Ages ${AGES}) | Faith Rivers`;
const SHORT_TAIL = ` Kids Picture Book (Ages ${AGES}) | Faith Rivers`;

const DESCRIPTION_MIN = 145;
const DESCRIPTION_MAX = 160;
const DESCRIPTION_TAIL = " Paperback & Kindle.";

/**
 * Concise one-sentence hooks for blurbs whose first sentence falls outside
 * the 145–160 character description budget. Wording stays with the blurb.
 */
const CONCISE_HOOKS: Record<string, string> = {
  "noah-and-gods-big-promise":
    "Noah trusted God's plan, and the rainbow kept His promise.",
  "david-and-the-giant":
    "Even when David felt small, God was bigger than the giant.",
  "moses-and-the-red-sea":
    "When the waters rise, Moses trusts God to make a way.",
  "esther-the-brave-queen":
    "Esther felt small, yet she found the courage to speak up.",
  "the-christmas-story":
    "The night Jesus was born, God came close because He loves us.",
  "josephs-colorful-coat":
    "God can bring good through hard days and brave forgiveness.",
  "the-easter-story":
    "A joyful story of Jesus' resurrection and God's greatest rescue.",
  "ruth-and-naomi":
    "Walk with Ruth and Naomi as God weaves faithful love into His plan.",
  "the-birth-of-moses":
    "A tiny basket on the Nile shows how God protects His children.",
  "elijah-and-the-still-small-voice":
    "Even brave Elijah can hear God's gentle, quiet voice.",
  "jesus-calms-the-storm":
    "When the waves rose, Jesus was right there in the boat.",
  "the-creation-story":
    "Little hearts see God's beautiful world, from light and sky to rest.",
  "the-armor-of-god":
    "God gives us truth, faith, and His Word for every adventure.",
  zacchaeus:
    "Jesus sees Zacchaeus in the tree, and His love changes everything.",
  "the-good-samaritan":
    "A kind helper on the road teaches children to love their neighbour.",
  "the-lost-sheep":
    "Jesus the shepherd searches until the one lost sheep is found.",
  "the-feeding-of-the-5000":
    "A small lunch becomes more than enough in Jesus' hands.",
  "adam-and-eve-in-the-garden":
    "A gentle garden story of God's beautiful, loving beginning.",
  "joshua-and-jericho":
    "God brings Jericho's walls down after Joshua trusts and obeys.",
  "the-fiery-furnace":
    "Shadrach, Meshach, and Abednego trust God and are never alone.",
  "the-prodigal-son":
    "A son comes home, and his father runs to forgive him with joy.",
  "jesus-welcomes-children":
    "Jesus welcomes children close and blesses them with love.",
  "the-wedding-at-cana":
    "Jesus fills empty jars with the very best at a wedding feast.",
  "hannahs-prayer-and-young-samuel":
    "Hannah prays, and Samuel learns to hear God's call.",
  "saul-becomes-paul":
    "A bright story of Jesus changing Saul and making his heart new.",
  "paul-and-silas-in-prison":
    "Paul and Silas sing at midnight, and God opens the doors.",
  "pentecost-the-holy-spirit-comes":
    "The Holy Spirit comes, and we are never alone.",
  "elisha-and-the-widows-oil":
    "The widow trusts God, and He fills every empty jar.",
  "tower-of-babel":
    "When people forget God, plans fall apart, yet He still leads in love.",
  "gideons-tiny-army":
    "A tiny army shows that God can use the small to do mighty things.",
  "nehemiah-builds-the-wall":
    "Nehemiah prays, plans, and trusts God to finish the wall.",
  "jesus-walks-on-water":
    "When we feel like we are sinking, Jesus reaches out His hand.",
  "lazarus-comes-out":
    "Jesus cares about our tears, and with Him there is always hope.",
};

export function bookSeoTitle(bookTitle: string): string {
  const standard = `${bookTitle}${STANDARD_TAIL}`;
  if (standard.length <= BOOK_SEO_TITLE_LIMIT) return standard;
  return `${bookTitle}${SHORT_TAIL}`;
}

function firstSentence(blurb: string): string {
  const trimmed = blurb.trim();
  const match = trimmed.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : trimmed;
}

function assembleDescription(bookTitle: string, hook: string): string {
  return `Illustrated ${bookTitle} Bible story picture book for ages ${AGES}. ${hook.trim()}${DESCRIPTION_TAIL}`;
}

export function bookStoryHook(book: Pick<Book, "slug" | "title" | "blurb">): string {
  const sentence = book.blurb ? firstSentence(book.blurb) : "";
  if (sentence) {
    const length = assembleDescription(book.title, sentence).length;
    if (length >= DESCRIPTION_MIN && length <= DESCRIPTION_MAX) return sentence;
  }

  const concise = CONCISE_HOOKS[book.slug];
  if (!concise) {
    throw new Error(`Missing concise story hook for ${book.slug}`);
  }
  return concise;
}

export function bookSeoDescription(book: Pick<Book, "slug" | "title" | "blurb">): string {
  const description = assembleDescription(book.title, bookStoryHook(book));
  if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
    throw new Error(
      `Book SEO description for ${book.slug} is ${description.length} characters`,
    );
  }
  return description;
}
