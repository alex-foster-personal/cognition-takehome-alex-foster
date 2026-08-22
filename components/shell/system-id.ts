// One normalization for external-system ids, shared by the contract parser that
// builds the integration-status rows and by the modals that deep-link to them.
// Two copies of this rule is how a deep link quietly stops matching its row.

export function toSystemId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
