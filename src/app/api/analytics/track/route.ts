import { z } from "zod";
import { getStoreById } from "@/lib/stores";
import { recordVisitorEvent } from "@/lib/visitor-analytics";
import { getEmbedSource } from "@/lib/embed-source.utils";
import { jsonError } from "@/lib/utils";
import {
  getAnalyticsDevice,
  getAnalyticsLocation,
  getAnalyticsOperatingSystem,
  getAnalyticsSource,
} from "./analytics-track.utils";
import type { CloudflareAnalyticsRequest } from "./analytics-track.types";
import { getRequestMode } from "@/lib/request-mode";

const analyticsTrackSchema = z.object({
  storeId: z.string().min(1).max(100),
  visitorId: z.string().min(8).max(100),
  path: z.string().min(1).max(500),
  referrer: z.string().max(2048),
  pageOrigin: z.string().url().max(2048).optional(),
  // The seller page a payment box sits on.
  embedFrom: z.string().max(2048).optional(),
});

export async function POST(request: Request) {
  const parsed = analyticsTrackSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return jsonError("Invalid analytics event");
  const mode = await getRequestMode();
  const store = await getStoreById(parsed.data.storeId, undefined, mode);
  if (!store || !store.analyticsEnabled) {
    return new Response(null, { status: 204 });
  }

  const userAgent = request.headers.get("user-agent") || "";
  const location = await getAnalyticsLocation(request as CloudflareAnalyticsRequest);
  await recordVisitorEvent({
    storeId: store.id,
    environment: mode,
    visitorId: parsed.data.visitorId,
    path: parsed.data.path,
    source:
      getEmbedSource(parsed.data.embedFrom) ??
      getAnalyticsSource(
        parsed.data.referrer,
        parsed.data.pageOrigin || request.url,
      ),
    device: getAnalyticsDevice(userAgent),
    os: getAnalyticsOperatingSystem(userAgent),
    city: location.city,
    country: location.country,
  });
  return new Response(null, { status: 204 });
}
