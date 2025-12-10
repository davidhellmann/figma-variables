import fs from "fs";
import { fetchVariables, postVariables } from "../lib/figma.ts";
import {
  hexToRgba,
  isAlias,
  parseAlias,
  detectType,
  flattenVariables,
  type TokensFile,
} from "../lib/utils.ts";

const main = async () => {
  console.log("Reading tokens.json...");

  if (!fs.existsSync("src/tokens.json")) {
    console.error("src/tokens.json not found");
    process.exit(1);
  }

  const tokens: TokensFile = JSON.parse(
    fs.readFileSync("src/tokens.json", "utf-8"),
  );
  const existing = await fetchVariables();

  const existingCollectionsByName: Record<string, any> = {};
  Object.values(existing.variableCollections).forEach((c: any) => {
    existingCollectionsByName[c.name] = c;
  });

  const existingVariablesByKey: Record<string, any> = {};
  Object.values(existing.variables).forEach((v: any) => {
    const collection = existing.variableCollections[v.variableCollectionId];
    if (collection) {
      const key = `${collection.name}:${v.name}`;
      existingVariablesByKey[key] = v;
    }
  });

  const payload = {
    variableCollections: [] as any[],
    variableModes: [] as any[],
    variables: [] as any[],
    variableModeValues: [] as any[],
  };

  const variableIdMap: Record<string, string> = {};
  const collectionIdMap: Record<string, string> = {};
  const modeIdMap: Record<string, string> = {};

  const collectionOrder = Object.keys(tokens);

  for (const collectionName of collectionOrder) {
    const config = tokens[collectionName];
    const modes = config.modes || ["default"];
    const variables = flattenVariables(config.variables || {}, modes);

    const existingCollection = existingCollectionsByName[collectionName];
    let collectionId: string;

    if (existingCollection) {
      collectionId = existingCollection.id;
      existingCollection.modes.forEach((m: any) => {
        modeIdMap[`${collectionName}:${m.name}`] = m.modeId;
      });

      for (const modeName of modes) {
        if (!modeIdMap[`${collectionName}:${modeName}`]) {
          const tempModeId = `temp_mode_${collectionName}_${modeName}`;
          modeIdMap[`${collectionName}:${modeName}`] = tempModeId;
          payload.variableModes.push({
            action: "CREATE",
            id: tempModeId,
            name: modeName,
            variableCollectionId: collectionId,
          });
        }
      }
    } else {
      collectionId = `temp_collection_${collectionName}`;
      const initialModeId = `temp_mode_${collectionName}_${modes[0]}`;
      modeIdMap[`${collectionName}:${modes[0]}`] = initialModeId;

      payload.variableCollections.push({
        action: "CREATE",
        id: collectionId,
        name: collectionName,
        initialModeId: initialModeId,
      });

      payload.variableModes.push({
        action: "UPDATE",
        id: initialModeId,
        name: modes[0],
        variableCollectionId: collectionId,
      });

      for (let i = 1; i < modes.length; i++) {
        const modeName = modes[i];
        const tempModeId = `temp_mode_${collectionName}_${modeName}`;
        modeIdMap[`${collectionName}:${modeName}`] = tempModeId;
        payload.variableModes.push({
          action: "CREATE",
          id: tempModeId,
          name: modeName,
          variableCollectionId: collectionId,
        });
      }
    }

    collectionIdMap[collectionName] = collectionId;

    for (const [varName, modeValues] of Object.entries(variables)) {
      const existingVar =
        existingVariablesByKey[`${collectionName}:${varName}`];
      const firstModeValue =
        modeValues[modes[0]] ?? Object.values(modeValues)[0];
      let resolvedType = detectType(firstModeValue);

      if (resolvedType === null) {
        const { collection: refCollection, path: refVarName } = parseAlias(
          firstModeValue as string,
        );
        const refExisting =
          existingVariablesByKey[`${refCollection}:${refVarName}`];
        if (refExisting) {
          resolvedType = refExisting.resolvedType;
        } else {
          const refConfig = tokens[refCollection];
          if (refConfig) {
            const refModes = refConfig.modes || ["default"];
            const refVariables = flattenVariables(
              refConfig.variables || {},
              refModes,
            );
            const refModeValues = refVariables[refVarName];
            if (refModeValues) {
              const refFirstValue =
                refModeValues[refModes[0]] ?? Object.values(refModeValues)[0];
              resolvedType = detectType(refFirstValue);
            }
          }
        }
        if (!resolvedType) resolvedType = "COLOR";
      }

      let variableId: string;

      if (existingVar) {
        variableId = existingVar.id;
      } else {
        variableId = `temp_var_${collectionName}_${varName.replace(/\//g, "_")}`;
        payload.variables.push({
          action: "CREATE",
          id: variableId,
          name: varName,
          variableCollectionId: collectionId,
          resolvedType: resolvedType,
        });
      }

      variableIdMap[`${collectionName}:${varName}`] = variableId;
    }
  }

  for (const collectionName of collectionOrder) {
    const config = tokens[collectionName];
    const modes = config.modes || ["default"];
    const variables = flattenVariables(config.variables || {}, modes);

    for (const [varName, modeValues] of Object.entries(variables)) {
      const variableId = variableIdMap[`${collectionName}:${varName}`];

      for (const modeName of modes) {
        const rawValue = modeValues[modeName];
        if (rawValue === undefined) continue;

        const modeId = modeIdMap[`${collectionName}:${modeName}`];

        let value: any;

        if (isAlias(rawValue)) {
          const { collection: refCollection, path: refVarName } =
            parseAlias(rawValue);
          const refVariableId = variableIdMap[`${refCollection}:${refVarName}`];

          if (!refVariableId) {
            console.error(`Alias not found: ${rawValue}`);
            continue;
          }

          value = { type: "VARIABLE_ALIAS", id: refVariableId };
        } else {
          const existingVar =
            existingVariablesByKey[`${collectionName}:${varName}`];
          const type = existingVar?.resolvedType || detectType(rawValue);
          value =
            type === "COLOR" && typeof rawValue === "string"
              ? hexToRgba(rawValue)
              : rawValue;
        }

        payload.variableModeValues.push({
          variableId: variableId,
          modeId: modeId,
          value: value,
        });
      }
    }
  }

  console.log("Pushing to Figma...");
  console.log(`Collections: ${payload.variableCollections.length} new`);
  console.log(`Modes: ${payload.variableModes.length}`);
  console.log(`Variables: ${payload.variables.length} new`);
  console.log(`Values: ${payload.variableModeValues.length}`);

  const { ok, data } = await postVariables(payload);

  if (ok) {
    console.log("Done!");
  } else {
    console.error("Error:", JSON.stringify(data, null, 2));
  }
};

main();
