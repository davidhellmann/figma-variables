export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface VariableTree {
  [key: string]: VariableTree | ModeValues;
}

export interface ModeValues {
  [mode: string]: string | number | boolean;
}

export interface TokenCollection {
  modes: string[];
  variables: VariableTree;
}

export interface TokensFile {
  [collectionName: string]: TokenCollection;
}

export const hexToRgba = (hex: string): RGBA => {
  const clean = hex.replace("#", "");
  const hasAlpha = clean.length === 8;

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const a = hasAlpha ? parseInt(clean.slice(6, 8), 16) / 255 : 1;

  return { r, g, b, a };
};

export const rgbaToHex = ({ r, g, b, a = 1 }: RGBA): string => {
  const toHex = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  if (a < 1) {
    return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(a)}`;
  }
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

export const isAlias = (value: unknown): value is string => {
  return (
    typeof value === "string" && value.startsWith("{") && value.endsWith("}")
  );
};

export const parseAlias = (
  value: string,
): { collection: string; path: string } => {
  const inner = value.slice(1, -1);
  const parts = inner.split("/");
  const collection = parts[0];
  const path = parts.slice(1).join("/");
  return { collection, path };
};

export const flattenVariables = (
  obj: VariableTree,
  modes: string[],
  prefix = "",
): Record<string, ModeValues> => {
  const result: Record<string, ModeValues> = {};

  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}/${key}` : key;

    if (value && typeof value === "object") {
      const keys = Object.keys(value);
      const isModeObject = modes.every((m) => keys.includes(m));

      if (isModeObject) {
        result[path] = value as ModeValues;
      } else {
        Object.assign(
          result,
          flattenVariables(value as VariableTree, modes, path),
        );
      }
    }
  }

  return result;
};

export const unflattenVariables = (
  flat: Record<string, ModeValues>,
): VariableTree => {
  const result: VariableTree = {};

  for (const [path, modeValues] of Object.entries(flat)) {
    const parts = path.split("/");
    let current = result;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part]) {
        current[part] = {};
      }
      current = current[part] as VariableTree;
    }

    current[parts[parts.length - 1]] = modeValues;
  }

  return result;
};

export const detectType = (value: unknown): string | null => {
  if (isAlias(value)) return null;
  if (typeof value === "string" && value.startsWith("#")) return "COLOR";
  if (typeof value === "number") return "FLOAT";
  if (typeof value === "boolean") return "BOOLEAN";
  if (typeof value === "string") return "STRING";
  return "STRING";
};

export const toKebabCase = (str: string): string => {
  return str
    .replace(/\//g, "-")
    .replace(/([a-z])(\d)/g, "$1-$2")
    .replace(/([A-Z])/g, "-$1")
    .toLowerCase()
    .replace(/^-/, "");
};
