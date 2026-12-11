import { redirect } from "next/navigation";

// Migrate now lives under Setup.
export default function MigrateRedirect() {
  redirect("/dashboard/setup/migrate");
}
