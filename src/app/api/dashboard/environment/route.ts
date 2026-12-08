import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  updateUser,
} from "@/lib/db";
import { jsonError } from "@/lib/utils";

const environmentSchema = z.object({
  environment: z.enum(["sandbox", "live"]),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);

  const parsed = environmentSchema.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid environment");

  const { environment } = parsed.data;
  await updateUser(user.id, { environment });
  return Response.json({ environment });
}
