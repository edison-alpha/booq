import Image from "next/image";

/**
 * A picture thumbnail. Next resizes it to the size it is shown at, so a 3 MB original reaches the
 * page as a few KB. Open the file in the viewer to see the original. Needs a positioned parent.
 */
export function Cover({
  src,
  sizes = "(min-width: 1024px) 320px, 50vw",
  priority,
}: {
  src: string;
  sizes?: string;
  priority?: boolean;
}) {
  // Only the booq file API is on the allow list in next.config.ts. Anything else loads as it is.
  const own = src.includes("/api/public/files/");
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      quality={70}
      priority={priority}
      unoptimized={!own}
      draggable={false}
      className="object-cover"
    />
  );
}
