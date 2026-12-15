import { books, type Book } from "@/app/books";
import { notFound } from "next/navigation";
import Image from "next/image";
import BookPageNav from "@/components/BookPageNav";
import SoundButton from "@/components/SoundButton";
import BookPeek from "@/components/BookPeek";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";

type Theme = {
  pageClass: string;
  quoteClass: string;
  badgeClass: string;
  glowClass: string;
  quote: string;
  art: "rainbow" | "hills" | "sea" | "default";
  icons: { emoji: string; label: string }[];
};

const themes: Record<string, Theme> = {
  "noah-and-gods-big-promise": {
    pageClass: "bg-gradient-to-b from-sky via-cream to-sage",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-gold/30",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-blue-300/30",
    quote: "When the storms come, God's promises always shine like a rainbow.",
    art: "rainbow",
    icons: [
      { emoji: "🌈", label: "Promise" },
      { emoji: "🕊️", label: "Peace" },
      { emoji: "❤️", label: "Trust" },
    ],
  },
  "david-and-the-giant": {
    pageClass: "bg-gradient-to-b from-peach via-cream to-gold/30",
    quoteClass: "bg-gradient-to-r from-peach/80 via-cream to-gold/40",
    badgeClass: "bg-gold/30 text-chestnut-soft",
    glowClass: "bg-gold/30",
    quote: "Even when we feel small, faith gives us courage to face the biggest giants.",
    art: "hills",
    icons: [
      { emoji: "🐑", label: "Shepherd" },
      { emoji: "🪨", label: "Courage" },
      { emoji: "⭐", label: "Faith" },
    ],
  },
  "moses-and-the-red-sea": {
    pageClass: "bg-gradient-to-b from-sky via-blue-50 to-cream",
    quoteClass: "bg-gradient-to-r from-sky/80 via-cream to-blue-100",
    badgeClass: "bg-sky/80 text-chestnut-soft",
    glowClass: "bg-sky/50",
    quote: "When there seems to be no way, God can make a way through the sea.",
    art: "sea",
    icons: [
      { emoji: "🌊", label: "Miracle" },
      { emoji: "🧭", label: "Leader" },
      { emoji: "🙏", label: "Faith" },
    ],
  },
  "jonah-and-the-big-fish": {
    pageClass: "bg-gradient-to-b from-sky via-blue-50 to-cream",
    quoteClass: "bg-gradient-to-r from-sky/80 via-cream to-sage/40",
    badgeClass: "bg-sky/80 text-chestnut-soft",
    glowClass: "bg-sky/50",
    quote: "Even when Jonah ran away, God gave him a second chance and guided him back with love.",
    art: "sea",
    icons: [
      { emoji: "🐟", label: "Big Fish" },
      { emoji: "🌊", label: "Adventure" },
      { emoji: "💙", label: "Second Chance" },
    ],
  },
  "daniel-and-the-lions": {
    pageClass: "bg-gradient-to-b from-gold/30 via-cream to-peach/40",
    quoteClass: "bg-gradient-to-r from-gold/40 via-cream to-peach/70",
    badgeClass: "bg-gold/40 text-chestnut-soft",
    glowClass: "bg-gold/40",
    quote: "Daniel prayed with a brave heart, and God was with him among the lions.",
    art: "hills",
    icons: [
      { emoji: "🦁", label: "Lions" },
      { emoji: "🙏", label: "Prayer" },
      { emoji: "💛", label: "Courage" },
    ],
  },
  "esther-the-brave-queen": {
    pageClass: "bg-gradient-to-b from-pink-soft/60 via-cream to-lavender/50",
    quoteClass: "bg-gradient-to-r from-pink-soft/50 via-cream to-lavender/50",
    badgeClass: "bg-pink-soft/70 text-chestnut-soft",
    glowClass: "bg-pink-soft/50",
    quote: "Esther used her brave voice to help others at just the right time.",
    art: "default",
    icons: [
      { emoji: "👑", label: "Courage" },
      { emoji: "✨", label: "Purpose" },
      { emoji: "🙏", label: "Faith" },
    ],
  },
  "the-christmas-story": {
    pageClass: "bg-gradient-to-b from-twilight via-sky/60 to-cream",
    quoteClass: "bg-gradient-to-r from-twilight/40 via-cream to-gold/40",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "God came close in love, and the whole world was given the greatest gift.",
    art: "default",
    icons: [
      { emoji: "\u2b50", label: "Wonder" },
      { emoji: "\u{1f476}", label: "Gift" },
      { emoji: "\u2764\ufe0f", label: "Love" },
    ],
  },
  "josephs-colorful-coat": {
    pageClass: "bg-gradient-to-b from-sky via-cream to-sage/60",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-gold/35",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/45",
    quote: "Even when life turned upside down, God was working everything around for good.",
    art: "hills",
    icons: [
      { emoji: "\u2728", label: "Hope" },
      { emoji: "\u{1f308}", label: "Color" },
      { emoji: "\u2764\ufe0f", label: "Forgiveness" },
    ],
  },
  "the-easter-story": {
    pageClass: "bg-gradient-to-b from-sky/70 via-cream to-gold/30",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-gold/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "The tomb is empty, and God's love has made the greatest rescue.",
    art: "default",
    icons: [
      { emoji: "\u2728", label: "Joy" },
      { emoji: "\u2764\ufe0f", label: "Love" },
      { emoji: "\u2b50", label: "Hope" },
    ],
  },
  "ruth-and-naomi": {
    pageClass: "bg-gradient-to-b from-golden-hour via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sage/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "Where you go, I will go. Faithful love can shine through every hard road.",
    art: "hills",
    icons: [
      { emoji: "\u{1f33e}", label: "Harvest" },
      { emoji: "\u2764\ufe0f", label: "Loyal Love" },
      { emoji: "\u2b50", label: "Faith" },
    ],
  },
  "the-birth-of-moses": {
    pageClass: "bg-gradient-to-b from-sky/80 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-gold/30",
    badgeClass: "bg-sky/75 text-chestnut-soft",
    glowClass: "bg-sky/45",
    quote: "God watched over baby Moses from the very beginning.",
    art: "sea",
    icons: [
      { emoji: "\u{1f9fa}", label: "Basket" },
      { emoji: "\u{1f30a}", label: "Nile" },
      { emoji: "\u2764\ufe0f", label: "Protection" },
    ],
  },
  "solomon-and-wisdom": {
    pageClass: "bg-gradient-to-b from-gold/30 via-cream to-lavender/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-lavender/45",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "Solomon asked God for wisdom, and God gave generously.",
    art: "hills",
    icons: [
      { emoji: "\u{1f451}", label: "King" },
      { emoji: "\u{1f4a1}", label: "Wisdom" },
      { emoji: "\u{1f64f}", label: "Prayer" },
    ],
  },
  "elijah-and-the-still-small-voice": {
    pageClass: "bg-gradient-to-b from-twilight via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-twilight/35 via-cream to-sage/40",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/45",
    quote: "God was not in the noise, but in the gentle whisper.",
    art: "hills",
    icons: [
      { emoji: "\u{1f32c}\ufe0f", label: "Wind" },
      { emoji: "\u{1f525}", label: "Fire" },
      { emoji: "\u{1f442}", label: "Listen" },
    ],
  },
  "jesus-calms-the-storm": {
    pageClass: "bg-gradient-to-b from-sky via-blue-50 to-cream",
    quoteClass: "bg-gradient-to-r from-sky/80 via-cream to-blue-100",
    badgeClass: "bg-sky/80 text-chestnut-soft",
    glowClass: "bg-sky/50",
    quote: "Even the wind and waves obey Jesus.",
    art: "sea",
    icons: [
      { emoji: "\u{1f30a}", label: "Storm" },
      { emoji: "\u26f5", label: "Boat" },
      { emoji: "\u{1f54a}\ufe0f", label: "Peace" },
    ],
  },
  "the-creation-story": {
    pageClass: "bg-gradient-to-b from-sky/70 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-gold/35",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-gold/35",
    quote: "In the beginning, God made everything good.",
    art: "rainbow",
    icons: [
      { emoji: "\u2600\ufe0f", label: "Light" },
      { emoji: "\u{1f33f}", label: "Life" },
      { emoji: "\u{1f30d}", label: "Creation" },
    ],
  },
  "the-armor-of-god": {
    pageClass: "bg-gradient-to-b from-gold/30 via-cream to-sky/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sky/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/35",
    quote: "God gives us what we need for every brave adventure.",
    art: "hills",
    icons: [
      { emoji: "\u{1f6e1}\ufe0f", label: "Shield" },
      { emoji: "\u26d1\ufe0f", label: "Helmet" },
      { emoji: "\u2728", label: "Truth" },
    ],
  },
  zacchaeus: {
    pageClass: "bg-gradient-to-b from-sage/50 via-cream to-gold/30",
    quoteClass: "bg-gradient-to-r from-sage/45 via-cream to-gold/35",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/40",
    quote: "Jesus sees every heart and calls each one by name.",
    art: "hills",
    icons: [
      { emoji: "\u{1f333}", label: "Tree" },
      { emoji: "\u2764\ufe0f", label: "Seen" },
      { emoji: "\u2728", label: "Changed" },
    ],
  },
  "the-good-samaritan": {
    pageClass: "bg-gradient-to-b from-peach/55 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-peach/55 via-cream to-sage/35",
    badgeClass: "bg-peach/70 text-chestnut-soft",
    glowClass: "bg-peach/45",
    quote: "Love stops to help, even when the road is hard.",
    art: "hills",
    icons: [
      { emoji: "\u2764\ufe0f", label: "Love" },
      { emoji: "\u{1f9fa}", label: "Care" },
      { emoji: "\u2728", label: "Kindness" },
    ],
  },
  "the-lost-sheep": {
    pageClass: "bg-gradient-to-b from-sage/55 via-cream to-gold/25",
    quoteClass: "bg-gradient-to-r from-sage/45 via-cream to-gold/30",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/45",
    quote: "Jesus comes to find you and carries you home with joy.",
    art: "hills",
    icons: [
      { emoji: "\u{1f411}", label: "Sheep" },
      { emoji: "\u2728", label: "Found" },
      { emoji: "\u2764\ufe0f", label: "Loved" },
    ],
  },
  "the-feeding-of-the-5000": {
    pageClass: "bg-gradient-to-b from-gold/35 via-cream to-sky/35",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sage/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/40",
    quote: "When we offer what we have, Jesus makes more than enough.",
    art: "hills",
    icons: [
      { emoji: "\u{1f35e}", label: "Bread" },
      { emoji: "\u{1f41f}", label: "Fish" },
      { emoji: "\u{1f9fa}", label: "Enough" },
    ],
  },
  "adam-and-eve-in-the-garden": {
    pageClass: "bg-gradient-to-b from-sage/55 via-cream to-gold/30",
    quoteClass: "bg-gradient-to-r from-sage/45 via-cream to-gold/35",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/45",
    quote: "God made a beautiful garden and loved His children from the beginning.",
    art: "rainbow",
    icons: [
      { emoji: "\u{1f33f}", label: "Garden" },
      { emoji: "\u2600\ufe0f", label: "Beginning" },
      { emoji: "\u2764\ufe0f", label: "Loved" },
    ],
  },
  "the-wedding-at-cana": {
    pageClass: "bg-gradient-to-b from-gold/30 via-cream to-peach/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-peach/45",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/40",
    quote: "Jesus cares about everyday joys and brings the very best.",
    art: "hills",
    icons: [
      { emoji: "\u{1f3fa}", label: "Jars" },
      { emoji: "\u2728", label: "Wonder" },
      { emoji: "\u{1f389}", label: "Joy" },
    ],
  },
  "hannahs-prayer-and-young-samuel": {
    pageClass: "bg-gradient-to-b from-twilight/45 via-cream to-gold/25",
    quoteClass: "bg-gradient-to-r from-twilight/30 via-cream to-gold/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/35",
    quote: "God hears every prayer and speaks to little hearts too.",
    art: "default",
    icons: [
      { emoji: "\u{1f6e2}\ufe0f", label: "Prayer" },
      { emoji: "\u{1fa94}", label: "Lamp" },
      { emoji: "\u{1f442}", label: "Listening" },
    ],
  },
  "saul-becomes-paul": {
    pageClass: "bg-gradient-to-b from-gold/35 via-cream to-sky/35",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sky/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "No heart is too far for Jesus to make new.",
    art: "hills",
    icons: [
      { emoji: "\u2600\ufe0f", label: "Light" },
      { emoji: "\u2764\ufe0f", label: "Changed" },
      { emoji: "\u2728", label: "New" },
    ],
  },
  "paul-and-silas-in-prison": {
    pageClass: "bg-gradient-to-b from-twilight/45 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-twilight/35 via-cream to-gold/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/40",
    quote: "You can sing in hard places, and God hears every song.",
    art: "default",
    icons: [
      { emoji: "\u{1f3b5}", label: "Song" },
      { emoji: "\u{1f513}", label: "Freedom" },
      { emoji: "\u{1f31f}", label: "Joy" },
    ],
  },
  "pentecost-the-holy-spirit-comes": {
    pageClass: "bg-gradient-to-b from-gold/35 via-cream to-peach/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sky/30",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "The Helper is here. You are never alone.",
    art: "default",
    icons: [
      { emoji: "\u{1f525}", label: "Spirit" },
      { emoji: "\u{1f32c}\ufe0f", label: "Wind" },
      { emoji: "\u{1f54a}\ufe0f", label: "Helper" },
    ],
  },
  "elisha-and-the-widows-oil": {
    pageClass: "bg-gradient-to-b from-gold/35 via-cream to-peach/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-peach/40",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "Bring what you have. Trust God. He will fill every empty jar.",
    art: "hills",
    icons: [
      { emoji: "\u{1f3fa}", label: "Jars" },
      { emoji: "\u2728", label: "Provision" },
      { emoji: "\u2764\ufe0f", label: "Trust" },
    ],
  },
  "tower-of-babel": {
    pageClass: "bg-gradient-to-b from-sky/35 via-cream to-gold/35",
    quoteClass: "bg-gradient-to-r from-sky/30 via-cream to-gold/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-sky/35",
    quote: "Trust in the Lord with all your heart.",
    art: "hills",
    icons: [
      { emoji: "\u{1f3d7}\ufe0f", label: "Tower" },
      { emoji: "\u2601\ufe0f", label: "Clouds" },
      { emoji: "\u2764\ufe0f", label: "Trust" },
    ],
  },
  "gideons-tiny-army": {
    pageClass: "bg-gradient-to-b from-gold/35 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-gold/35 via-cream to-sage/35",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-gold/45",
    quote: "With God on your side, you are enough.",
    art: "hills",
    icons: [
      { emoji: "\u{1f525}", label: "Torch" },
      { emoji: "\u{1f6e1}\ufe0f", label: "Courage" },
      { emoji: "\u2728", label: "Mighty" },
    ],
  },
  "nehemiah-builds-the-wall": {
    pageClass: "bg-gradient-to-b from-peach/40 via-cream to-sage/45",
    quoteClass: "bg-gradient-to-r from-peach/35 via-cream to-gold/30",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-peach/45",
    quote: "Pray first, plan carefully, and don't give up.",
    art: "hills",
    icons: [
      { emoji: "\u{1f9f1}", label: "Wall" },
      { emoji: "\u{1f64f}", label: "Prayer" },
      { emoji: "\u{1f4aa}", label: "Strength" },
    ],
  },
  "jesus-walks-on-water": {
    pageClass: "bg-gradient-to-b from-sky/45 via-cream to-twilight/35",
    quoteClass: "bg-gradient-to-r from-sky/35 via-cream to-twilight/30",
    badgeClass: "bg-sky/45 text-chestnut-soft",
    glowClass: "bg-sky/45",
    quote: "When you feel like you're sinking, call out to Jesus.",
    art: "default",
    icons: [
      { emoji: "\u{1f30a}", label: "Water" },
      { emoji: "\u{1f91d}", label: "Jesus Helps" },
      { emoji: "\u2764\ufe0f", label: "Faith" },
    ],
  },
  "lazarus-comes-out": {
    pageClass: "bg-gradient-to-b from-sage/40 via-cream to-gold/30",
    quoteClass: "bg-gradient-to-r from-sage/35 via-cream to-gold/30",
    badgeClass: "bg-gold/35 text-chestnut-soft",
    glowClass: "bg-sage/45",
    quote: "With Jesus, it is never too late.",
    art: "hills",
    icons: [
      { emoji: "\u{1faa8}", label: "Stone" },
      { emoji: "\u2728", label: "Life" },
      { emoji: "\u{1f33f}", label: "Hope" },
    ],
  },
  "book-05-coming-soon": {
    pageClass: "bg-gradient-to-b from-golden-hour via-cream to-sunset/30",
    quoteClass: "bg-gradient-to-r from-peach/70 via-cream to-gold/40",
    badgeClass: "bg-gold/40 text-chestnut-soft",
    glowClass: "bg-gold/40",
    quote: "A new adventure is on its way. Stay tuned!",
    art: "default",
    icons: [
      { emoji: "✨", label: "New" },
      { emoji: "🌟", label: "Wonder" },
      { emoji: "💛", label: "Joy" },
    ],
  },
  "book-06-coming-soon": {
    pageClass: "bg-gradient-to-b from-twilight via-cream to-lavender/40",
    quoteClass: "bg-gradient-to-r from-sky/70 via-cream to-lavender/50",
    badgeClass: "bg-sky/60 text-chestnut-soft",
    glowClass: "bg-sky/40",
    quote: "Another wonderful story is waiting for you.",
    art: "default",
    icons: [
      { emoji: "📖", label: "Story" },
      { emoji: "🌙", label: "Dream" },
      { emoji: "💜", label: "Faith" },
    ],
  },
  "book-11-coming-soon": {
    pageClass: "bg-gradient-to-b from-sky/70 via-cream to-sky/30",
    quoteClass: "bg-gradient-to-r from-sky/80 via-cream to-blue/50",
    badgeClass: "bg-sky/70 text-chestnut-soft",
    glowClass: "bg-sky/30",
    quote: "A bright new story is on its way!",
    art: "default",
    icons: [
      { emoji: "☀️", label: "Bright" },
      { emoji: "🌈", label: "Promise" },
      { emoji: "💙", label: "Hope" },
    ],
  },
  "book-12-coming-soon": {
    pageClass: "bg-gradient-to-b from-cream via-peach/60 to-sage/40",
    quoteClass: "bg-gradient-to-r from-cream via-peach/70 to-sage/50",
    badgeClass: "bg-sage/70 text-chestnut-soft",
    glowClass: "bg-sage/30",
    quote: "A wonderful journey of faith awaits.",
    art: "default",
    icons: [
      { emoji: "🌿", label: "Growth" },
      { emoji: "🙏", label: "Faith" },
      { emoji: "💚", label: "Trust" },
    ],
  },
};

const defaultTheme: Theme = {
  pageClass: "bg-gradient-to-b from-cream via-peach/40 to-sage/50",
  quoteClass: "bg-gradient-to-r from-cream to-peach/40",
  badgeClass: "bg-sage/70 text-chestnut-soft",
  glowClass: "bg-gold/20",
  quote: "A gentle Bible story made with love for little hearts.",
  art: "default",
  icons: [
    { emoji: "📖", label: "Story" },
    { emoji: "❤️", label: "Heart" },
    { emoji: "✨", label: "Faith" },
  ],
};

const iconCardClasses = [
  "bg-gradient-to-br from-sky/55 via-cream/85 to-white/70 ring-sky/25",
  "bg-gradient-to-br from-gold/35 via-cream/85 to-peach/30 ring-gold/25",
  "bg-gradient-to-br from-sage/45 via-cream/85 to-lavender/25 ring-sage/25",
];

export function generateStaticParams() {
  return books.map((book) => ({ slug: book.slug }));
}

export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const book = books.find((b) => b.slug === params.slug);

  if (!book) {
    return {
      title: "Book Not Found | Bible Stories for Little Hearts",
    };
  }

  const description =
    book.blurb ||
    "A gentle Bible story made with love for little hearts ages 3 to 8.";

  return pageMetadata({
    path: `/book/${book.slug}`,
    title: `${book.title} | Bible Stories for Little Hearts`,
    description,
    openGraph: {
      title: book.title,
      description,
      type: "website",
      images: book.coverImage
        ? [
            {
              url: book.coverImage,
              alt: `${book.title} book cover`,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${book.title} | Bible Stories for Little Hearts`,
      description,
      images: book.coverImage ? [book.coverImage] : undefined,
    },
  });
}

function StorybookArt({ art }: { art: Theme["art"] }) {
  if (art === "rainbow") {
    return (
      <>
        <div className="pointer-events-none absolute left-1/2 top-20 h-36 w-[520px] -translate-x-1/2 rounded-t-full border-[18px] border-b-0 border-pink-soft/80 opacity-80" />
        <div className="pointer-events-none absolute left-1/2 top-[92px] h-32 w-[460px] -translate-x-1/2 rounded-t-full border-[16px] border-b-0 border-gold/70 opacity-80" />
        <div className="pointer-events-none absolute left-1/2 top-[104px] h-28 w-[400px] -translate-x-1/2 rounded-t-full border-[14px] border-b-0 border-sage/80 opacity-80" />
        <div className="pointer-events-none absolute left-1/2 top-[115px] h-24 w-[340px] -translate-x-1/2 rounded-t-full border-[12px] border-b-0 border-sky/90 opacity-80" />
      </>
    );
  }

  if (art === "hills") {
    return (
      <>
        <div className="pointer-events-none absolute right-14 top-20 h-28 w-28 rounded-full bg-gold/60 blur-sm animate-bob" />
        <div className="pointer-events-none absolute bottom-0 left-[-8%] h-48 w-[60%] rounded-t-full bg-sage/60" />
        <div className="pointer-events-none absolute bottom-[-20px] right-[-10%] h-56 w-[65%] rounded-t-full bg-gold/25" />
      </>
    );
  }

  if (art === "sea") {
    return (
      <>
        <div className="pointer-events-none absolute left-[-12%] top-[22%] h-[520px] w-[36%] rounded-r-full bg-sky/65 blur-sm animate-bob" />
        <div className="pointer-events-none absolute right-[-12%] top-[22%] h-[520px] w-[36%] rounded-l-full bg-sky/65 blur-sm animate-bob" style={{ animationDelay: "0.5s" }} />
        <div className="pointer-events-none absolute bottom-0 left-0 h-28 w-full bg-gradient-to-t from-sky/70 to-transparent" />
      </>
    );
  }

  return null;
}

function MovingStoryCharacters({ slug }: { slug: string }) {
  if (slug === "noah-and-gods-big-promise") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Noah story animals">
        <SoundButton className="story-character walk-path-a left-[5%] top-[52%] text-3xl sm:left-[10%] sm:text-5xl" label="Bouncing elephant" src="/sounds/sheep.mp3">🐘</SoundButton>
        <SoundButton className="story-character walk-path-b right-[5%] top-[46%] text-3xl sm:right-[12%] sm:text-5xl" label="Bouncing giraffe" src="/sounds/sheep.mp3" delay="0.8s">🦒</SoundButton>
        <SoundButton className="story-character float-path-a left-[18%] top-[18%] text-2xl sm:text-4xl" label="Flying dove" src="/sounds/bird.mp3">🕊️</SoundButton>
        <SoundButton className="story-character float-path-b right-[18%] top-[24%] text-2xl sm:text-4xl" label="Flying duck" src="/sounds/bird.mp3" delay="1.2s">🦆</SoundButton>
      </div>
    );
  }

  if (slug === "david-and-the-giant") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive David story animals">
        <SoundButton className="story-character walk-path-a left-[7%] bottom-[13%] text-3xl sm:left-[13%] sm:text-5xl" label="Walking sheep" src="/sounds/sheep.mp3">🐑</SoundButton>
        <SoundButton className="story-character walk-path-b right-[6%] bottom-[18%] text-3xl sm:right-[14%] sm:text-5xl" label="Walking sheep" src="/sounds/sheep.mp3" delay="0.9s">🐑</SoundButton>
        <SoundButton className="story-character float-path-c left-[20%] top-[24%] text-xl sm:text-3xl" label="Moving stone" src="/sounds/sheep.mp3">🪨</SoundButton>
        <SoundButton className="story-character float-path-d right-[20%] top-[18%] text-2xl sm:text-4xl" label="Twinkling star" src="/sounds/bird.mp3" delay="0.7s">⭐</SoundButton>
      </div>
    );
  }

  if (slug === "moses-and-the-red-sea") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Moses sea animals">
        <SoundButton className="story-character swim-path-a left-[5%] top-[46%] text-3xl sm:left-[12%] sm:text-5xl" label="Swimming fish" src="/sounds/water.mp3">🐟</SoundButton>
        <SoundButton className="story-character swim-path-b right-[7%] top-[55%] text-3xl sm:right-[13%] sm:text-5xl" label="Swimming fish" src="/sounds/water.mp3" delay="0.8s">🐠</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[15%] text-2xl sm:text-4xl" label="Sparkle" src="/sounds/bird.mp3">✨</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] top-[20%] text-2xl sm:text-4xl" label="Moving wave" src="/sounds/water.mp3" delay="0.6s">🌊</SoundButton>
      </div>
    );
  }

  if (slug === "jonah-and-the-big-fish") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Jonah sea animals">
        <SoundButton className="story-character swim-path-a left-[4%] top-[38%] text-3xl sm:left-[9%] sm:text-5xl" label="Swimming fish" src="/sounds/water.mp3">🐟</SoundButton>
        <SoundButton className="story-character swim-path-b right-[5%] top-[47%] text-3xl sm:right-[10%] sm:text-5xl" label="Swimming fish" src="/sounds/water.mp3" delay="0.7s">🐠</SoundButton>
        <SoundButton className="story-character swim-path-a left-[14%] bottom-[18%] text-2xl sm:text-4xl" label="Little swimming fish" src="/sounds/water.mp3" delay="1.3s">🐟</SoundButton>
        <SoundButton className="story-character float-path-d right-[15%] bottom-[20%] text-2xl sm:text-4xl" label="Bubbling wave" src="/sounds/water.mp3" delay="0.4s">🌊</SoundButton>
      </div>
    );
  }

  if (slug === "daniel-and-the-lions") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Daniel lions">
        <SoundButton className="story-character lion-path-a left-[5%] bottom-[16%] text-4xl sm:left-[11%] sm:text-6xl" label="Gentle lion" src="/sounds/lion.wav">🦁</SoundButton>
        <SoundButton className="story-character lion-path-b right-[5%] bottom-[18%] text-4xl sm:right-[12%] sm:text-6xl" label="Gentle lion" src="/sounds/lion.wav" delay="0.8s">🦁</SoundButton>
        <SoundButton className="story-character float-path-c left-[20%] top-[24%] text-2xl sm:text-4xl" label="Faithful prayer" src="/sounds/bird.mp3" delay="0.4s">🙏</SoundButton>
        <SoundButton className="story-character float-path-d right-[20%] top-[22%] text-2xl sm:text-4xl" label="Golden sparkle" src="/sounds/bird.mp3" delay="1s">✨</SoundButton>
      </div>
    );
  }

  if (slug === "esther-the-brave-queen") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Esther story sparkles">
        <SoundButton className="story-character float-path-a left-[12%] top-[24%] text-3xl sm:text-5xl" label="Crown melody" src="/sounds/bird.mp3">👑</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Golden sparkle" src="/sounds/bird.mp3" delay="0.8s">✨</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Faithful prayer" src="/sounds/bird.mp3" delay="0.4s">🙏</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Brave heart" src="/sounds/bird.mp3" delay="1s">💛</SoundButton>
      </div>
    );
  }

  if (slug === "the-christmas-story") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Christmas story lights">
        <SoundButton className="story-character float-path-a left-[12%] top-[18%] text-3xl sm:text-5xl" label="Bethlehem star" src="/sounds/bird.mp3">{"\u2b50"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[24%] text-3xl sm:text-5xl" label="Golden light" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Gift of love" src="/sounds/bird.mp3" delay="0.4s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Joyful wonder" src="/sounds/bird.mp3" delay="1s">{"\u{1f476}"}</SoundButton>
      </div>
    );
  }

  if (slug === "josephs-colorful-coat") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Joseph story colors">
        <SoundButton className="story-character float-path-a left-[10%] top-[25%] text-3xl sm:text-5xl" label="Colorful promise" src="/sounds/bird.mp3">{"\u{1f308}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Bright hope" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[12%] bottom-[16%] text-3xl sm:text-5xl" label="Gentle field sound" src="/sounds/sheep.mp3" delay="0.4s">{"\u2b50"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Forgiving heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-easter-story") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Easter story joy">
        <SoundButton className="story-character float-path-a left-[12%] top-[20%] text-3xl sm:text-5xl" label="Resurrection light" src="/sounds/bird.mp3">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[24%] text-3xl sm:text-5xl" label="Bright hope" src="/sounds/bird.mp3" delay="0.8s">{"\u2b50"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Love wins" src="/sounds/bird.mp3" delay="0.4s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Joyful morning" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "ruth-and-naomi") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Ruth and Naomi story harvest">
        <SoundButton className="story-character float-path-a left-[10%] top-[24%] text-3xl sm:text-5xl" label="Golden harvest" src="/sounds/bird.mp3">{"\u{1f33e}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Faithful love" src="/sounds/bird.mp3" delay="0.8s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[12%] bottom-[16%] text-3xl sm:text-5xl" label="Bethlehem road" src="/sounds/sheep.mp3" delay="0.4s">{"\u2b50"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Kindness sparkle" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-birth-of-moses") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Birth of Moses river story">
        <SoundButton className="story-character swim-path-a left-[6%] top-[46%] text-3xl sm:left-[12%] sm:text-5xl" label="Nile water" src="/sounds/water.mp3">{"\u{1f30a}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="God's protection" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Baby basket" src="/sounds/water.mp3" delay="0.4s">{"\u{1f9fa}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Mother's love" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "solomon-and-wisdom") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Solomon wisdom story">
        <SoundButton className="story-character float-path-a left-[12%] top-[22%] text-3xl sm:text-5xl" label="Royal crown" src="/sounds/bird.mp3">{"\u{1f451}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Wisdom light" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f4a1}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Listening heart" src="/sounds/bird.mp3" delay="0.4s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Faithful prayer" src="/sounds/bird.mp3" delay="1s">{"\u{1f64f}"}</SoundButton>
      </div>
    );
  }

  if (slug === "elijah-and-the-still-small-voice") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Elijah still small voice story">
        <SoundButton className="story-character float-path-a left-[12%] top-[22%] text-3xl sm:text-5xl" label="Mountain wind" src="/sounds/water.mp3">{"\u{1f32c}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Fire on the mountain" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f525}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Quiet listening" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f442}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Peaceful heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "jesus-calms-the-storm") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Jesus calms the storm story">
        <SoundButton className="story-character swim-path-a left-[6%] top-[46%] text-3xl sm:left-[12%] sm:text-5xl" label="Rolling wave" src="/sounds/water.mp3">{"\u{1f30a}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="Peace in the storm" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f54a}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Boat on the water" src="/sounds/water.mp3" delay="0.4s">{"\u26f5"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Quiet heart" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-creation-story") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Creation story wonder">
        <SoundButton className="story-character float-path-a left-[12%] top-[20%] text-3xl sm:text-5xl" label="Creation light" src="/sounds/bird.mp3">{"\u2600\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[24%] text-3xl sm:text-5xl" label="Created world" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f30d}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Growing garden" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f33f}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Wonderful creation" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-armor-of-god") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Armor of God story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Shield of faith" src="/sounds/bird.mp3">{"\u{1f6e1}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="Helmet of salvation" src="/sounds/bird.mp3" delay="0.8s">{"\u26d1\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[14%] bottom-[18%] text-2xl sm:text-4xl" label="Shoes of peace" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f45f}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Truth sparkle" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "zacchaeus") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Zacchaeus story">
        <SoundButton className="story-character float-path-a left-[10%] top-[20%] text-3xl sm:text-5xl" label="Sycamore tree" src="/sounds/bird.mp3">{"\u{1f333}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Jesus sees you" src="/sounds/bird.mp3" delay="0.8s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Generous gift" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f4b0}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Changed heart" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-good-samaritan") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Good Samaritan story">
        <SoundButton className="story-character float-path-a left-[10%] top-[24%] text-3xl sm:text-5xl" label="Kind heart" src="/sounds/bird.mp3">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-a right-[10%] bottom-[18%] text-3xl sm:text-5xl" label="Road helper" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f9fa}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Healing care" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] top-[24%] text-2xl sm:text-4xl" label="Love your neighbour" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-lost-sheep") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Lost Sheep story">
        <SoundButton className="story-character walk-path-a left-[8%] bottom-[16%] text-3xl sm:left-[12%] sm:text-5xl" label="Little sheep" src="/sounds/sheep.mp3">{"\u{1f411}"}</SoundButton>
        <SoundButton className="story-character walk-path-b right-[8%] bottom-[20%] text-3xl sm:right-[12%] sm:text-5xl" label="Found sheep" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f411}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] top-[24%] text-2xl sm:text-4xl" label="Shepherd's lantern" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] top-[28%] text-2xl sm:text-4xl" label="Carried home" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-feeding-of-the-5000") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Feeding of the 5000 story">
        <SoundButton className="story-character float-path-a left-[10%] top-[24%] text-3xl sm:text-5xl" label="Five loaves" src="/sounds/bird.mp3">{"\u{1f35e}"}</SoundButton>
        <SoundButton className="story-character swim-path-b right-[8%] top-[46%] text-3xl sm:right-[12%] sm:text-5xl" label="Two fish" src="/sounds/water.mp3" delay="0.8s">{"\u{1f41f}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Basket full" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f9fa}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="More than enough" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "adam-and-eve-in-the-garden") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Adam and Eve garden story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Garden leaves" src="/sounds/bird.mp3">{"\u{1f33f}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Beautiful beginning" src="/sounds/bird.mp3" delay="0.8s">{"\u2600\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[12%] bottom-[18%] text-3xl sm:text-5xl" label="Garden fruit" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f34e}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="God's love" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "joshua-and-jericho") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Joshua and Jericho story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Trumpet march" src="/sounds/bird.mp3">{"\u{1f3ba}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Falling wall" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f9f1}"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[12%] bottom-[18%] text-2xl sm:text-4xl" label="Faithful steps" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f463}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Victory sparkle" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-fiery-furnace") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Fiery Furnace story">
        <SoundButton className="story-character float-path-a left-[10%] top-[24%] text-3xl sm:text-5xl" label="Warm flame" src="/sounds/bird.mp3">{"\u{1f525}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="God is near" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[14%] bottom-[18%] text-2xl sm:text-4xl" label="Brave friends" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f9cd}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Courage heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-prodigal-son") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Prodigal Son story">
        <SoundButton className="story-character walk-path-a left-[8%] bottom-[18%] text-3xl sm:left-[12%] sm:text-5xl" label="Road home" src="/sounds/sheep.mp3">{"\u{1f6e4}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Welcome home" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f3e0}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] top-[24%] text-2xl sm:text-4xl" label="Forgiving heart" src="/sounds/bird.mp3" delay="0.4s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Joyful celebration" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "jesus-welcomes-children") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Jesus welcomes children story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Jesus loves children" src="/sounds/bird.mp3">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Blessing sparkle" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character walk-path-a left-[14%] bottom-[18%] text-2xl sm:text-4xl" label="Little footsteps" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f463}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Welcome arms" src="/sounds/bird.mp3" delay="1s">{"\u{1faf6}"}</SoundButton>
      </div>
    );
  }

  if (slug === "the-wedding-at-cana") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Wedding at Cana story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Stone jar" src="/sounds/water.mp3">{"\u{1f3fa}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Celebration joy" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f389}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Miracle sparkle" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character swim-path-b right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Water filled jar" src="/sounds/water.mp3" delay="1s">{"\u{1f30a}"}</SoundButton>
      </div>
    );
  }

  if (slug === "hannahs-prayer-and-young-samuel") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Hannah and Samuel story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Prayer" src="/sounds/bird.mp3">{"\u{1f6e2}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Temple lamp" src="/sounds/bird.mp3" delay="0.8s">{"\u{1fa94}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Listening heart" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f442}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Answered prayer" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "saul-becomes-paul") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Saul becomes Paul story">
        <SoundButton className="story-character float-path-a left-[10%] top-[20%] text-3xl sm:text-5xl" label="Heavenly light" src="/sounds/bird.mp3">{"\u2600\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-a right-[10%] bottom-[18%] text-3xl sm:text-5xl" label="Damascus road" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f6e4}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="New heart" src="/sounds/bird.mp3" delay="0.4s">{"\u2764\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] top-[28%] text-2xl sm:text-4xl" label="Changed life" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "paul-and-silas-in-prison") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Paul and Silas story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Midnight song" src="/sounds/bird.mp3">{"\u{1f3b5}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Open door" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f513}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Joy in the dark" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character walk-path-b right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Shaking chains" src="/sounds/sheep.mp3" delay="1s">{"\u26d3\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "pentecost-the-holy-spirit-comes") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Pentecost Holy Spirit story">
        <SoundButton className="story-character float-path-a left-[10%] top-[20%] text-3xl sm:text-5xl" label="Gentle Pentecost flame" src="/sounds/bird.mp3">{"\u{1f525}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="Holy Spirit dove" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f54a}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Mighty rushing wind" src="/sounds/water.mp3" delay="0.4s">{"\u{1f32c}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Joyful courage" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "elisha-and-the-widows-oil") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Elisha and the widow's oil story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Empty jar" src="/sounds/water.mp3">{"\u{1f3fa}"}</SoundButton>
        <SoundButton className="story-character swim-path-b right-[12%] top-[30%] text-3xl sm:text-5xl" label="Flowing oil" src="/sounds/water.mp3" delay="0.8s">{"\u{1f30a}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Provision sparkle" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Trusting heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "tower-of-babel") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Tower of Babel story">
        <SoundButton className="story-character float-path-a left-[10%] top-[20%] text-3xl sm:text-5xl" label="Tall tower" src="/sounds/sheep.mp3">{"\u{1f3d7}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[26%] text-3xl sm:text-5xl" label="Swirling sky" src="/sounds/water.mp3" delay="0.8s">{"\u{1f300}"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Cloud" src="/sounds/bird.mp3" delay="0.4s">{"\u2601\ufe0f"}</SoundButton>
        <SoundButton className="story-character walk-path-b right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Trust heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "gideons-tiny-army") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Gideon's tiny army story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Torch" src="/sounds/bird.mp3">{"\u{1f525}"}</SoundButton>
        <SoundButton className="story-character walk-path-a right-[10%] bottom-[18%] text-3xl sm:text-5xl" label="Shield" src="/sounds/sheep.mp3" delay="0.8s">{"\u{1f6e1}\ufe0f"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[20%] text-2xl sm:text-4xl" label="Courage sparkle" src="/sounds/bird.mp3" delay="0.4s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] top-[28%] text-2xl sm:text-4xl" label="Strong heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "nehemiah-builds-the-wall") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Nehemiah builds the wall story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Wall brick" src="/sounds/sheep.mp3">{"\u{1f9f1}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Prayer" src="/sounds/bird.mp3" delay="0.8s">{"\u{1f64f}"}</SoundButton>
        <SoundButton className="story-character walk-path-b left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Work with strength" src="/sounds/sheep.mp3" delay="0.4s">{"\u{1f4aa}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Finished with joy" src="/sounds/bird.mp3" delay="1s">{"\u2728"}</SoundButton>
      </div>
    );
  }

  if (slug === "jesus-walks-on-water") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Jesus walks on water story">
        <SoundButton className="story-character swim-path-b left-[10%] top-[24%] text-3xl sm:text-5xl" label="Rolling water" src="/sounds/water.mp3">{"\u{1f30a}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="Storm cloud" src="/sounds/water.mp3" delay="0.8s">{"\u26c5"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Helping hand" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f91d}"}</SoundButton>
        <SoundButton className="story-character float-path-d right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Faith heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  if (slug === "lazarus-comes-out") {
    return (
      <div className="absolute inset-0 z-10 overflow-hidden" aria-label="Interactive Lazarus comes out story">
        <SoundButton className="story-character float-path-a left-[10%] top-[22%] text-3xl sm:text-5xl" label="Rolled stone" src="/sounds/sheep.mp3">{"\u{1faa8}"}</SoundButton>
        <SoundButton className="story-character float-path-b right-[12%] top-[28%] text-3xl sm:text-5xl" label="New life" src="/sounds/bird.mp3" delay="0.8s">{"\u2728"}</SoundButton>
        <SoundButton className="story-character float-path-c left-[18%] bottom-[18%] text-2xl sm:text-4xl" label="Hope growing" src="/sounds/bird.mp3" delay="0.4s">{"\u{1f33f}"}</SoundButton>
        <SoundButton className="story-character walk-path-b right-[18%] bottom-[22%] text-2xl sm:text-4xl" label="Joyful heart" src="/sounds/bird.mp3" delay="1s">{"\u2764\ufe0f"}</SoundButton>
      </div>
    );
  }

  return null;
}

function BookSongSection({ book }: { book: Book }) {
  if (!book.song) return null;

  return (
    <section
      className="opacity-0 animate-fade-up relative mb-8 mt-12 overflow-hidden rounded-[20px] px-5 pb-[1.8rem] pt-5 shadow-[0_4px_24px_rgba(92,61,46,0.2)] sm:mb-12 sm:px-8 sm:pb-8 sm:pt-6"
      style={{
        animationDelay: "0.4s",
        background: "linear-gradient(135deg, #8a5238, #b86445)",
      }}
      aria-labelledby="book-song-heading"
    >
      <div className="absolute right-6 top-4 text-7xl text-cream opacity-[0.07]" aria-hidden="true">
        {"\u266b"}
      </div>
      <div className="absolute left-5 top-4 rounded-full bg-[#E8C07D] px-4 py-1 text-[0.62rem] font-extrabold uppercase tracking-[0.2em] text-[#5C3D2E] shadow-sm">
        {"\u2726"} Sing Along
      </div>

      <div className="relative z-10 grid items-center gap-6 pt-9 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-[#E8C07D]">
            {"\u266b"} Song for This Story
          </p>
          <h2 id="book-song-heading" className="mb-3 font-display text-3xl font-bold leading-tight text-[#FAF3E0] sm:text-4xl">
            {book.song.title}
          </h2>
          <p className="max-w-xl text-base leading-relaxed text-[#FAF3E0]/70">
            Sing along to this classic children&apos;s Bible song that pairs perfectly with this story!
          </p>
          <p className="mt-[0.8rem] hidden text-xs font-semibold text-[#FAF3E0]/40 lg:block">
            {"\u25b6"} Video plays on this page &middot; Powered by YouTube
          </p>
        </div>

        <div>
          <iframe
            width="100%"
            src={`https://www.youtube.com/embed/${book.song.embedId}`}
            title={`${book.song.title} - ${book.song.artist}`}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="block aspect-video w-full rounded-[10px] bg-chestnut/40 shadow-lg"
          />
          <p className="mt-[0.8rem] text-center text-xs font-semibold text-[#FAF3E0]/40 lg:hidden">
            {"\u25b6"} Video plays on this page &middot; Powered by YouTube
          </p>
        </div>
      </div>
    </section>
  );
}

export default function BookPage({ params }: { params: { slug: string } }) {
  const book = books.find((b) => b.slug === params.slug);
  if (!book) return notFound();

  const theme = themes[book.slug] || defaultTheme;
  const bookUrl = `https://www.faithfulheartsbooks.com/book/${book.slug}`;
  const bookStructuredData = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    alternateName: book.subtitle,
    description:
      book.blurb ||
      "A gentle Bible story made with love for little hearts ages 3 to 8.",
    url: bookUrl,
    image: book.coverImage
      ? `https://www.faithfulheartsbooks.com${book.coverImage}`
      : undefined,
    author: {
      "@type": "Person",
      name: "Faith Rivers",
    },
    publisher: {
      "@type": "Organization",
      name: "Bible Stories for Little Hearts",
      url: "https://www.faithfulheartsbooks.com",
    },
    bookFormat: "https://schema.org/Paperback",
    inLanguage: "en",
    isFamilyFriendly: true,
    audience: {
      "@type": "PeopleAudience",
      suggestedMinAge: 3,
      suggestedMaxAge: 8,
    },
    genre: ["Christian children's books", "Bible stories for kids"],
    offers: book.amazonUrl
      ? {
          "@type": "Offer",
          url: book.amazonUrl,
          availability: "https://schema.org/InStock",
        }
      : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(bookStructuredData) }}
      />
      <main className={`relative min-h-screen overflow-hidden ${theme.pageClass} text-chestnut`}>
      <div className="absolute inset-0 opacity-80">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-gold/30 blur-3xl" />
        <div className="absolute left-[-80px] top-24 h-44 w-44 rounded-full bg-white/60 blur-2xl animate-bob" />
        <div className="absolute right-[-60px] top-40 h-36 w-56 rounded-full bg-white/60 blur-2xl animate-bob" style={{ animationDelay: "0.7s" }} />
        <div className={`absolute bottom-[-80px] left-[-80px] h-64 w-64 rounded-full ${theme.glowClass} blur-3xl`} />
        <div className="absolute bottom-[-70px] right-[-70px] h-64 w-64 rounded-full bg-sage/60 blur-3xl" />
      </div>

      <StorybookArt art={theme.art} />
      <MovingStoryCharacters slug={book.slug} />
      <SiteNav />

      <section className="relative z-20 mx-auto max-w-6xl px-6 pb-20 pt-32 sm:pt-36">
        <a href="/" className="mb-8 inline-flex rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-chestnut-soft shadow-sm backdrop-blur transition hover:bg-white">
          ← Back to all books
        </a>

        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="opacity-0 animate-fade-up flex justify-center" style={{ animationDelay: "0.1s" }}>
            <div className="relative">
              <div className="absolute -inset-6 rounded-[2rem] bg-white/35 blur-xl" />
              <div className="relative rounded-[2rem] bg-cream/85 p-5 shadow-2xl backdrop-blur-md ring-1 ring-white/70">
                {book.coverImage && (
                  <div className="relative h-[390px] w-[260px] sm:h-[480px] sm:w-[320px]">
                    <Image src={book.coverImage} alt={`${book.title} book cover`} fill priority className="rounded-2xl object-contain shadow-lg transition duration-500 hover:scale-[1.02]" />
                  </div>
                )}
              </div>
              <div className="absolute -bottom-5 left-1/2 -z-0 h-8 w-64 -translate-x-1/2 rounded-full bg-chestnut/20 blur-xl" />
            </div>
          </div>

          <div className="opacity-0 animate-fade-up rounded-[2rem] bg-cream/90 p-8 shadow-xl backdrop-blur-md ring-1 ring-white/70 sm:p-10" style={{ animationDelay: "0.25s" }}>
            <div className="mb-5 flex flex-wrap gap-3">
              <span className="rounded-full bg-terracotta/15 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-terracotta">{book.number}</span>
              {book.ageRange && <span className="rounded-full bg-sky/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-chestnut-soft">{book.ageRange}</span>}
            </div>

            <h1 className="mb-4 font-display text-4xl font-extrabold leading-tight text-chestnut sm:text-5xl">{book.title}</h1>
            <p className="mb-6 font-display text-xl italic text-terracotta">{book.subtitle}</p>

            <div className={`mb-7 rounded-3xl ${theme.quoteClass} p-5 shadow-inner`}>
              <p className="font-display text-xl font-semibold italic text-chestnut">“{theme.quote}”</p>
            </div>

            <p className="mb-7 text-base leading-relaxed text-chestnut-soft sm:text-lg">{book.blurb}</p>

            <BookPeek
              slug={book.slug}
              title={book.title}
              blurb={book.blurb}
              amazonUrl={book.amazonUrl}
              coverImage={book.coverImage}
            />

            <div className="mb-8 grid gap-4 sm:grid-cols-3">
              {theme.icons.map((item, index) => (
                <div key={item.label} className={`rounded-2xl p-4 text-center shadow-sm ring-1 transition hover:-translate-y-1 hover:shadow-md ${iconCardClasses[index % iconCardClasses.length]}`}>
                  <div className="mb-1 text-2xl">{item.emoji}</div>
                  <p className="text-xs font-bold uppercase tracking-wider text-chestnut-soft">{item.label}</p>
                </div>
              ))}
            </div>

            {book.theme && <div className="mb-8"><span className={`inline-flex rounded-full px-5 py-2 text-sm font-bold uppercase tracking-wider shadow-sm ${theme.badgeClass}`}>Theme: {book.theme}</span></div>}

            {book.status === "available" && book.amazonUrl && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <a href={book.amazonUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center rounded-full bg-terracotta px-8 py-4 text-lg font-bold text-cream shadow-lg transition hover:scale-105 hover:bg-chestnut">
                  Buy on Amazon →
                </a>
                <span className="text-sm font-semibold text-chestnut-soft">A gentle Bible story for ages 3–8</span>
              </div>
            )}
          </div>
        </div>

        <BookSongSection book={book} />
        <BookPageNav book={book} />
      </section>
        <SiteFooter />
      </main>
    </>
  );
}
