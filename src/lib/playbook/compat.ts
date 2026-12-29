// Which formats, hooks and fears go well with which angle. Plain suggestions, not rules: every pair can be combined.
import type { Angle } from "./types";

const CATEGORY_FORMATS: Record<string, string[]> = {
  "p": [
    "F07",
    "F03",
    "F02",
    "F01",
    "F18",
    "F12"
  ],
  "s": [
    "F13",
    "F03",
    "F05",
    "F17",
    "F10"
  ],
  "pr": [
    "F10",
    "F22",
    "F05",
    "F13",
    "F14"
  ],
  "o": [
    "F08",
    "F21",
    "F11",
    "F04",
    "F19"
  ],
  "g": [
    "F09",
    "F05",
    "F11",
    "F16",
    "F15"
  ]
};
const SPECIFIC_FORMATS: Record<string, string[]> = {
  "V04": [
    "F01",
    "F06"
  ],
  "V05": [
    "F06",
    "F03"
  ],
  "V48": [
    "F04",
    "F12",
    "F15"
  ],
  "V78": [
    "F11",
    "F18"
  ],
  "V75": [
    "F05",
    "F09"
  ],
  "V70": [
    "F09",
    "F17"
  ],
  "V71": [
    "F09",
    "F17"
  ],
  "V72": [
    "F09",
    "F17"
  ],
  "V54": [
    "F08",
    "F21"
  ],
  "V33": [
    "F01",
    "F10"
  ],
  "V10": [
    "F07",
    "F12",
    "F02"
  ]
};
const CATEGORY_HOOKS: Record<string, string[]> = {
  "p": [
    "H05",
    "H06",
    "H02"
  ],
  "s": [
    "H07",
    "H04",
    "H01"
  ],
  "pr": [
    "H03",
    "H08",
    "H04"
  ],
  "o": [
    "H04",
    "H03",
    "H01"
  ],
  "g": [
    "H01",
    "H02",
    "H08"
  ]
};
/** fear code -> angles that answer it best */
export const FEAR_ANGLES: Record<string, string[]> = {
  "fear-fin": [
    "V12",
    "V54",
    "V55",
    "V60",
    "V61",
    "V66",
    "V69",
    "V58"
  ],
  "fear-func": [
    "V05",
    "V11",
    "V22",
    "V26",
    "V51",
    "V21",
    "V03"
  ],
  "fear-phys": [
    "V47",
    "V40",
    "V41",
    "V33",
    "V46"
  ],
  "fear-time": [
    "V23",
    "V24",
    "V56",
    "V62",
    "V25",
    "V38"
  ],
  "fear-soc": [
    "V04",
    "V07",
    "V09",
    "V30",
    "V48",
    "V15"
  ],
  "fear-psy": [
    "V11",
    "V32",
    "V27",
    "V53",
    "V20",
    "V76"
  ]
};

export const compatFormats = (a: Pick<Angle, "code" | "category">): string[] => SPECIFIC_FORMATS[a.code] ?? CATEGORY_FORMATS[a.category] ?? [];
export const compatHooks = (a: Pick<Angle, "category">): string[] => CATEGORY_HOOKS[a.category] ?? [];
export const compatFears = (a: Pick<Angle, "code">): string[] => Object.keys(FEAR_ANGLES).filter((f) => FEAR_ANGLES[f].includes(a.code));
