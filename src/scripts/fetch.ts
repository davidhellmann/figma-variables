import fs from "fs";
import CONFIG from "../config.ts";
import { fetchVariables } from "../lib/figma.ts";
import {
  rgbaToHex,
  unflattenVariables,
  type TokensFile,
  type ModeValues,
} from "../lib/utils.ts";

const main = async () => {
  console.log("Fetching Figma variables...");

  const { variables, variableCollections } = await fetchVariables();

  const collectionData: Record<
    string,
    {
      modes: string[];
      modeIdToName: Record<string, string>;
      variables: Record<string, ModeValues>;
    }
  > = {};

  Object.values(variableCollections).forEach((collection: any) => {
    const collectionName = collection.name.toLowerCase();
    const config = CONFIG.collections[collectionName];

    if (!config) return;

    collectionData[collectionName] = {
      modes: collection.modes.map((m: any) => m.name.toLowerCase()),
      modeIdToName: {},
      variables: {},
    };

    collection.modes.forEach((mode: any) => {
      collectionData[collectionName].modeIdToName[mode.modeId] =
        mode.name.toLowerCase();
    });
  });

  Object.values(variables).forEach((variable: any) => {
    const collection = Object.values(variableCollections).find(
      (c: any) => c.id === variable.variableCollectionId,
    );
    if (!collection) return;

    const collectionName = (collection as any).name.toLowerCase();
    const data = collectionData[collectionName];
    if (!data) return;

    const config = CONFIG.collections[collectionName];
    if (!config.types.includes(variable.resolvedType)) return;

    const varName = variable.name;
    const modeValues: ModeValues = {};

    Object.entries(variable.valuesByMode).forEach(
      ([modeId, value]: [string, any]) => {
        const modeName = data.modeIdToName[modeId];

        let finalValue: string | number | boolean;

        if (value.type === "VARIABLE_ALIAS") {
          const refVar = variables[value.id];
          const refCollection = Object.values(variableCollections).find(
            (c: any) => c.id === refVar.variableCollectionId,
          );
          const refCollectionName = (refCollection as any).name.toLowerCase();
          finalValue = `{${refCollectionName}/${refVar.name}}`;
        } else if (variable.resolvedType === "COLOR") {
          finalValue = rgbaToHex(value);
        } else {
          finalValue = value;
        }

        modeValues[modeName] = finalValue;
      },
    );

    data.variables[varName] = modeValues;
  });

  const output: TokensFile = {};

  Object.entries(collectionData).forEach(([name, data]) => {
    output[name] = {
      modes: data.modes,
      variables: unflattenVariables(data.variables),
    };
  });

  if (!fs.existsSync("dist")) {
    fs.mkdirSync("dist");
  }

  fs.writeFileSync("dist/tokens.json", JSON.stringify(output, null, 2));
  console.log("dist/tokens.json");

  console.log("Done!");
};

main();
