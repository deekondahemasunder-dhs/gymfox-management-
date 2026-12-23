"use server";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { getActiveMembership, getAuthContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { posterObjectPath, posterOptions, posterUploadLimit } from "./poster-options";

export async function saveDashboardPoster(form: FormData): Promise<{ ok: boolean; message: string }> {
  const gym = getActiveMembership(await getAuthContext(), ["gym_owner"]);
  if (!gym) return { ok: false, message: "Only the gym owner can change this poster." };
  const supabase = await createSupabaseServerClient();
  const bucket = supabase.storage.from("gym-private");
  const path = posterObjectPath(gym.gymId);
  const selection = form.get("poster");
  try {
    if (selection === "athlete") {
      const { error } = await bucket.remove([path]);
      if (error) throw error;
    } else {
      let input: Buffer;
      if (selection === "upload") {
        const file = form.get("image");
        if (!(file instanceof File) || !file.size || file.size > posterUploadLimit) {
          return { ok: false, message: "Choose a JPEG, PNG or WebP smaller than 900 KB." };
        }
        input = Buffer.from(await file.arrayBuffer());
      } else {
        const option = posterOptions.find((item) => item.key === selection);
        if (!option) return { ok: false, message: "Choose a poster." };
        input = await readFile(join(process.cwd(), "public", option.source.slice(1)));
      }
      const image = sharp(input, { limitInputPixels: 24_000_000, failOn: "error" });
      const info = await image.metadata();
      if (!info.format || !["jpeg", "png", "webp"].includes(info.format) || (info.pages ?? 1) > 1) {
        return { ok: false, message: "Choose a still JPEG, PNG or WebP image." };
      }
      const webp = await image.rotate().resize({ width: 1440, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
      const { error } = await bucket.upload(path, webp, { contentType: "image/webp", upsert: true, cacheControl: "60" });
      if (error) throw error;
    }
  } catch {
    return { ok: false, message: "The poster could not be saved. Check the file and try again." };
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Welcome poster saved." };
}
