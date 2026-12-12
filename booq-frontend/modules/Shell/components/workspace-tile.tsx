"use client";

export function WorkspaceTile({ name, size = 28 }: { name: string; size?: number }) {
  const cover = name === "Bay Kitchen" ? "cat" : name === "Pet Lab Personal" ? "gecko" : "snake";
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={`/media/${cover}.jpg`}
      alt=""
      width={size}
      height={size}
      className="shrink-0 object-cover"
      style={{ width: size, height: size, borderRadius: Math.round(size / 4) }}
    />
  );
}
