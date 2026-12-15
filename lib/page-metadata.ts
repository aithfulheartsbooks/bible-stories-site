import type { Metadata } from "next";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

export const defaultOpenGraph: OpenGraph = {
  title: "Bible Stories for Little Hearts",
  description:
    "Beautifully illustrated Bible picture books for children ages 3 to 8.",
  type: "website",
  siteName: "Bible Stories for Little Hearts",
  images: [
    {
      url: "/Faith_Rivers.png",
      width: 1024,
      height: 1024,
      alt: "Faith Rivers and Bible Stories for Little Hearts",
    },
  ],
};

export const defaultTwitter: NonNullable<Metadata["twitter"]> = {
  card: "summary_large_image",
  title: "Bible Stories for Little Hearts",
  description:
    "Beautifully illustrated Bible picture books for children ages 3 to 8.",
  images: ["/Faith_Rivers.png"],
};

type PageOpenGraph = {
  title?: string;
  description?: string;
  type?: "website" | "article" | "book" | "profile";
  siteName?: string;
  images?: OpenGraph["images"];
  url?: string;
};

type PageMetadataInput = {
  path: string;
  title?: Metadata["title"];
  description?: string;
  openGraph?: PageOpenGraph;
  twitter?: Metadata["twitter"];
  robots?: Metadata["robots"];
  icons?: Metadata["icons"];
};

export function pageMetadata(input: PageMetadataInput): Metadata {
  const metadata: Metadata = {
    alternates: { canonical: input.path },
    openGraph: input.openGraph
      ? { ...input.openGraph, url: input.path }
      : { ...defaultOpenGraph, url: input.path },
  };

  if (input.title !== undefined) metadata.title = input.title;
  if (input.description !== undefined) metadata.description = input.description;
  if (input.twitter) metadata.twitter = input.twitter;
  if (input.robots) metadata.robots = input.robots;
  if (input.icons) metadata.icons = input.icons;

  return metadata;
}
