import { getAppAboutStatus } from "@/lib/app-about";
import { AboutPanel } from "./AboutPanel";

export default async function AboutPage() {
  const status = await getAppAboutStatus();
  return (
    <div className="mx-auto w-full max-w-3xl pb-12">
      <h1 className="sr-only">About Paymug</h1>
      <p className="mx-auto max-w-2xl py-6 text-center text-sm leading-relaxed text-[#74748f]">
          Review the installed version, available updates, and deployment configuration.
        </p>
      <AboutPanel status={status} />
    </div>
  );
}
