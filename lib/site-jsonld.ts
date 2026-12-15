import { ETSY_SHOP_URL } from "@/lib/etsy";
import { SITE_NAME, SITE_ORIGIN } from "@/lib/site-routes";

export const BUSINESS_NAME = "Faithful Hearts Books";
export const SITE_LOGO_PATH = "/Faith_Rivers.png";

export const siteSameAs = [
  "https://www.instagram.com/faithriversbooks/",
  "https://www.facebook.com/faithfulheartsbooks",
  "https://www.pinterest.com/faithfulheartsbooks/",
  "https://x.com/FaithfulHearts_",
  ETSY_SHOP_URL,
] as const;

export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: BUSINESS_NAME,
        alternateName: SITE_NAME,
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}${SITE_LOGO_PATH}`,
        sameAs: [...siteSameAs],
      },
      {
        "@type": "WebSite",
        name: BUSINESS_NAME,
        alternateName: SITE_NAME,
        url: SITE_ORIGIN,
      },
    ],
  };
}
