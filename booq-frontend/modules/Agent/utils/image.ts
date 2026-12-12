export type Attachment = { id: string; mime: string; data: string; preview: string; name: string };

export const MAX_IMAGES = 4;

/** Shrinks a picture to at most 1568px on its long side and returns it as a JPEG, so a phone photo stays small enough to send. */
export async function toAttachment(file: File): Promise<Attachment> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} could not be read as an image.`);
  });
  const scale = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare images.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return {
    id: crypto.randomUUID(),
    mime: "image/jpeg",
    data: url.split(",")[1] ?? "",
    preview: url,
    name: file.name,
  };
}
