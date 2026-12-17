/**
 * Pure deterministic physics and energy-balance helpers for Solvexis Smart Station
 * Interactive Lab simulations. Zero side effects; unit-tested with node:test.
 */

export interface SunTrackTelemetry {
  timeOfDay: number;
  sunProgress: number; // 0..1 across 06:00..18:00
  sunAzimuthDeg: number; // -75..+75
  sunElevationDeg: number; // 8..90
  airMassFactor: number; // 0.22..1.0 based on solar elevation
  fixedCosineFactor: number;
  trackerAngleDeg: number; // servo clamp -62..+62
  trackerCosineFactor: number;
  fixedWatts: number;
  trackerGrossWatts: number;
  trackerParasiticWatts: number;
  trackerNetWatts: number;
  ldrLeftMv: number;
  ldrRightMv: number;
  gainPercent: number;
}

export function computeSunTrackTelemetry(
  timeOfDay: number,
  isActivelyTracking: boolean,
  peakRatingW = 12.0
): SunTrackTelemetry {
  const clampedHour = Math.max(6, Math.min(18, timeOfDay));
  const sunProgress = (clampedHour - 6) / 12;
  const sunAzimuthDeg = (sunProgress - 0.5) * 150;
  const sunElevationDeg = Math.max(8, Math.sin(sunProgress * Math.PI) * 90);

  // Atmospheric optical attenuation near horizon (sunrise / sunset)
  const airMassFactor = Math.max(0.22, Math.pow(Math.sin((sunElevationDeg * Math.PI) / 180), 0.72));

  // Fixed panel is static zenith-oriented benchmark (with mild static bias)
  const fixedOffsetDeg = Math.abs(sunAzimuthDeg - -8);
  const fixedCosineFactor = Math.max(0.14, Math.cos((fixedOffsetDeg * Math.PI) / 180));

  // SunTrack active servo pivots to match solar azimuth within +-62 deg mechanical stop
  const trackerAngleDeg = Math.max(-62, Math.min(62, sunAzimuthDeg * 0.88));
  const trackerErrorDeg = Math.abs(sunAzimuthDeg - trackerAngleDeg);
  const trackerCosineFactor = Math.max(0.84, Math.cos((trackerErrorDeg * Math.PI) / 180));

  const fixedWatts = Number((peakRatingW * fixedCosineFactor * airMassFactor).toFixed(2));
  const trackerGrossWatts = Number((peakRatingW * trackerCosineFactor * airMassFactor).toFixed(2));
  const trackerParasiticWatts = isActivelyTracking ? 0.75 : 0.05;
  const trackerNetWatts = Number(Math.max(0, trackerGrossWatts - trackerParasiticWatts).toFixed(2));

  // Conceptual dual-LDR divider voltages in mV
  const residualErrRad = ((sunAzimuthDeg - trackerAngleDeg) * Math.PI) / 180;
  const baseMv = 1650 + 1850 * airMassFactor;
  const diffMv = Math.sin(residualErrRad) * 920;
  const ldrLeftMv = Math.round(Math.max(250, Math.min(4800, baseMv + diffMv)));
  const ldrRightMv = Math.round(Math.max(250, Math.min(4800, baseMv - diffMv)));

  const gainPercent =
    fixedWatts > 0.05
      ? Math.round(((trackerNetWatts - fixedWatts) / fixedWatts) * 100)
      : 0;

  return {
    timeOfDay: clampedHour,
    sunProgress,
    sunAzimuthDeg,
    sunElevationDeg,
    airMassFactor,
    fixedCosineFactor,
    trackerAngleDeg,
    trackerCosineFactor,
    fixedWatts,
    trackerGrossWatts,
    trackerParasiticWatts,
    trackerNetWatts,
    ldrLeftMv,
    ldrRightMv,
    gainPercent,
  };
}

export function computeSunTrackDailyWh(peakRatingW = 12.0): {
  fixedWh: number;
  trackerNetWh: number;
  advantagePct: number;
} {
  let fixedWh = 0;
  let trackerNetWh = 0;
  const dtHours = 0.25;
  for (let h = 6; h <= 18; h += dtHours) {
    const t = computeSunTrackTelemetry(h, true, peakRatingW);
    fixedWh += t.fixedWatts * dtHours;
    const avgParasitic = 0.16;
    trackerNetWh += Math.max(0, t.trackerGrossWatts - avgParasitic) * dtHours;
  }
  const fixedRounded = Number(fixedWh.toFixed(1));
  const trackerRounded = Number(trackerNetWh.toFixed(1));
  const advantagePct =
    fixedRounded > 0 ? Math.round(((trackerRounded - fixedRounded) / fixedRounded) * 100) : 0;
  return { fixedWh: fixedRounded, trackerNetWh: trackerRounded, advantagePct };
}

export interface RoadVoltPassYield {
  axleLoadN: number;
  mechWorkJ: number;
  electricalYieldJ: number;
  electricalYieldWh: number;
  peakDynamoVolts: number;
  peakDynamoWatts: number;
}

export function computeRoadVoltAxlePass(
  vehicleMassTons: number,
  axleCount: number,
  speedKmh: number,
  strokeMm = 16
): RoadVoltPassYield {
  const safeAxles = Math.max(2, axleCount);
  const perAxleKg = (vehicleMassTons * 1000) / safeAxles;
  const axleLoadN = perAxleKg * 9.81;
  const strokeM = strokeMm / 1000;

  const singleAxleWorkJ = axleLoadN * strokeM * 0.72;
  const totalMechWorkJ = singleAxleWorkJ * safeAxles;

  const chainEfficiency = 0.26;
  const electricalYieldJ = Number((totalMechWorkJ * chainEfficiency).toFixed(1));
  const electricalYieldWh = Number((electricalYieldJ / 3600).toFixed(4));

  const speedFactor = Math.max(0.45, Math.min(1.45, speedKmh / 28));
  const massFactor = Math.max(0.4, Math.min(1.5, vehicleMassTons / 11.5));
  const peakDynamoVolts = Number(Math.min(28, 14.5 * speedFactor * Math.sqrt(massFactor)).toFixed(1));
  const peakDynamoWatts = Number(Math.min(240, 45 * massFactor * speedFactor).toFixed(1));

  return {
    axleLoadN: Math.round(axleLoadN),
    mechWorkJ: Number(totalMechWorkJ.toFixed(1)),
    electricalYieldJ,
    electricalYieldWh,
    peakDynamoVolts,
    peakDynamoWatts,
  };
}

export interface DualHarvestBalance {
  solarOutputWatts: number;
  piezoOutputWatts: number;
  totalHarvestedWatts: number;
  stationBaseLoadWatts: number;
  netEnergyBalanceWatts: number;
  solarMixPct: number;
  piezoMixPct: number;
}

export function computeDualHarvestBalance(
  solarIrradiancePct: number,
  footTrafficPct: number
): DualHarvestBalance {
  const solarClamped = Math.max(0, Math.min(100, solarIrradiancePct));
  const stepsClamped = Math.max(0, Math.min(100, footTrafficPct));
  const solarOutputWatts = Number(((solarClamped / 100) * 18.2).toFixed(1));
  const piezoOutputWatts = Number(((stepsClamped / 100) * 8.4).toFixed(1));
  const totalHarvestedWatts = Number((solarOutputWatts + piezoOutputWatts).toFixed(1));
  const stationBaseLoadWatts = 4.2;
  const netEnergyBalanceWatts = Number((totalHarvestedWatts - stationBaseLoadWatts).toFixed(1));
  const solarMixPct = totalHarvestedWatts > 0 ? Math.round((solarOutputWatts / totalHarvestedWatts) * 100) : 0;
  const piezoMixPct = totalHarvestedWatts > 0 ? 100 - solarMixPct : 0;

  return {
    solarOutputWatts,
    piezoOutputWatts,
    totalHarvestedWatts,
    stationBaseLoadWatts,
    netEnergyBalanceWatts,
    solarMixPct,
    piezoMixPct,
  };
}
