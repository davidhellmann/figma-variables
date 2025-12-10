import "dotenv/config";

const FILE_KEY = process.env.FIGMA_FILE_KEY;
const TOKEN = process.env.FIGMA_TOKEN;

export const fetchVariables = async () => {
  const res = await fetch(
    `https://api.figma.com/v1/files/${FILE_KEY}/variables/local`,
    { headers: { "X-Figma-Token": TOKEN! } },
  );
  const data = await res.json();
  return data.meta || { variables: {}, variableCollections: {} };
};

export const postVariables = async (payload: object) => {
  const res = await fetch(
    `https://api.figma.com/v1/files/${FILE_KEY}/variables`,
    {
      method: "POST",
      headers: {
        "X-Figma-Token": TOKEN!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  return { ok: res.ok, data: await res.json() };
};
