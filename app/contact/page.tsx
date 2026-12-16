import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import ContactFormClient from "./ContactFormClient";
import { pageMetadata } from "@/lib/page-metadata";
import { sitePaths } from "@/lib/site-routes";

export const metadata: Metadata = pageMetadata({
  path: sitePaths.contact,
  title: "Contact Faith Rivers | Bible Stories for Little Hearts",
  description:
    "Contact Faith Rivers about Bible Stories for Little Hearts, church or bulk order questions, collaborations, and website feedback.",
  openGraph: {
    title: "Contact Faith Rivers | Bible Stories for Little Hearts",
    description:
      "Reach out about Christian children's books, Bible story resources, church orders, collaborations, and website feedback.",
    type: "website",
    images: [
      {
        url: "/Faith_Rivers.png",
        alt: "Faith Rivers and Bible Stories for Little Hearts",
      },
    ],
  },
});

export default function ContactPage() {
  return (
    <ContactFormClient>
      <SiteFooter />
    </ContactFormClient>
  );
}
