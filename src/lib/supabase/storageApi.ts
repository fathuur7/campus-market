import {
  isValidListingImageUrl,
  LISTING_IMAGES_BUCKET,
} from "@/lib/marketplace/parseListing";
import { ensureAnonymousSession } from "@/lib/supabase/authSession";
import { requireSupabase } from "@/lib/supabase/client";

const MAX_LISTING_IMAGE_BYTES = 5 * 1024 * 1024;

const MIME_TO_EXTENSION: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export type ImageValidationResult =
  | { ok: true; extension: string; contentType: string }
  | { ok: false; error: string };

function extractExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const dotIndex = trimmed.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) return "";
  return trimmed.slice(dotIndex + 1).toLowerCase();
}

export function validateListingImageFile(file: {
  name: string;
  type: string;
  size: number;
}): ImageValidationResult {
  const normalizedType = file.type.trim().toLowerCase();
  let extension = "";
  let contentType = "";

  if (normalizedType.length > 0) {
    const mappedExt = MIME_TO_EXTENSION[normalizedType];
    if (!mappedExt) {
      return { ok: false, error: "Choose a JPG, PNG, WebP, or GIF image." };
    }
    extension = mappedExt;
    contentType = normalizedType;
  } else {
    const rawExt = extractExtension(file.name);
    const mappedMime = EXTENSION_TO_MIME[rawExt];
    if (!mappedMime) {
      return { ok: false, error: "Choose a JPG, PNG, WebP, or GIF image." };
    }
    extension = rawExt === "jpeg" ? "jpg" : rawExt;
    contentType = mappedMime;
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: "Selected image file is empty." };
  }
  if (file.size > MAX_LISTING_IMAGE_BYTES) {
    return { ok: false, error: "Image must be 5 MB or smaller." };
  }

  return { ok: true, extension, contentType };
}

function createUniqueSuffix(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function uploadListingImage(file: File): Promise<string> {
  const validation = validateListingImageFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const { supabase, supabaseUrl } = requireSupabase();
  const userId = await ensureAnonymousSession();

  const objectPath = `${userId}/${Date.now()}-${createUniqueSuffix()}.${validation.extension}`;
  const { data, error } = await supabase.storage
    .from(LISTING_IMAGES_BUCKET)
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: validation.contentType,
    });

  if (error) {
    throw new Error(error.message || "Could not upload the selected photo.");
  }

  const storedPath = data?.path ?? objectPath;
  const { data: publicUrlData } = supabase.storage
    .from(LISTING_IMAGES_BUCKET)
    .getPublicUrl(storedPath);
  const publicUrl = publicUrlData.publicUrl;

  if (!isValidListingImageUrl(publicUrl, { allowSeedPath: false, supabaseUrl })) {
    throw new Error("Uploaded photo URL did not pass validation.");
  }

  return publicUrl;
}
