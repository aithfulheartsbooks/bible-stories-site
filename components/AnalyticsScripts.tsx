"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import AskAngelWidget from "@/components/AskAngelWidget";
import { bootAnalytics, isPlayPath, trackRoutePageView } from "@/lib/analytics-traffic";

export default function AnalyticsScripts() {
  const pathname = usePathname();

  useEffect(() => {
    const previous = (window as Window & { __fhAnalyticsPath?: string }).__fhAnalyticsPath;
    bootAnalytics(window, { sendPageView: !isPlayPath(pathname) });
    // Stored on window so a remounted layout still sees the previous route.
    if (previous && previous !== pathname && !isPlayPath(pathname)) {
      trackRoutePageView(window);
    }
    (window as Window & { __fhAnalyticsPath?: string }).__fhAnalyticsPath = pathname;
  }, [pathname]);

  return <AskAngelWidget />;
}
