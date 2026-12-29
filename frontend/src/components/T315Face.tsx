import blank from "../assets/t315_blank.webp";
import type { Device } from "../lib/api";
import { flag } from "../lib/fields";
import { num } from "../lib/format";

/* Draws a sensor's reading on the empty display of the T315 picture.
 * Coordinates are pixels of assets/t315_blank.webp. */
const W = 1176;
const H = 1128;
const INK = "#15191a";

/** Lit segments per character: a top, b/c right, d bottom, e/f left, g middle. */
const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  C: "adef",
};

function segmentPoints(seg: string, w: number, h: number, t: number): string {
  const r = t / 2;
  const gap = t * 0.1;
  const horizontal = (y: number) => {
    const [x1, x2] = [r + gap, w - r - gap];
    return [[x1, y], [x1 + r, y - r], [x2 - r, y - r], [x2, y], [x2 - r, y + r], [x1 + r, y + r]];
  };
  const vertical = (x: number, top: number, bottom: number) => {
    const [y1, y2] = [top + gap, bottom - gap];
    return [[x, y1], [x + r, y1 + r], [x + r, y2 - r], [x, y2], [x - r, y2 - r], [x - r, y1 + r]];
  };
  const mid = h / 2;
  const points = {
    a: () => horizontal(r),
    g: () => horizontal(mid),
    d: () => horizontal(h - r),
    f: () => vertical(r, r, mid),
    b: () => vertical(w - r, r, mid),
    e: () => vertical(r, mid, h - r),
    c: () => vertical(w - r, mid, h - r),
  }[seg]!();
  return points.map((p) => p.join(",")).join(" ");
}

function Digit({ char, x, y, w, h, t }: { char: string; x: number; y: number; w: number; h: number; t: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[...(SEGMENTS[char] ?? "")].map((s) => (
        <polygon key={s} points={segmentPoints(s, w, h, t)} />
      ))}
    </g>
  );
}

/** Seven-segment number whose right edge sits at `right`. */
function LcdNumber({ text, right, y, w, h, t }: { text: string; right: number; y: number; w: number; h: number; t: number }) {
  const gap = t * 0.85;
  const nodes = [];
  let x = right;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text[i];
    if (c === ".") {
      x -= t;
      nodes.push(<rect key={i} x={x} y={y + h - t} width={t} height={t} rx={t * 0.12} />);
    } else if (c === "-" && i === 0 && /\d/.test(text)) {
      // A minus sign is narrower than a digit so that "-10.5" still fits.
      x -= w * 0.4;
      nodes.push(<rect key={i} x={x} y={y + (h - t) / 2} width={w * 0.4} height={t} rx={t * 0.12} />);
    } else {
      x -= w;
      nodes.push(<Digit key={i} char={c} x={x} y={y} w={w} h={h} t={t} />);
    }
    x -= gap;
  }
  return <>{nodes}</>;
}

function LinkIcon({ connected }: { connected: boolean }) {
  return (
    <g fill="none" stroke={INK} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round">
      <path d="M396 160 h-34 v36 h34 M424 160 h34 v36 h-34" />
      {connected ? <path d="M386 178 h48" /> : <path d="M392 208 L428 148" />}
    </g>
  );
}

function BatteryIcon({ pct, low }: { pct: number | null; low: boolean }) {
  const bars = pct != null ? Math.ceil(Math.min(100, Math.max(0, pct)) / 25) : low ? 1 : 4;
  return (
    <g>
      <rect x={535} y={156} width={86} height={44} rx={7} fill="none" stroke={INK} strokeWidth={7} />
      <rect x={626} y={168} width={8} height={20} rx={2} />
      {Array.from({ length: low ? Math.min(bars, 1) : bars }, (_, i) => (
        <rect key={i} x={544 + i * 18} y={165} width={13} height={26} />
      ))}
    </g>
  );
}

function MoodIcon({ happy }: { happy: boolean }) {
  return (
    <g>
      <circle cx={742} cy={178} r={31} fill="none" stroke={INK} strokeWidth={7} />
      <circle cx={731} cy={170} r={5} />
      <circle cx={753} cy={170} r={5} />
      <path
        d={happy ? "M725 184 Q742 204 759 184" : "M727 196 Q742 178 757 196"}
        fill="none"
        stroke={INK}
        strokeWidth={6}
        strokeLinecap="round"
      />
    </g>
  );
}

export function T315Face({ device, className = "" }: { device: Device; className?: string }) {
  const f = device.fields;
  const temp = num(f.temperature_c);
  const hum = num(f.humidity_pct);
  const comfortable = !flag(f.temperature_warning) && !flag(f.humidity_warning);

  // "+ 0" turns a rounded -0 into 0.
  const tempText = temp != null ? (Math.round(temp * 10) / 10 + 0).toFixed(1) : "--.-";
  const humText = hum != null ? (Number.isInteger(hum) ? String(hum) : hum.toFixed(1)) : "--";
  const label =
    `Visor do ${device.name}: ` +
    `${temp != null ? `${tempText.replace(".", ",")} °C` : "sem temperatura"}, ` +
    `${hum != null ? `${humText.replace(".", ",")}% de umidade` : "sem umidade"}` +
    (device.online ? "" : " (offline, última leitura)");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={`block h-auto w-full ${className}`}>
      <image href={blank} width={W} height={H} />
      {/* An offline sensor's last reading is faded, like a display losing power. */}
      <g fill={INK} opacity={device.online ? 0.94 : 0.3}>
        <LinkIcon connected={device.online} />
        <BatteryIcon pct={num(f.battery_pct)} low={!!flag(f.battery_low)} />
        <MoodIcon happy={comfortable} />

        <LcdNumber text={tempText} right={870} y={276} w={168} h={304} t={31} />
        <rect x={897} y={280} width={24} height={26} fill="none" stroke={INK} strokeWidth={9} />
        <Digit char="C" x={938} y={276} w={62} h={100} t={12} />

        <rect x={170} y={618} width={800} height={5} />

        <LcdNumber text={humText} right={800} y={664} w={132} h={236} t={26} />
        <g fill="none" stroke={INK} strokeWidth={9}>
          <rect x={846} y={812} width={24} height={26} />
          <rect x={914} y={870} width={24} height={26} />
          <path d="M850 900 L934 808" strokeWidth={11} />
        </g>
      </g>
    </svg>
  );
}
