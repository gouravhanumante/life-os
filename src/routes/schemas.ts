export const idParams = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "string", pattern: "^[1-9][0-9]{0,14}$" } },
} as const;

export const date = { type: "string", format: "date" } as const;

export interface IdParams {
  id: string;
}
