import assert from "node:assert/strict";
import test from "node:test";
import { measuredProgress, resolveMeasurement, measurementSnapshot, measurementChanged, measurementDefinitionChanged, goalProgressInput } from "../../src/features/planning/goal-measurement";

test("goal measurements calculate exact increasing/decreasing progress and retain actual values", () => {
  assert.equal(measuredProgress("0", "12", "3"), 25);
  assert.equal(measuredProgress("1000", "0", "250"), 75);
  assert.equal(measuredProgress("0", "200", "1"), 1);
  assert.equal(measuredProgress("0", "0.000003", "0.000001"), 33);
  assert.equal(measuredProgress("10", "20", "0"), 0);
  assert.equal(measuredProgress("10", "20", "30"), 100);
  assert.equal(measuredProgress("20", "10", "30"), 0);
  assert.equal(measuredProgress("20", "10", "0"), 100);
  assert.throws(() => measuredProgress("1", "1.000000", "2"));
  const result = resolveMeasurement({measurementType:"quantity",baselineValue:"10",targetValue:"20",currentValue:"30",measurementUnit:" livros ",manualProgress:7});
  assert.equal(result.manualProgress,100); assert.equal(result.currentValue,"30.000000"); assert.equal(result.measurementUnit,"livros");
});

test("money requires cents, quantities require a unit, and invalid values cannot be stored", () => {
  const money = {measurementType:"money" as const,baselineValue:"1000",targetValue:"0",currentValue:"250,01",manualProgress:99};
  const result = resolveMeasurement(money);
  assert.equal(result.measurementUnit,"BRL");assert.equal(result.currentValue,"250.010000");assert.equal(result.manualProgress,75);
  assert.throws(() => resolveMeasurement({...money,currentValue:"0.001"}));
  for(const currentValue of ["-1","1000000000","0.0000001","1.000,00","NaN"])assert.throws(()=>resolveMeasurement({...money,currentValue}));
  assert.throws(()=>resolveMeasurement({...money,measurementType:"quantity"}));
  assert.throws(()=>resolveMeasurement({...money,currentValue:null}));
});

test("legacy updates preserve computed goals; explicit manual mode clears measurement fields", () => {
  const manual = measurementSnapshot({manualProgress:27});
  assert.deepEqual(resolveMeasurement({manualProgress:27},manual),manual);
  const computed = resolveMeasurement({measurementType:"quantity",baselineValue:"0",targetValue:"12",currentValue:"3",measurementUnit:"livros",manualProgress:99});
  assert.deepEqual(resolveMeasurement({manualProgress:1},computed),computed);
  assert.deepEqual(resolveMeasurement({measurementType:"manual",manualProgress:40},computed),measurementSnapshot({manualProgress:40}));
  const after = resolveMeasurement({...computed,currentValue:"6"});
  assert.equal(measurementChanged(computed,after),true); assert.equal(measurementDefinitionChanged(computed,after),false);
  assert.equal(measurementDefinitionChanged(computed,resolveMeasurement({...computed,targetValue:"24"})),true);
  assert.equal(measurementChanged(computed,{...computed}),false);
  assert.equal(goalProgressInput.safeParse({id:"00000000-0000-4000-8000-000000000000",expectedVersion:1,manualProgress:101}).success,false);
});
