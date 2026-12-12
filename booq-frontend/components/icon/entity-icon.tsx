import { Icon } from "@/components/icon/icon";
import { ICON_MAP, type IconName } from "@/lib/icons";

/** The icons a space or a list can wear. All of them are in the bundled icon set. */
export const ENTITY_ICONS: IconName[] = [
  "folder",
  "kanban",
  "film",
  "image",
  "music",
  "calendar",
  "chart",
  "users",
  "star",
  "zap",
  "target",
  "bulb",
  "heart",
  "flag",
  "bot",
  "building",
];

const known = (n: string): n is IconName => n in ICON_MAP;

/** A coloured tile with the chosen icon, or the first letter of the name when no icon is set. */
export function EntityTile({
  name,
  icon,
  color,
  size = 20,
  rounded = "rounded-md",
}: {
  name: string;
  icon: string;
  color: string;
  size?: number;
  rounded?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-bold uppercase text-white ${rounded}`}
      style={{ background: color, width: size, height: size, fontSize: size * 0.55 }}
    >
      {known(icon) ? (
        <Icon
          name={icon}
          size={Math.round(size * 0.62)}
        />
      ) : (
        name[0]
      )}
    </span>
  );
}
