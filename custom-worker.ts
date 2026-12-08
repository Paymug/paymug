// Entry for Wrangler (`wrangler.jsonc` → main).
// Imports `.open-next/worker.js`, which OpenNext generates after `next build`.
// This file is excluded from tsconfig so Next typechecking does not require that file yet.
import handler from "./.open-next/worker.js";
import { generateBiweeklyAffiliatePayoutReports } from "./src/worker/affiliate-payout-reports";
import { processCheckoutReminders } from "./src/worker/checkout-reminders";
import { processScheduledEmailCampaigns } from "./src/worker/email-campaigns";
import { runLicenseExpiry } from "./src/worker/license-expiry";
import { resumeStaleMigrationJobs } from "./src/worker/migration-resume";
import { runTransferRenewals } from "./src/worker/transfer-renewals";
import { getStoreDomainRedirect } from "./store-domain-redirect";

export default {
  async fetch(request, env, context) {
    const redirect = await getStoreDomainRedirect(request, env.DB);
    return redirect || handler.fetch(request, env, context);
  },
  scheduled(event, env, context) {
    // The daily trigger only expires licenses, so the jobs below never run twice.
    if (event.cron === "0 0 * * *") {
      context.waitUntil(
        runLicenseExpiry(env, (request) =>
          handler.fetch(request, env, context),
        ).then((result) => {
          console.info("Expired licenses processed", result);
        }),
      );
      return;
    }
    context.waitUntil(
      Promise.all([
        generateBiweeklyAffiliatePayoutReports(env.DB).then((result) => {
          console.info("Biweekly affiliate payout reports generated", result);
        }),
        processCheckoutReminders(env).then((result) => {
          console.info("Abandoned checkout reminders processed", result);
        }),
        processScheduledEmailCampaigns(env).then((result) => {
          console.info("Scheduled email campaigns processed", result);
        }),
        resumeStaleMigrationJobs(env, (request) =>
          handler.fetch(request, env, context),
        ).then((result) => {
          console.info("Stalled migration jobs resumed", result);
        }),
        runTransferRenewals(env, (request) =>
          handler.fetch(request, env, context),
        ).then((result) => {
          console.info("Transfer subscription reminders processed", result);
        }),
      ]),
    );
  },
} satisfies ExportedHandler<CloudflareEnv>;

export {
  BucketCachePurge,
  DOQueueHandler,
  DOShardedTagCache,
} from "./.open-next/worker.js";
