import { BookOpen, CalendarCheck, Gauge, Library, PencilLine, RotateCcw, Timer } from "lucide-react";

export type Tab = "oggi" | "studio" | "simulazione" | "intelligence" | "errori" | "database" | "metodo" | "account";
export const TABS: { k: Tab; l: string; short?: string; I: typeof Timer }[] = [
  { k: "oggi", l: "Oggi", I: CalendarCheck },
  { k: "studio", l: "Studio", I: PencilLine },
  { k: "simulazione", l: "Simulazione", I: Timer },
  { k: "intelligence", l: "Exam Intelligence", short: "Intelligence", I: Gauge },
  { k: "errori", l: "Errori", I: RotateCcw },
  { k: "database", l: "Database", I: Library },
  { k: "metodo", l: "Metodo", I: BookOpen },
];
/* «account» non è nella navigazione: ci si arriva dal riquadro dell'account */
export const isTab = (s: string): s is Tab => s === "account" || TABS.some((t) => t.k === s);
