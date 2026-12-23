import { cloudwiseConfig as config } from "../config/cloudwise.config.js";

const sum = (values) => values.reduce((total, value) => total + value, 0);

function neededInstances(rps, capacity) {
  return Math.max(
    config.minInstances,
    Math.ceil(rps / (capacity * config.targetUtilization)),
  );
}

function simulateElasticity(rps, capacity) {
  let activeInstances = config.minInstances;
  const pendingChanges = [];
  const hours = [];

  for (let hour = 0; hour < rps.length; hour += 1) {
    while (pendingChanges.length && pendingChanges[0].effectiveHour <= hour) {
      activeInstances = pendingChanges.shift().instances;
    }
    const needed = neededInstances(rps[hour], capacity);
    const servedInstances = activeInstances;
    hours.push({
      hour,
      rps: rps[hour],
      neededInstances: needed,
      activeInstances: servedInstances,
      slaBreach: servedInstances * capacity < rps[hour],
    });
    pendingChanges.push({
      effectiveHour: hour + config.scaleUpDelayHours,
      instances: needed,
    });
  }

  const fixedPeakInstances = Math.max(...hours.map((entry) => entry.neededInstances));
  const activeInstanceHours = sum(hours.map((entry) => entry.activeInstances));
  const fixedPeakInstanceHours = fixedPeakInstances * hours.length;
  const provisionedCapacity = sum(hours.map((entry) => entry.activeInstances * capacity));
  const wastedCapacity = sum(
    hours.map((entry) => Math.max(0, entry.activeInstances * capacity - entry.rps)),
  );

  return {
    hours,
    fixedPeakInstances,
    overProvisioningWastePercent: provisionedCapacity
      ? (wastedCapacity / provisionedCapacity) * 100
      : 0,
    savingsVsFixedPeakPercent: fixedPeakInstanceHours
      ? ((fixedPeakInstanceHours - activeInstanceHours) / fixedPeakInstanceHours) * 100
      : 0,
    slaBreachHours: hours.filter((entry) => entry.slaBreach).length,
    activeInstanceHours,
  };
}

function monthlyCostBreakdown(input, elasticity) {
  const { rps, users, storageGb, transferOutGb } = input;
  const peakRps = Math.max(...rps);
  const storage = storageGb * config.storage.monthlyRatePerGb;
  const transfer = transferOutGb * config.transferOut.ratePerGb;
  const tier = config.iaas.tiers.find(
    (candidate) => peakRps <= candidate.capacityRps * config.targetUtilization,
  ) ?? config.iaas.tiers[config.iaas.tiers.length - 1];
  const iaasInstances = rps.map((value) =>
    neededInstances(value, tier.capacityRps),
  );
  const iaasInstanceHours = sum(iaasInstances) * config.daysPerMonth;
  const reservedInstances = Math.max(...iaasInstances);
  const paasInstances = rps.map((value) =>
    neededInstances(value, config.paas.capacityRps),
  );
  const paasInstanceHours = sum(paasInstances) * config.daysPerMonth;

  const costs = [
    {
      id: "onDemandIaas",
      label: "On-demand IaaS",
      compute: iaasInstanceHours * tier.hourlyRate,
      storage,
      transfer,
      detail: `${tier.name} tier · ${iaasInstanceHours} instance-hours`,
    },
    {
      id: "reservedIaas",
      label: "Reserved IaaS",
      compute:
        reservedInstances *
        config.hoursPerMonth *
        tier.hourlyRate *
        (1 - config.iaas.reservedDiscount),
      storage,
      transfer,
      detail: `${reservedInstances} ${tier.name} instance(s) reserved for ${config.hoursPerMonth} hours`,
    },
    {
      id: "paas",
      label: "PaaS",
      compute: paasInstanceHours * config.paas.hourlyRate,
      storage,
      transfer,
      detail: `${paasInstanceHours} PaaS instance-hours`,
    },
    {
      id: "saas",
      label: "SaaS",
      compute: users * config.saas.monthlyRatePerUser,
      storage,
      transfer,
      detail: `₹${config.saas.monthlyRatePerUser} per user/month`,
    },
    {
      id: "onPrem",
      label: "On-premise",
      compute:
        config.onPrem.vmPurchaseCost / config.onPrem.amortizationMonths +
        config.onPrem.monthlyPowerAndUpkeep,
      storage,
      transfer,
      detail: `VM amortization + power/upkeep; fixed ${config.onPrem.capacityRps} RPS capacity${
        peakRps > config.onPrem.capacityRps ? " (below workload peak)" : ""
      }`,
    },
  ].map((entry) => ({
    ...entry,
    compute: round(entry.compute),
    storage: round(entry.storage),
    transfer: round(entry.transfer),
    total: round(entry.compute + entry.storage + entry.transfer),
  }));

  return {
    currency: "INR",
    periodHours: config.hoursPerMonth,
    elasticityComputeInstanceHours: elasticity.activeInstanceHours,
    options: costs,
  };
}

function round(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function recommend(input) {
  const peak = Math.max(...input.rps);
  const average = sum(input.rps) / input.rps.length;
  const bursty = average > 0 && peak / average >= 2;
  const serviceModel = input.osLevelControl
    ? "IaaS"
    : bursty
      ? "PaaS"
      : "SaaS";
  const deploymentModel = input.onCampusData ? "Hybrid cloud" : "Public cloud";
  const rationale = [];

  if (input.osLevelControl) {
    rationale.push("OS-level control is required, so IaaS is the best service-model fit.");
  } else if (bursty) {
    rationale.push("The workload is bursty and does not require OS control, favoring managed PaaS scaling.");
  } else {
    rationale.push("The workload is relatively steady and does not require OS control, favoring low-operations SaaS.");
  }
  if (input.onCampusData) {
    rationale.push("On-campus data favors a hybrid deployment to keep sensitive systems close to campus.");
  } else {
    rationale.push("No on-campus data constraint was selected, so public cloud is the simplest deployment.");
  }

  return { serviceModel, deploymentModel, rationale };
}

function optimizeReservedMix(input, tier) {
  const demand = input.rps.map((value) => neededInstances(value, tier.capacityRps));
  const peak = Math.max(...demand);
  const hourlyDemandCost = sum(demand) * config.daysPerMonth * tier.hourlyRate;
  let best = {
    reservedBaseInstances: 0,
    onDemandPeakInstances: peak,
    monthlyCompute: hourlyDemandCost,
  };

  for (let base = 1; base <= peak; base += 1) {
    const reservedCost =
      base *
      config.hoursPerMonth *
      tier.hourlyRate *
      (1 - config.iaas.reservedDiscount);
    const onDemandCost =
      sum(demand.map((instances) => Math.max(0, instances - base))) *
      config.daysPerMonth *
      tier.hourlyRate;
    if (reservedCost + onDemandCost < best.monthlyCompute) {
      best = {
        reservedBaseInstances: base,
        onDemandPeakInstances: peak - base,
        monthlyCompute: reservedCost + onDemandCost,
      };
    }
  }
  return { ...best, monthlyCompute: round(best.monthlyCompute), tier: tier.name };
}

export function estimateWorkload(input) {
  const tier =
    config.iaas.tiers.find(
      (candidate) => Math.max(...input.rps) <= candidate.capacityRps * config.targetUtilization,
    ) ?? config.iaas.tiers[config.iaas.tiers.length - 1];
  const elasticity = simulateElasticity(input.rps, tier.capacityRps);
  const costBreakdown = monthlyCostBreakdown(input, elasticity);
  const onPremOption = costBreakdown.options.find((option) => option.id === "onPrem");
  const onPrem = onPremOption.total;
  const cloudBestOption = costBreakdown.options
    .filter((option) => option.id !== "onPrem")
    .reduce((best, option) => option.total < best.total ? option : best);
  const onPremRecurring =
    config.onPrem.monthlyPowerAndUpkeep + onPremOption.storage + onPremOption.transfer;
  const monthlySavings = cloudBestOption.total - onPremRecurring;
  const breakEvenMonth = monthlySavings > 0
    ? Math.floor(config.onPrem.vmPurchaseCost / monthlySavings) + 1
    : null;

  return {
    recommendation: recommend(input),
    costBreakdown,
    elasticity,
    bonuses: {
      breakEven: {
        onPremMonthlyEquivalent: onPrem,
        cloudMonthlyEquivalent: cloudBestOption.total,
        onPremRecurringMonthly: round(onPremRecurring),
        monthOnPremBeatsCloud: breakEvenMonth,
        interpretation:
          breakEvenMonth
            ? `On-premise cumulative cost becomes lower than ${cloudBestOption.label} after ${breakEvenMonth} month(s), assuming a constant workload.`
            : `On-premise does not beat ${cloudBestOption.label} on cumulative cost at a constant monthly workload.`,
      },
      reservedMix: optimizeReservedMix(input, tier),
    },
  };
}

export { simulateElasticity };
