import { cloudwiseConfig } from "../../config/cloudwise.config.js";

export const presets = {
  "College ERP": {
    rps: [18, 12, 10, 10, 12, 25, 55, 90, 130, 165, 180, 170, 150, 145, 155, 175, 190, 160, 100, 75, 58, 42, 30, 22],
    users: 800,
    storageGb: 500,
    transferOutGb: 900,
    osLevelControl: true,
    onCampusData: true,
  },
  "Food Delivery": {
    rps: [8, 6, 5, 5, 7, 12, 20, 35, 48, 55, 72, 110, 150, 90, 60, 75, 120, 210, 280, 250, 170, 90, 35, 15],
    users: 2400,
    storageGb: 120,
    transferOutGb: 1800,
    osLevelControl: false,
    onCampusData: false,
  },
};

export function parseWorkloadDescription(description, current) {
  const phrase = description.toLowerCase();
  const presetName = /food|delivery|restaurant|lunch/.test(phrase)
    ? "Food Delivery"
    : /erp|college|campus|student/.test(phrase)
      ? "College ERP"
      : null;
  const base = presetName ? presets[presetName] : current;
  const quantity = (pattern, fallback) => {
    const match = phrase.match(pattern);
    return match ? Number(match[1]) : fallback;
  };
  return {
    ...base,
    users: quantity(/(\d+(?:\.\d+)?)\s*users?/, base.users),
    storageGb: quantity(/(\d+(?:\.\d+)?)\s*(?:gb\s*)?storage/, base.storageGb),
    transferOutGb: quantity(/(\d+(?:\.\d+)?)\s*(?:gb\s*)?(?:transfer|egress)/, base.transferOutGb),
    osLevelControl: /os[- ]level|root access|system control/.test(phrase)
      ? true
      : /no os control|managed only/.test(phrase)
        ? false
        : base.osLevelControl,
    onCampusData: /on[- ]campus|campus data|sensitive campus/.test(phrase)
      ? true
      : /no on[- ]campus|off[- ]campus data/.test(phrase)
        ? false
        : base.onCampusData,
  };
}

export const defaultWorkload = {
  rps: Array(cloudwiseConfig.hoursPerDay).fill(0),
  users: 100,
  storageGb: 50,
  transferOutGb: 100,
  osLevelControl: false,
  onCampusData: false,
};
