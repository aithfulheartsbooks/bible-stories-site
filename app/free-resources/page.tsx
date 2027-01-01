import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import ResourceCollection from "@/components/ResourceCollection";
import { resources } from "@/app/resources";
import { pageMetadata } from "@/lib/page-metadata";
import { sitePaths } from "@/lib/site-routes";

export const metadata = pageMetadata({
  path: sitePaths.freeResources,
  title: "Free Bible Coloring Pages & Kids Printables | Bible Stories for Little Hearts",
  description:
    "Download free Bible coloring pages, Sunday school printables, verse cards, activity sheets, and homeschool Bible resources for kids.",
  openGraph: {
    title: "Free Bible Coloring Pages & Kids Printables",
    description:
      "Free Bible story coloring pages, Sunday school printables, activity sheets, and homeschool Bible resources for children.",
    type: "website",
    images: [
      {
        url: "/Faith_Rivers.png",
        alt: "Free Bible story printables for kids",
      },
    ],
  },
});

export default function FreeResourcesPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden font-body text-chestnut">
      <div className="scenery" />
      <div className="cloud animate-drift-slow h-[60px] w-[180px] top-[8%] left-[-200px]" />
      <div
        className="cloud animate-drift-long h-[45px] w-[140px] top-[18%] left-[-200px]"
        style={{ animationDelay: "-30s" }}
      />
      <div
        className="cloud animate-drift-medium h-[70px] w-[220px] top-[4%] left-[-200px]"
        style={{ animationDelay: "-60s" }}
      />

      <SiteNav />

      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-24 text-center sm:pt-28">
        <div className="opacity-0 animate-fade-up mx-auto max-w-3xl">
          <span className="mb-6 inline-block rounded-full border border-terracotta/20 bg-white/55 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-terracotta backdrop-blur-sm">
            Free Printables
          </span>

          <h1 className="mb-4 font-display text-5xl font-extrabold leading-tight text-chestnut sm:text-6xl">
            Free Resources
          </h1>

          <p className="mx-auto max-w-2xl text-lg leading-relaxed text-chestnut-soft sm:text-xl">
            Gentle Bible story printables for reading time, quiet moments, and
            little hearts learning God&apos;s Word.
          </p>

          <div className="mt-6 text-xl tracking-widest text-gold">
            {"\u2726 \u2726 \u2726"}
          </div>
        </div>

        <a
          href="/map"
          className="opacity-0 animate-fade-up mx-auto mt-10 mb-10 flex max-w-2xl flex-col rounded-3xl border border-white/80 bg-white/55 p-6 text-left shadow-sm backdrop-blur-md"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">Bible Story Map</span>
          <h2 className="mt-2 font-display text-2xl font-bold text-chestnut">Visit the stories on a map</h2>
          <p className="mt-3 text-base leading-relaxed text-chestnut-soft">
            Start with Creation, then tap a friend to visit their Bible story. A free map for ages 3–8.
          </p>
        </a>

        <ResourceCollection resources={resources} />

        <div
          className="opacity-0 animate-fade-up mx-auto mt-12 max-w-2xl rounded-3xl border border-white/80 bg-white/55 p-6 shadow-sm backdrop-blur-md"
          style={{ animationDelay: "0.45s" }}
        >
          <h2 className="font-display text-2xl font-bold text-chestnut">
            More coming soon
          </h2>
          <p className="mt-3 text-base leading-relaxed text-chestnut-soft">
            As new books join the collection, this page can grow with coloring
            pages, verse cards, reading guides, and simple family activities.
          </p>
        </div>

        <a
          href="/"
          className="mt-10 inline-flex rounded-full bg-white/70 px-5 py-2.5 text-sm font-semibold text-chestnut-soft shadow-sm backdrop-blur transition hover:bg-white hover:text-terracotta"
        >
          &larr; Back to Books
        </a>
      </section>
      <SiteFooter />
    </main>
  );
}
