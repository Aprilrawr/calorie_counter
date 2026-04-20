const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "calorie-counter.json");

function numberOrZero(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

const defaultGoalNutrients = {
  calories: 1200,
  protein: 120,
  carbs: 140,
  fiber: 30,
  sugar: 40,
  fats: 50,
};

const defaultMicronutrientRecommendations = {
  biotin: { label: "Biotin", unit: "mcg", recommended: 30, max: null },
  choline: { label: "Choline", unit: "mg", recommended: 425, max: 3500 },
  folate: { label: "Folate", unit: "mcg", recommended: 400, max: 1000 },
  niacin: { label: "Niacin", unit: "mg", recommended: 14, max: 35 },
  pantothenic_acid: { label: "Pantothenic Acid", unit: "mg", recommended: 5, max: null },
  riboflavin: { label: "Riboflavin", unit: "mg", recommended: 1.1, max: null },
  thiamin: { label: "Thiamin", unit: "mg", recommended: 1.1, max: null },
  vitamin_a: { label: "Vitamin A", unit: "mcg", recommended: 700, max: 3000 },
  vitamin_b6: { label: "Vitamin B6", unit: "mg", recommended: 1.3, max: 100 },
  vitamin_b12: { label: "Vitamin B12", unit: "mcg", recommended: 2.4, max: null },
  vitamin_c: { label: "Vitamin C", unit: "mg", recommended: 75, max: 2000 },
  vitamin_d: { label: "Vitamin D", unit: "mcg", recommended: 15, max: 100 },
  vitamin_e: { label: "Vitamin E", unit: "mg", recommended: 15, max: 1000 },
  vitamin_k: { label: "Vitamin K", unit: "mcg", recommended: 90, max: null },
  arsenic: { label: "Arsenic", unit: "mg", recommended: null, max: null },
  boron: { label: "Boron", unit: "mg", recommended: null, max: 20 },
  calcium: { label: "Calcium", unit: "mg", recommended: 1000, max: 2500 },
  chloride: { label: "Chloride", unit: "mg", recommended: 2300, max: 3600 },
  chromium: { label: "Chromium", unit: "mcg", recommended: 25, max: null },
  copper: { label: "Copper", unit: "mcg", recommended: 900, max: 10000 },
  fluoride: { label: "Fluoride", unit: "mg", recommended: 3, max: 10 },
  iodine: { label: "Iodine", unit: "mcg", recommended: 150, max: 1100 },
  iron: { label: "Iron", unit: "mg", recommended: 18, max: 45 },
  magnesium: { label: "Magnesium", unit: "mg", recommended: 320, max: 350 },
  manganese: { label: "Manganese", unit: "mg", recommended: 1.8, max: 11 },
  molybdenum: { label: "Molybdenum", unit: "mcg", recommended: 45, max: 2000 },
  nickel: { label: "Nickel", unit: "mg", recommended: null, max: 1 },
  phosphorus: { label: "Phosphorus", unit: "mg", recommended: 700, max: 4000 },
  potassium: { label: "Potassium", unit: "mg", recommended: 2600, max: null },
  selenium: { label: "Selenium", unit: "mcg", recommended: 55, max: 400 },
  silicon: { label: "Silicon", unit: "mg", recommended: null, max: null },
  sodium: { label: "Sodium", unit: "mg", recommended: 1500, max: 2300 },
  sulfate: { label: "Sulfate", unit: "mg", recommended: null, max: null },
  vanadium: { label: "Vanadium", unit: "mg", recommended: null, max: 1.8 },
  zinc: { label: "Zinc", unit: "mg", recommended: 8, max: 40 },
};

const defaultData = {
  goals: {
    daily: {
      ...defaultGoalNutrients,
    },
    weekly: {
      calories: defaultGoalNutrients.calories * 7,
      protein: defaultGoalNutrients.protein * 7,
      carbs: defaultGoalNutrients.carbs * 7,
      fiber: defaultGoalNutrients.fiber * 7,
      sugar: defaultGoalNutrients.sugar * 7,
      fats: defaultGoalNutrients.fats * 7,
    },
    monthly: {
      calories: defaultGoalNutrients.calories * 30,
      protein: defaultGoalNutrients.protein * 30,
      carbs: defaultGoalNutrients.carbs * 30,
      fiber: defaultGoalNutrients.fiber * 30,
      sugar: defaultGoalNutrients.sugar * 30,
      fats: defaultGoalNutrients.fats * 30,
    },
    updatedAt: new Date().toISOString(),
  },
  settings: {
    caloriesPerStep: 0.04,
    micronutrientRecommendations: defaultMicronutrientRecommendations,
    micronutrientDisplayKeys: ["cholesterol", "potassium", "sodium", "calcium", "iron", "vitamin_c", "fiber"],
  },
  weight: {
    goalKg: 52,
    currentKg: null,
    logs: [],
  },
  foods: [],
  presets: [],
  foodLogs: [],
  workouts: [],
  steps: [],
  completedDays: [],
  counters: {
    food: 0,
    preset: 0,
    foodLog: 0,
    workout: 0,
    step: 0,
    completedDay: 0,
    weightLog: 0,
  },
};

function ensureStore() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify(defaultData, null, 2), "utf-8");
  }
}

function normalizeData(raw) {
  const rawGoals = raw.goals || {};
  const isLegacyFlatGoals = rawGoals && !rawGoals.daily && "calories" in rawGoals;
  const migratedDailyGoals = isLegacyFlatGoals
    ? {
        calories: Number(rawGoals.calories) || defaultGoalNutrients.calories,
        protein: Number(rawGoals.protein) || defaultGoalNutrients.protein,
        carbs: Number(rawGoals.carbs) || defaultGoalNutrients.carbs,
        fiber: Number(rawGoals.fiber) || defaultGoalNutrients.fiber,
        sugar: Number(rawGoals.sugar) || defaultGoalNutrients.sugar,
        fats: Number(rawGoals.fats) || defaultGoalNutrients.fats,
      }
    : null;

  const daily = {
    ...defaultData.goals.daily,
    ...(migratedDailyGoals || rawGoals.daily || {}),
  };

  return {
    ...defaultData,
    ...raw,
    goals: {
      ...defaultData.goals,
      ...rawGoals,
      daily,
      weekly: { ...defaultData.goals.weekly, ...(rawGoals.weekly || {}) },
      monthly: { ...defaultData.goals.monthly, ...(rawGoals.monthly || {}) },
      updatedAt: rawGoals.updatedAt || new Date().toISOString(),
    },
    settings: {
      ...defaultData.settings,
      ...(raw.settings || {}),
      micronutrientRecommendations: {
        ...defaultMicronutrientRecommendations,
        ...((raw.settings || {}).micronutrientRecommendations || {}),
      },
      micronutrientDisplayKeys: Array.isArray((raw.settings || {}).micronutrientDisplayKeys)
        ? (raw.settings || {}).micronutrientDisplayKeys
        : defaultData.settings.micronutrientDisplayKeys,
    },
    weight: {
      ...defaultData.weight,
      ...(raw.weight || {}),
      goalKg: numberOrZero((raw.weight || {}).goalKg) || defaultData.weight.goalKg,
      currentKg:
        (raw.weight || {}).currentKg === null || (raw.weight || {}).currentKg === undefined
          ? null
          : numberOrZero((raw.weight || {}).currentKg),
      logs: Array.isArray((raw.weight || {}).logs) ? (raw.weight || {}).logs : [],
    },
    foods: Array.isArray(raw.foods) ? raw.foods : [],
    presets: Array.isArray(raw.presets) ? raw.presets : [],
    foodLogs: Array.isArray(raw.foodLogs) ? raw.foodLogs : [],
    workouts: Array.isArray(raw.workouts) ? raw.workouts : [],
    steps: Array.isArray(raw.steps) ? raw.steps : [],
    completedDays: Array.isArray(raw.completedDays) ? raw.completedDays : [],
    counters: { ...defaultData.counters, ...(raw.counters || {}) },
  };
}

function readData() {
  ensureStore();
  const text = fs.readFileSync(dbPath, "utf-8");
  const parsed = JSON.parse(text || "{}");
  return normalizeData(parsed);
}

function saveData(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), "utf-8");
}

function updateData(updater) {
  const data = readData();
  const result = updater(data);
  saveData(data);
  return result;
}

function nextId(data, key) {
  data.counters[key] = Number(data.counters[key] || 0) + 1;
  return data.counters[key];
}

module.exports = {
  readData,
  updateData,
  nextId,
  defaultMicronutrientRecommendations,
};
