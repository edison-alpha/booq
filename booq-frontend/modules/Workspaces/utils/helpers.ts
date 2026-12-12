export const usd = (n: number) => `$${n.toFixed(2)}`;

export const cover = (name: string) =>
  name === "Bay Kitchen" ? "cat" : name === "Pet Lab Personal" ? "gecko" : "snake";
