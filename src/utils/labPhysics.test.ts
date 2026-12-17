import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSunTrackTelemetry,
  computeSunTrackDailyWh,
  computeRoadVoltAxlePass,
  computeDualHarvestBalance,
} from './labPhysics.ts';

describe('SunTrack Telemetry Physics', () => {
  it('captures higher morning & late afternoon energy vs fixed 25-degree panel', () => {
    const morning = computeSunTrackTelemetry(8.0, true, 12.0);
    const noon = computeSunTrackTelemetry(12.0, true, 12.0);
    const afternoon = computeSunTrackTelemetry(16.0, true, 12.0);

    assert.ok(morning.trackerGrossWatts > morning.fixedWatts);
    assert.ok(afternoon.trackerGrossWatts > afternoon.fixedWatts);
    assert.ok(noon.trackerGrossWatts >= morning.trackerGrossWatts);
    assert.ok(morning.trackerAngleDeg < 0);
    assert.ok(afternoon.trackerAngleDeg > 0);
  });

  it('produces net positive daily energy advantage even after servo draw', () => {
    const daily = computeSunTrackDailyWh(12.0);
    assert.ok(daily.trackerNetWh > daily.fixedWh);
    assert.ok(daily.advantagePct > 10);
  });
});

describe('RoadVolt Kinetic Axle Recovery', () => {
  it('scales harvested electrical yield proportionally to vehicle weight', () => {
    const car = computeRoadVoltAxlePass(1.8, 2, 28);
    const bus = computeRoadVoltAxlePass(11.5, 2, 28);
    const truck = computeRoadVoltAxlePass(18.0, 3, 25);

    assert.ok(bus.electricalYieldJ > car.electricalYieldJ * 4);
    assert.ok(truck.electricalYieldJ > bus.electricalYieldJ);
    assert.ok(bus.electricalYieldJ < bus.mechWorkJ);
  });

  it('keeps peak BLDC voltage and power bounded across speeds', () => {
    const slow = computeRoadVoltAxlePass(11.5, 2, 15);
    const fast = computeRoadVoltAxlePass(11.5, 2, 40);
    assert.ok(fast.peakDynamoWatts > slow.peakDynamoWatts);
    assert.ok(fast.peakDynamoVolts <= 28);
  });
});

describe('Dual-Harvest Station Energy Balance', () => {
  it('matches default dashboard presets cleanly and handles night mode', () => {
    const dash = computeDualHarvestBalance(47, 45);
    assert.equal(dash.solarOutputWatts, 8.6);
    assert.equal(dash.piezoOutputWatts, 3.8);
    assert.equal(dash.totalHarvestedWatts, 12.4);
    assert.equal(dash.netEnergyBalanceWatts, 8.2);

    const night = computeDualHarvestBalance(0, 55);
    assert.equal(night.solarOutputWatts, 0);
    assert.ok(night.piezoOutputWatts > 0);
    assert.equal(night.solarMixPct, 0);
    assert.equal(night.piezoMixPct, 100);
  });
});
