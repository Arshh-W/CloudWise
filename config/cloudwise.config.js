const hoursPerDay = 24;
const daysPerMonth = 30;
const hoursPerMonth = hoursPerDay * daysPerMonth;

export const cloudwiseConfig = Object.freeze({
  targetUtilization: 0.7,
  minInstances: 1,
  scaleUpDelayHours: 1,
  daysPerMonth,
  hoursPerDay,
  hoursPerMonth,
  iaas: {
    tiers: [
      { name: "Small", hourlyRate: 4, capacityRps: 100 },
      { name: "Medium", hourlyRate: 8, capacityRps: 200 },
      { name: "Large", hourlyRate: 16, capacityRps: 400 },
    ],
    reservedDiscount: 0.4,
  },
  paas: { hourlyRate: 6, capacityRps: 150 },
  saas: { monthlyRatePerUser: 150 },
  onPrem: {
    vmPurchaseCost: 240000,
    amortizationMonths: 36,
    monthlyPowerAndUpkeep: 3000,
    capacityRps: 400,
  },
  storage: { monthlyRatePerGb: 2 },
  transferOut: { ratePerGb: 5 },
});

export default cloudwiseConfig;
