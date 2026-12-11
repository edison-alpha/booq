import type { Metadata } from "next";
import { CalendarView } from "@/components/calendar/calendar";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return <CalendarView />;
}
