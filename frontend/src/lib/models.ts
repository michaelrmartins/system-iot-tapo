import h110 from "../assets/h110.webp";
import p110 from "../assets/tapo_icon.webp";
import s200d from "../assets/s200d.webp";
import t315 from "../assets/t315_blank.webp";
import type { Category, Device } from "./api";

/** Dashboard sections. The backend picks each device's category from its model
 * (backend/app/models.py). */
export const CATEGORIES: Record<Category, { path: string; label: string; singular: string; empty: string }> = {
  energy: { path: "/", label: "Energia", singular: "Plug", empty: "Nenhuma tomada encontrada" },
  sensor: { path: "/sensors", label: "Sensores", singular: "Sensor", empty: "Nenhum sensor encontrado" },
  hub: { path: "/hubs", label: "Hubs", singular: "Hub", empty: "Nenhum hub encontrado" },
  switch: { path: "/switches", label: "Switches", singular: "Switch", empty: "Nenhum switch encontrado" },
};

interface ModelInfo {
  description: string;
  image: string;
  /** The picture has an opaque white background to blend away. */
  whiteBackground?: boolean;
}

const P110: ModelInfo = { description: "Tomada inteligente", image: p110, whiteBackground: true };

const MODELS: Record<string, ModelInfo> = {
  P110,
  T315: { description: "Sensor de temperatura e umidade", image: t315 },
  H110: { description: "Hub inteligente", image: h110 },
  S200D: { description: "Dimmer remoto", image: s200d },
};

/** Other models only reach the UI when they measure power, i.e. are plugs. */
export const modelInfo = (d: Device): ModelInfo => MODELS[d.model ?? ""] ?? P110;

export function devicePath(d: Device, range?: string | null): string {
  const q = new URLSearchParams({ device: d.topic });
  if (range) q.set("range", range);
  return `${CATEGORIES[d.category ?? "energy"].path}?${q}`;
}
