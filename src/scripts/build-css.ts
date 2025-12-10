import fs from "fs";
import CONFIG from "../config.ts";
import {
  isAlias,
  parseAlias,
  flattenVariables,
  toKebabCase,
  type TokensFile,
} from "../lib/utils.ts";

const resolveValue = (value: string): string => {
  if (isAlias(value)) {
    const { collection, path } = parseAlias(value);
    const prefix = CONFIG.collections[collection]?.prefix;
    const prefixStr = prefix ? `${prefix}-` : "";
    const varName = toKebabCase(path);
    return `var(--${prefixStr}${varName})`;
  }
  return value;
};

const generateCSS = (tokens: TokensFile): string => {
  const primitives = tokens.primitives;
  const semantic = tokens.semantic;

  if (!primitives) {
    console.error("primitives collection nicht gefunden.");
    process.exit(1);
  }

  const primitivesConfig = CONFIG.collections.primitives;
  const prefix = primitivesConfig?.prefix ? `${primitivesConfig.prefix}-` : "";

  const flatPrimitives = flattenVariables(
    primitives.variables,
    primitives.modes,
  );
  const flatSemantic = semantic
    ? flattenVariables(semantic.variables, semantic.modes)
    : {};

  let css = "";

  css += `:root {\n`;
  for (const [varPath, modeValues] of Object.entries(flatPrimitives)) {
    const varName = toKebabCase(varPath);
    const value = modeValues[primitives.modes[0]];
    css += `  --${prefix}${varName}: ${resolveValue(String(value))};\n`;
  }
  css += `}\n\n`;

  if (semantic && semantic.modes.includes("light")) {
    css += `:root,\n[data-theme="light"] {\n`;
    for (const [varPath, modeValues] of Object.entries(flatSemantic)) {
      const varName = toKebabCase(varPath);
      const value = modeValues["light"];
      if (value) {
        css += `  --${varName}: ${resolveValue(String(value))};\n`;
      }
    }
    css += `}\n\n`;
  }

  if (semantic && semantic.modes.includes("dark")) {
    css += `[data-theme="dark"] {\n`;
    for (const [varPath, modeValues] of Object.entries(flatSemantic)) {
      const varName = toKebabCase(varPath);
      const value = modeValues["dark"];
      if (value) {
        css += `  --${varName}: ${resolveValue(String(value))};\n`;
      }
    }
    css += `}\n\n`;
  }

  css += `@theme inline {\n`;
  css += `  --color-*: initial;\n\n`;

  for (const varPath of Object.keys(flatSemantic)) {
    const varName = toKebabCase(varPath);
    css += `  --color-${varName}: var(--${varName});\n`;
  }
  css += `\n`;

  for (const varPath of Object.keys(flatPrimitives)) {
    const varName = toKebabCase(varPath);
    css += `  --color-${varName}: var(--${prefix}${varName});\n`;
  }

  css += `\n  --color-inherit: inherit;\n`;
  css += `  --color-current: currentColor;\n`;
  css += `  --color-transparent: transparent;\n`;
  css += `}\n`;

  return css;
};

const buildCSS = () => {
  const tokensPath = "dist/tokens.json";

  if (!fs.existsSync(tokensPath)) {
    console.error(
      "dist/tokens.json nicht gefunden. Erst `npm run fetch` ausführen.",
    );
    process.exit(1);
  }

  const tokens: TokensFile = JSON.parse(fs.readFileSync(tokensPath, "utf-8"));
  const css = generateCSS(tokens);

  if (!fs.existsSync("dist")) {
    fs.mkdirSync("dist");
  }

  fs.writeFileSync("dist/colors.css", css);
  console.log("dist/colors.css");
};

buildCSS();
