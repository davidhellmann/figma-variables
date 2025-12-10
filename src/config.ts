export interface CollectionConfig {
  prefix: string | null;
  unit: string | null;
  types: string[];
}

export interface Config {
  collections: {
    [collection: string]: CollectionConfig;
  };
}

const config: Config = {
  collections: {
    primitives: {
      prefix: "dt-color",
      unit: null,
      types: ["COLOR"],
    },
    semantic: {
      prefix: null,
      unit: null,
      types: ["COLOR"],
    },
    spacing: {
      prefix: "dt-spacing",
      unit: "px",
      types: ["FLOAT"],
    },
    radius: {
      prefix: "dt-radius",
      unit: "px",
      types: ["FLOAT"],
    },
    typography: {
      prefix: "dt-font",
      unit: null,
      types: ["STRING", "FLOAT"],
    },
  },
};

export default config;
