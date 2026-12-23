import { validateLicense } from "@/lib/lemonsqueezy/license-compat";
import { findCompatLicense, readBody, respond } from "../compat.utils";
import { markLicenseChecked } from "@/lib/license-activity";

export async function POST(request: Request) {
  const body = await readBody(request);
  const license = await findCompatLicense(body.license_key);
  const response = await respond(license, validateLicense(license, { instanceId: body.instance_id || undefined }));
  // After respond, which may rewrite the license data.
  if (license) await markLicenseChecked(license.id);
  return response;
}
