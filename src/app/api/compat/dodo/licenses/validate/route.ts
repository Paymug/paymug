import { dodoValidate } from "@/lib/migrations/dodo/license-compat";
import { findCompatLicense, readBody, respond } from "@/app/api/compat/lemonsqueezy/v1/licenses/compat.utils";
import { markLicenseChecked } from "@/lib/license-activity";

export async function POST(request: Request) {
  const body = await readBody(request);
  const license = await findCompatLicense(body.license_key);
  const response = await respond(license, dodoValidate(license, { instanceId: body.license_key_instance_id || undefined }));
  // After respond, which may rewrite the license data.
  if (license) await markLicenseChecked(license.id);
  return response;
}
