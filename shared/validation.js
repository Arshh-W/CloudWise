import { cloudwiseConfig } from "../config/cloudwise.config.js";

export function validateWorkload(value) {
  const errors = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return ["Request body must be a JSON object."];
  }

  if (!Array.isArray(value.rps) || value.rps.length !== cloudwiseConfig.hoursPerDay) {
    errors.push(`rps must be an array of exactly ${cloudwiseConfig.hoursPerDay} hourly numeric values.`);
  } else if (
    value.rps.some(
      (rps) => typeof rps !== "number" || !Number.isFinite(rps) || rps < 0,
    )
  ) {
    errors.push("Each rps value must be a finite, non-negative number.");
  }

  for (const field of ["users", "storageGb", "transferOutGb"]) {
    if (typeof value[field] !== "number" || !Number.isFinite(value[field]) || value[field] < 0) {
      errors.push(`${field} must be a finite, non-negative number.`);
    }
  }
  for (const field of ["osLevelControl", "onCampusData"]) {
    if (typeof value[field] !== "boolean") {
      errors.push(`${field} must be a boolean.`);
    }
  }
  if (value.name !== undefined && (typeof value.name !== "string" || value.name.length > 120)) {
    errors.push("name must be a string of at most 120 characters.");
  }
  return errors;
}
