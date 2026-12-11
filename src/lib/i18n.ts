import { useSettings } from "./store";

const strings = {
  en: {
    dashboard: "Dashboard", newCycle: "New Cycle", records: "Records", recs: "Tips", settings: "Settings",
    welcome: "Welcome to Aquafeed Decision Support",
    b1: "Calculate FCR", b1d: "See how much feed it takes to grow each kilo of fish.",
    b2: "Understand Feed Costs", b2d: "Know your feed cost per kg gained and your break-even price.",
    b3: "Monitor Your Farm", b3d: "Track every cycle and spot changes early.",
    start: "Start My First Cycle",
    howCalc: "How was this calculated?",
    important: "Important: these are estimates based only on the numbers you entered. They are not financial or veterinary advice.",
    feedOnly: "Feed-based estimate: other costs not entered.",
  },
  fil: {
    dashboard: "Dashboard", newCycle: "Bagong Siklo", records: "Talaan", recs: "Payo", settings: "Setting",
    welcome: "Maligayang pagdating sa Aquafeed Decision Support",
    b1: "Kalkulahin ang FCR", b1d: "Alamin kung gaano karaming pakain ang kailangan sa bawat kilo ng isda.",
    b2: "Unawain ang Gastos sa Pakain", b2d: "Alamin ang gastos sa pakain bawat kilong nadagdag at ang break-even na presyo.",
    b3: "Bantayan ang Inyong Palaisdaan", b3d: "Itala ang bawat siklo at makita agad ang pagbabago.",
    start: "Simulan ang Unang Siklo",
    howCalc: "Paano ito kinalkula?",
    important: "Mahalaga: mga tantiya lamang ito batay sa inyong inilagay na numero. Hindi ito payong pinansyal o beterinaryo.",
    feedOnly: "Tantiya batay sa pakain: walang ibang gastos na inilagay.",
  },
} as const;

export type StrKey = keyof (typeof strings)["en"];
export function useT() {
  const { lang } = useSettings();
  return (k: StrKey) => strings[lang][k] ?? strings.en[k];
}

export function useFormat() {
  const { currency } = useSettings();
  const mf = new Intl.NumberFormat("en-PH", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 2 });
  return {
    money: (n: number) => (Number.isFinite(n) ? mf.format(n) : "—"),
    num: (n: number) => (Number.isFinite(n) ? nf.format(n) : "—"),
    fcr: (n: number) => (Number.isFinite(n) ? n.toFixed(2) : "—"),
    pct: (n: number | null) => (n == null || !Number.isFinite(n) ? "-" : `${n.toFixed(1)}%`),
  };
}
