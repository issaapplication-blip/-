import { describe, expect, test } from "bun:test";
import { calculateWalkingMetrics, estimateStepsForCalories } from "../public/js/steps-to-calories.js";

describe("RAFIQ steps-to-calories calculations", () => {
  test("estimates distance and duration from steps, height and pace", () => {
    const result = calculateWalkingMetrics({ steps: 5000, weightKg: 70, heightCm: 170, pace: "moderate" });
    expect(result.distanceKm).toBeCloseTo(3.5105, 3);
    expect(result.durationMinutes).toBe(50);
    expect(result.cadenceSpm).toBe(100);
  });

  test("estimates energy expenditure using selected pace and body weight", () => {
    const result = calculateWalkingMetrics({ steps: 5000, weightKg: 70, heightCm: 170, pace: "moderate" });
    expect(result.calories).toBeCloseTo(204.1667, 2);
  });

  test("returns zero distance, duration and calories for zero steps", () => {
    const result = calculateWalkingMetrics({ steps: 0, weightKg: 70, heightCm: 170 });
    expect(result.distanceKm).toBe(0);
    expect(result.durationMinutes).toBe(0);
    expect(result.calories).toBe(0);
  });

  test("estimates steps needed for a calorie target", () => {
    expect(estimateStepsForCalories({ targetCalories: 100, weightKg: 70, pace: "moderate" })).toBe(2450);
  });

  test("rejects out-of-range measurements and unknown pace", () => {
    expect(() => calculateWalkingMetrics({ steps: 100001, weightKg: 70, heightCm: 170 })).toThrow();
    expect(() => calculateWalkingMetrics({ steps: 10.5, weightKg: 70, heightCm: 170 })).toThrow();
    expect(() => calculateWalkingMetrics({ steps: "", weightKg: 70, heightCm: 170 })).toThrow();
    expect(() => calculateWalkingMetrics({ steps: 100, weightKg: 20, heightCm: 170 })).toThrow();
    expect(() => calculateWalkingMetrics({ steps: 100, weightKg: 70, heightCm: 170, pace: "run" })).toThrow();
    expect(() => estimateStepsForCalories({ targetCalories: 0, weightKg: 70 })).toThrow();
  });
});
