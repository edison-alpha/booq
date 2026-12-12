import { format } from "date-fns";
import { type Post } from "@/lib/api/types";

export const timeOf = (p: Post) => format(new Date(p.scheduledAt), "HH:mm");
