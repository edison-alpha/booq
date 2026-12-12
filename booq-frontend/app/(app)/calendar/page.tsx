import type { Metadata } from "next";
import { CalendarView } from "@/modules/Calendar/Calendar";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return <CalendarView />;
}
