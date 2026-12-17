"use client";

import { useEffect } from "react";
import { sendVisitorAnalyticsEvent } from "./visitor-analytics-tracker.utils";
import type { VisitorAnalyticsTrackerProps } from "./VisitorAnalyticsTracker.types";

export function VisitorAnalyticsTracker({
  storeId,
  enabled,
  embedFrom,
}: VisitorAnalyticsTrackerProps) {
  useEffect(() => {
    if (enabled) sendVisitorAnalyticsEvent(storeId, embedFrom);
  }, [enabled, storeId, embedFrom]);
  return null;
}
