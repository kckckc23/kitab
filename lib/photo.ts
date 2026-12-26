// Vercel refuses uploads over 4.5 MB, and phone photos are often larger.
const MAX_BYTES = 4_000_000;
const SMALL_ENOUGH = 1_500_000;
const MAX_SIDE = 2400; // keeps small print sharp enough to read

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

/** Shrinks a photo so it can be uploaded. Small ones are sent as they are. */
export async function preparePhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH) return file;
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    for (const quality of [0.88, 0.7, 0.5]) {
      const blob = await toJpeg(canvas, quality);
      if (blob && blob.size <= MAX_BYTES) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    }
  } catch {
    // Some browsers cannot open every format, such as HEIC. Send the original if it fits.
  }
  if (file.size <= MAX_BYTES) return file;
  throw new Error("This photo is too big to send. Take it with Kitab’s camera button, or upload a JPG under 4 MB.");
}
