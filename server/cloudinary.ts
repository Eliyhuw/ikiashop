import crypto from "node:crypto";

/**
 * Envoi d'images vers Cloudinary (upload signé, côté serveur uniquement).
 * Même convention que cloudinary_upload.php du site : public_id = "ikia/<nom de fichier sans extension>".
 * Le nom de fichier (avec extension) est ce qui est stocké en base (ex. table_admin_boutique.previewbtq).
 */

const ALLOWED = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type UploadMime = keyof typeof ALLOWED;
export const UPLOAD_MIMES = Object.keys(ALLOWED) as [UploadMime, ...UploadMime[]];
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function cfg() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloud && key && secret ? { cloud, key, secret } : null;
}

export function cloudinaryConfigured() {
  return cfg() !== null;
}

/** Noms produits par le site PHP (ikiaUniqueName) et par ce serveur : "<base>_<8 hex>.<ext>" => stockés sur Cloudinary. */
const CLOUDINARY_NAME = /^[A-Za-z0-9_-]+_[0-9a-f]{8}\.(jpe?g|png|gif|webp)$/i;

export const isGeneratedImageName = (name: string) => CLOUDINARY_NAME.test(name);

export function cloudinaryUrlFor(filename: string): string | null {
  const c = cfg();
  if (!c || !CLOUDINARY_NAME.test(filename)) return null;
  return `https://res.cloudinary.com/${encodeURIComponent(c.cloud)}/image/upload/ikia/${filename}`;
}

function matchesMime(buf: Buffer, mime: UploadMime) {
  if (mime === "image/jpeg") return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === "image/png") return buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
}

/** Envoie l'image (base64 sans préfixe data:) et renvoie le nom de fichier à enregistrer en base. */
export async function uploadImage(opts: { base64: string; mime: UploadMime; prefix: string }): Promise<{ filename: string; url: string }> {
  const c = cfg();
  if (!c) throw new Error("CLOUDINARY_NOT_CONFIGURED");

  const buf = Buffer.from(opts.base64, "base64");
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) throw new Error("IMAGE_SIZE");
  if (!matchesMime(buf, opts.mime)) throw new Error("IMAGE_TYPE");

  // Nom généré par le serveur : jamais celui fourni par le client.
  const base = opts.prefix.replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 40) || "img";
  const filename = `${base}_${crypto.randomBytes(4).toString("hex")}.${ALLOWED[opts.mime]}`;
  const publicId = `ikia/${filename.replace(/\.[^.]+$/, "")}`;

  const params: Record<string, string> = { overwrite: "true", public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  // Filtre d'images optionnel : renseigne CLOUDINARY_MODERATION (ex. "aws_rek" ou "webpurify") après avoir activé l'add-on dans Cloudinary.
  const moderation = process.env.CLOUDINARY_MODERATION?.trim();
  if (moderation) params.moderation = moderation;
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = crypto.createHash("sha1").update(toSign + c.secret).digest("hex");

  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, v);
  form.append("api_key", c.key);
  form.append("signature", signature);
  form.append("file", `data:${opts.mime};base64,${opts.base64}`);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloud)}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(40_000),
  });
  const json = (await res.json().catch(() => null)) as { public_id?: string; secure_url?: string; moderation?: Array<{ status?: string }>; error?: { message?: string } } | null;
  if (!res.ok || !json?.public_id) {
    console.error("[cloudinary] upload failed", res.status, json?.error?.message ?? "");
    throw new Error("CLOUDINARY_UPLOAD_FAILED");
  }
  if (moderation && json.moderation?.some((item) => item.status === "rejected")) throw new Error("IMAGE_MODERATED");
  return { filename, url: json.secure_url ?? cloudinaryUrlFor(filename) ?? "" };
}
