import { storyMapBookAnchorText } from "@/lib/story-map-books";
import { sceneImageSet, storyMapStopsInBibleOrder } from "@/lib/story-map";

export default function StoryMapStops() {
  const stops = storyMapStopsInBibleOrder();

  return (
    <section className="story-map-stops" aria-labelledby="story-map-stops-heading">
      <h2 id="story-map-stops-heading">Story stops</h2>
      {stops.map((stop) => {
        const scene = sceneImageSet(stop.slug);
        return (
          <article
            key={stop.id}
            id={stop.id}
            className="story-map-stop"
            aria-labelledby={`story-map-stop-title-${stop.id}`}
          >
            <div className="story-map-card-handle" aria-hidden="true" />
            <div className="story-map-card-head">
              <div>
                <h3 id={`story-map-stop-title-${stop.id}`}>{stop.placeName}</h3>
                <p className="story-map-place">{stop.modernLocation}</p>
              </div>
              <div className="story-map-stop-toolbar" data-stop-toolbar={stop.id} />
            </div>
            {stop.traditionalLabel ? (
              <p className="story-map-traditional">{stop.traditionalLabel}</p>
            ) : null}
            <picture>
              <source type="image/avif" srcSet={scene.avifSrcSet} sizes="(min-width: 768px) 26rem, 100vw" />
              <img
                className="story-map-scene"
                src={scene.src}
                srcSet={scene.srcSet}
                sizes="(min-width: 768px) 26rem, 100vw"
                alt={stop.sceneAlt}
                width={scene.width}
                height={scene.height}
                loading="lazy"
                decoding="async"
              />
            </picture>
            <p className="story-map-story">{stop.story}</p>
            <p className="story-map-ref">{stop.scripture}</p>
            <p className="story-map-wonder">I wonder: {stop.wonder}</p>
            <div className="story-map-actions">
              {stop.startCard ? (
                <a className="story-map-primary" href="/map#adam-and-eve">
                  Start the journey
                </a>
              ) : (
                <a className="story-map-primary" href={`/book/${stop.slug}`}>
                  {storyMapBookAnchorText(stop.slug)}
                </a>
              )}
              {stop.printableHref && stop.printableLabel ? (
                <a className="story-map-secondary" href={stop.printableHref}>
                  {stop.printableLabel}
                </a>
              ) : null}
            </div>
            <div className="story-map-stop-nav" data-stop-nav={stop.id} />
          </article>
        );
      })}
    </section>
  );
}
