const path = require("path");
const fs = require("fs");
const express = require("express");
const ExcelJS = require("exceljs");
const { google } = require("googleapis");
const { GoogleAuth } = require("google-auth-library");
const { readData, updateData, nextId, defaultMicronutrientRecommendations } = require("./db");

const app = express();
const PORT = process.env.PORT || 4000;
const nutrientFields = ["calories", "protein", "carbs", "fiber", "sugar", "fats"];
const trackedMicronutrientFields = Object.keys(defaultMicronutrientRecommendations);
const USDA_API_KEY = process.env.USDA_API_KEY || "DEMO_KEY";
const USDA_USING_DEMO = !process.env.USDA_API_KEY;
const completedDaysArchivePath = path.join(__dirname, "..", "data", "completed-days.json");
const completedDaysWorkbookPath = path.join(__dirname, "..", "data", "calorie-counter-log.xlsx");

// Google Sheets Configuration
const GOOGLE_SHEETS_ENABLED = Boolean(process.env.GOOGLE_SHEETS_ENABLED);
const GOOGLE_SHEETS_ID = process.env.GOOGLE_SHEETS_ID || "";
const GOOGLE_SHEETS_CREDENTIALS = process.env.GOOGLE_SHEETS_CREDENTIALS ? JSON.parse(process.env.GOOGLE_SHEETS_CREDENTIALS) : null;
const COMMON_FOODS = [
  {
    provider: "Built-in",
    external_id: "local:egg-large",
    name: "Egg, large",
    serving_size: "1 large egg (50 g)",
    calories: 72,
    protein: 6.3,
    carbs: 0.4,
    fiber: 0,
    sugar: 0.2,
    fats: 4.8,
  },
  {
    provider: "Built-in",
    external_id: "local:egg-white",
    name: "Egg white",
    serving_size: "1 large egg white (33 g)",
    calories: 17,
    protein: 3.6,
    carbs: 0.2,
    fiber: 0,
    sugar: 0.2,
    fats: 0.1,
  },
  {
    provider: "Built-in",
    external_id: "local:banana-medium",
    name: "Banana, medium",
    serving_size: "1 medium banana (118 g)",
    calories: 105,
    protein: 1.3,
    carbs: 27,
    fiber: 3.1,
    sugar: 14.4,
    fats: 0.4,
  },
  {
    provider: "Built-in",
    external_id: "local:apple-medium",
    name: "Apple, medium",
    serving_size: "1 medium apple (182 g)",
    calories: 95,
    protein: 0.5,
    carbs: 25.1,
    fiber: 4.4,
    sugar: 18.9,
    fats: 0.3,
  },
  {
    provider: "Built-in",
    external_id: "local:rice-cooked-cup",
    name: "Rice, white, cooked",
    serving_size: "1 cup cooked (158 g)",
    calories: 205,
    protein: 4.3,
    carbs: 44.5,
    fiber: 0.6,
    sugar: 0.1,
    fats: 0.4,
  },
  {
    provider: "Built-in",
    external_id: "local:chicken-breast-cooked-100g",
    name: "Chicken breast, cooked",
    serving_size: "100 g",
    calories: 165,
    protein: 31,
    carbs: 0,
    fiber: 0,
    sugar: 0,
    fats: 3.6,
  },
  {
    provider: "Built-in",
    external_id: "local:oats-dry-halfcup",
    name: "Oats, dry",
    serving_size: "1/2 cup dry (40 g)",
    calories: 150,
    protein: 5,
    carbs: 27,
    fiber: 4,
    sugar: 1,
    fats: 3,
  },
  {
    provider: "Built-in",
    external_id: "local:milk-2-cup",
    name: "Milk, 2%",
    serving_size: "1 cup (244 ml)",
    calories: 122,
    protein: 8.1,
    carbs: 12,
    fiber: 0,
    sugar: 12,
    fats: 4.8,
  },
  {
    provider: "Built-in",
    external_id: "local:greek-yogurt-plain-170g",
    name: "Greek yogurt, plain",
    serving_size: "170 g",
    calories: 100,
    protein: 17,
    carbs: 6,
    fiber: 0,
    sugar: 6,
    fats: 0.7,
  },
  {
    provider: "Built-in",
    external_id: "local:japchae-large-bowl",
    name: "Japchae",
    serving_size: "1 large bowl (350 g)",
    calories: 500,
    protein: 12,
    carbs: 70,
    fiber: 5,
    sugar: 10,
    fats: 20,
    micronutrients: {
      cholesterol: 0,
      potassium: 300,
      sodium: 900,
      calcium: 60,
      iron: 1.8,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:bread-whole-wheat-slice",
    name: "Bread, whole wheat",
    serving_size: "1 slice (28 g)",
    calories: 80,
    protein: 4,
    carbs: 14,
    fiber: 2,
    sugar: 2,
    fats: 1,
  },
  {
    provider: "Built-in",
    external_id: "local:peanut-butter-tbsp",
    name: "Peanut butter",
    serving_size: "1 tbsp (16 g)",
    calories: 94,
    protein: 3.6,
    carbs: 3.2,
    fiber: 1,
    sugar: 1.7,
    fats: 8,
  },
  {
    provider: "Built-in",
    external_id: "local:almonds-28g",
    name: "Almonds",
    serving_size: "28 g",
    calories: 164,
    protein: 6,
    carbs: 6.1,
    fiber: 3.5,
    sugar: 1.2,
    fats: 14.2,
  },
  {
    provider: "Built-in",
    external_id: "local:broccoli-cup",
    name: "Broccoli, chopped",
    serving_size: "1 cup (91 g)",
    calories: 31,
    protein: 2.5,
    carbs: 6,
    fiber: 2.4,
    sugar: 1.5,
    fats: 0.3,
  },
  {
    provider: "Built-in",
    external_id: "local:salmon-cooked-100g",
    name: "Salmon, cooked",
    serving_size: "100 g",
    calories: 206,
    protein: 22,
    carbs: 0,
    fiber: 0,
    sugar: 0,
    fats: 12,
  },
  {
    provider: "Built-in",
    external_id: "local:potato-medium",
    name: "Potato, medium",
    serving_size: "1 medium (173 g)",
    calories: 161,
    protein: 4.3,
    carbs: 36.6,
    fiber: 3.8,
    sugar: 1.9,
    fats: 0.2,
  },
  {
    provider: "Built-in",
    external_id: "local:rudolphs-sourdough-multigrain-bread",
    name: "Rudolph's Sourdough Multigrain Bread",
    serving_size: "2 slices (130 g)",
    calories: 330,
    protein: 14,
    carbs: 63,
    fiber: 7,
    sugar: 2,
    fats: 3.5,
    micronutrients: {
      cholesterol: 0,
      sodium: 550,
      potassium: 250,
      calcium: 125,
      iron: 4.5,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:dempsters-multigrain-sliced-bread",
    name: "Dempster's Multigrain Sliced Bread",
    serving_size: "2 slices (75 g)",
    calories: 180,
    protein: 7,
    carbs: 33,
    fiber: 4,
    sugar: 2,
    fats: 2.5,
    micronutrients: {
      cholesterol: 0,
      sodium: 250,
      potassium: 175,
      calcium: 75,
      iron: 2,
      thiamin: 0.175,
      vitamin_b6: 0.1,
      folate: 35,
      vitamin_b12: 0,
      pantothenic_acid: 0.5,
      phosphorus: 125,
      magnesium: 50,
      zinc: 1.25,
      selenium: 30,
      copper: 0.23,
      manganese: 1.15,
      molybdenum: 27,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:soft-tofu-100g",
    name: "Soft Tofu",
    serving_size: "100 g",
    calories: 55,
    protein: 5.3,
    carbs: 1.9,
    fiber: 0.3,
    sugar: 0.7,
    fats: 2.7,
  },
  {
    provider: "Built-in",
    external_id: "local:cj-foods-microwavable-white-rice",
    name: "CJ Foods Microwavable White Rice",
    serving_size: "1 bowl (210 g)",
    calories: 310,
    protein: 6,
    carbs: 68,
    fiber: 1,
    sugar: 0,
    fats: 0.7,
  },
  {
    provider: "Built-in",
    external_id: "local:zucchini-raw-cup",
    name: "Zucchini",
    serving_size: "1 cup sliced (113 g)",
    calories: 20,
    protein: 1.5,
    carbs: 3.6,
    fiber: 1.2,
    sugar: 2.5,
    fats: 0.4,
  },
  {
    provider: "Built-in",
    external_id: "local:carrot-medium",
    name: "Carrot",
    serving_size: "1 medium carrot (61 g)",
    calories: 25,
    protein: 0.6,
    carbs: 6,
    fiber: 1.7,
    sugar: 2.9,
    fats: 0.1,
  },
  {
    provider: "Built-in",
    external_id: "local:nutella",
    name: "Nutella",
    serving_size: "2 tbsp (37 g)",
    calories: 200,
    protein: 2,
    carbs: 22,
    fiber: 1,
    sugar: 21,
    fats: 11,
  },
  {
    provider: "Built-in",
    external_id: "local:butter",
    name: "Butter",
    serving_size: "1 tbsp (14 g)",
    calories: 102,
    protein: 0.1,
    carbs: 0,
    fiber: 0,
    sugar: 0,
    fats: 11.5,
  },
  {
    provider: "Built-in",
    external_id: "local:chicken-sausage-38g",
    name: "Chicken Sausage",
    serving_size: "1 sausage (38 g)",
    calories: 80,
    protein: 5,
    carbs: 2,
    fiber: 0,
    sugar: 2,
    fats: 6,
    micronutrients: {
      cholesterol: 35,
      potassium: 0,
      sodium: 300,
      calcium: 52,
      iron: 0.7,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:sesame-oil-1tsp",
    name: "Sesame Oil",
    serving_size: "1 tsp (4.5 g)",
    calories: 40,
    protein: 0,
    carbs: 0,
    fiber: 0,
    sugar: 0,
    fats: 4.5,
  },
  {
    provider: "Built-in",
    external_id: "local:soy-sauce-1tbsp",
    name: "Soy Sauce",
    serving_size: "1 tbsp (15 ml)",
    calories: 10,
    protein: 1,
    carbs: 1,
    fiber: 0,
    sugar: 0.1,
    fats: 0,
    micronutrients: {
      cholesterol: 0,
      potassium: 50,
      sodium: 900,
      calcium: 5,
      iron: 0.5,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:avocado-half-medium",
    name: "Avocado",
    serving_size: "1/2 medium (75 g)",
    calories: 120,
    protein: 1.5,
    carbs: 6,
    fiber: 5,
    sugar: 0.2,
    fats: 11,
  },
  {
    provider: "Built-in",
    external_id: "local:cinnamon-roll-large",
    name: "Cinnamon Roll (Large)",
    serving_size: "1 large roll",
    calories: 550,
    protein: 8,
    carbs: 74,
    fiber: 2,
    sugar: 36,
    fats: 25,
  },
  {
    provider: "Built-in",
    external_id: "local:taro-cookie",
    name: "Taro Cookie",
    serving_size: "1 cookie (30 g)",
    calories: 150,
    protein: 2,
    carbs: 20,
    fiber: 1,
    sugar: 9,
    fats: 7,
  },
  {
    provider: "Built-in",
    external_id: "local:cookie",
    name: "Cookie",
    serving_size: "1 cookie (33 g)",
    calories: 160,
    protein: 2,
    carbs: 22,
    fiber: 1,
    sugar: 12,
    fats: 7,
  },
  {
    provider: "Built-in",
    external_id: "local:large-glazed-donut",
    name: "Large Glazed Donut",
    serving_size: "1 large donut",
    calories: 350,
    protein: 5,
    carbs: 47,
    fiber: 1,
    sugar: 18,
    fats: 16,
    micronutrients: {
      cholesterol: 0,
      potassium: 75,
      sodium: 250,
      calcium: 20,
      iron: 1.4,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:starbucks-coffee-cake",
    name: "Coffee Cake Starbucks",
    serving_size: "1 slice",
    calories: 330,
    protein: 6,
    carbs: 53,
    fiber: 1,
    sugar: 29,
    fats: 12,
  },
  {
    provider: "Built-in",
    external_id: "local:starbucks-venti-pumpkin-spice-latte",
    name: "Starbucks Venti Pumpkin Spice Latte",
    serving_size: "1 venti (20 fl oz)",
    calories: 470,
    protein: 18,
    carbs: 63,
    fiber: 0,
    sugar: 61,
    fats: 16,
  },
  {
    provider: "Built-in",
    external_id: "local:large-latte-whole-milk",
    name: "Large Latte",
    serving_size: "1 large (16 fl oz)",
    calories: 180,
    protein: 14,
    carbs: 16,
    fiber: 0,
    sugar: 14,
    fats: 7,
    micronutrients: {
      cholesterol: 25,
      potassium: 550,
      sodium: 170,
      calcium: 380,
      iron: 0.1,
    },
  },
  {
    provider: "Built-in",
    external_id: "local:vitamin-c-tablet-1000mg",
    name: "Vitamin C Tablet",
    serving_size: "1 tablet",
    calories: 0,
    protein: 0,
    carbs: 0,
    fiber: 0,
    sugar: 0,
    fats: 0,
    micronutrients: {
      vitamin_c: 1000,
    },
  },
];

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

function numberOrZero(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function emptyMicronutrients(keys = trackedMicronutrientFields) {
  const base = {};
  for (const key of keys) {
    base[key] = 0;
  }
  return base;
}

function getMicronutrientRecommendations(data) {
  return {
    ...defaultMicronutrientRecommendations,
    ...((data && data.settings && data.settings.micronutrientRecommendations) || {}),
  };
}

function getDisplayMicronutrientKeys(data) {
  const keys = data?.settings?.micronutrientDisplayKeys;
  const fallback = ["cholesterol", "potassium", "sodium", "calcium", "iron", "vitamin_c", "fiber"];

  if (!Array.isArray(keys) || !keys.length) {
    return fallback;
  }

  const merged = [...keys];
  if (!merged.includes("vitamin_c")) {
    merged.push("vitamin_c");
  }
  if (!merged.includes("fiber")) {
    merged.push("fiber");
  }
  return merged;
}

function normalizeMicronutrients(input = {}) {
  const source =
    input && typeof input.micronutrients === "object" && input.micronutrients
      ? input.micronutrients
      : input;

  const normalized = {};

  for (const field of trackedMicronutrientFields) {
    normalized[field] = numberOrZero(source[field]);
  }

  if (source && typeof source === "object") {
    for (const [rawKey, rawValue] of Object.entries(source)) {
      if (trackedMicronutrientFields.includes(rawKey)) {
        continue;
      }
      const key = String(rawKey || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");
      if (!key) {
        continue;
      }
      normalized[key] = numberOrZero(rawValue);
    }
  }

  return normalized;
}

function foodMicronutrients(food) {
  if (!food || typeof food !== "object") {
    return emptyMicronutrients();
  }

  return {
    ...emptyMicronutrients(),
    ...normalizeMicronutrients(food.micronutrients || {}),
  };
}

function collectMicronutrientKeys(data) {
  const keys = new Set(Object.keys(getMicronutrientRecommendations(data)));

  for (const food of data.foods || []) {
    for (const key of Object.keys(food?.micronutrients || {})) {
      keys.add(key);
    }
  }

  for (const log of data.foodLogs || []) {
    for (const key of Object.keys(log?.micronutrients || {})) {
      keys.add(key);
    }
  }

  for (const day of data.completedDays || []) {
    for (const key of Object.keys(day?.intakeMicronutrients || {})) {
      keys.add(key);
    }
  }

  return [...keys];
}

function getDateOrToday(raw) {
  return raw ? String(raw).slice(0, 10) : new Date().toISOString().slice(0, 10);
}

function daysInMonth(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const year = date.getFullYear();
  const month = date.getMonth();
  return new Date(year, month + 1, 0).getDate();
}

function addDays(dateString, daysToAdd) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + daysToAdd);
  return date.toISOString().slice(0, 10);
}

function getWeekRange(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const startDate = new Date(date);
  startDate.setDate(date.getDate() + diffToMonday);
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  return {
    start: startDate.toISOString().slice(0, 10),
    end: endDate.toISOString().slice(0, 10),
    days: 7,
  };
}

function getIsoWeekInfo(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);
  const working = new Date(date);
  const day = working.getUTCDay() || 7;
  working.setUTCDate(working.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(working.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((working - yearStart) / 86400000) + 1) / 7);
  return {
    year: working.getUTCFullYear(),
    week: weekNumber,
    label: `Week ${String(weekNumber).padStart(2, "0")} ${working.getUTCFullYear()}`,
  };
}

function getMonthRange(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const year = date.getFullYear();
  const month = date.getMonth();
  const startDate = new Date(year, month, 1);
  const endDate = new Date(year, month + 1, 0);
  return {
    start: startDate.toISOString().slice(0, 10),
    end: endDate.toISOString().slice(0, 10),
    days: endDate.getDate(),
  };
}

function isWithinRange(date, start, end) {
  return date >= start && date <= end;
}

function listDatesInRange(start, end) {
  const dates = [];
  let cursor = start;
  while (cursor <= end) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function calculateDailySnapshot(data, date) {
  const micronutrientKeys = collectMicronutrientKeys(data);
  const intake = emptyNutrients();
  const intakeMicronutrients = emptyMicronutrients(micronutrientKeys);
  for (const log of data.foodLogs) {
    if (log.date !== date) {
      continue;
    }
    for (const field of nutrientFields) {
      intake[field] += numberOrZero(log[field]);
    }

    const logMicronutrients = calculateLogMicronutrients(data, log, micronutrientKeys);
    for (const key of micronutrientKeys) {
      intakeMicronutrients[key] += numberOrZero(logMicronutrients[key]);
    }
  }

  const workoutCalories = data.workouts
    .filter((workout) => workout.date === date)
    .reduce((sum, workout) => sum + numberOrZero(workout.calories_burned), 0);

  const steps = data.steps.find((item) => item.date === date) || {
    step_count: 0,
    calories_burned: 0,
  };

  const goals = data.goals.daily;
  const burned = {
    workouts: workoutCalories,
    steps: numberOrZero(steps.calories_burned),
    total: workoutCalories + numberOrZero(steps.calories_burned),
    stepCount: numberOrZero(steps.step_count),
  };

  return {
    date,
    goals: { ...goals },
    intake,
    intakeMicronutrients,
    burned,
    remaining: {
      calories: numberOrZero(goals.calories) - numberOrZero(intake.calories) + burned.total,
      protein: numberOrZero(goals.protein) - numberOrZero(intake.protein),
      carbs: numberOrZero(goals.carbs) - numberOrZero(intake.carbs),
      fiber: numberOrZero(goals.fiber) - numberOrZero(intake.fiber),
      sugar: numberOrZero(goals.sugar) - numberOrZero(intake.sugar),
      fats: numberOrZero(goals.fats) - numberOrZero(intake.fats),
    },
  };
}

function ensureArchiveFile() {
  const archiveDir = path.dirname(completedDaysArchivePath);
  if (!fs.existsSync(archiveDir)) {
    fs.mkdirSync(archiveDir, { recursive: true });
  }
  if (!fs.existsSync(completedDaysArchivePath)) {
    fs.writeFileSync(completedDaysArchivePath, JSON.stringify([], null, 2), "utf-8");
  }
}

function writeCompletedDayArchive(entry) {
  ensureArchiveFile();
  let archive = [];

  try {
    const text = fs.readFileSync(completedDaysArchivePath, "utf-8");
    archive = Array.isArray(JSON.parse(text || "[]")) ? JSON.parse(text || "[]") : [];
  } catch (_error) {
    archive = [];
  }

  const existingIndex = archive.findIndex((item) => item.date === entry.date);
  if (existingIndex >= 0) {
    archive[existingIndex] = entry;
  } else {
    archive.push(entry);
  }

  archive.sort((a, b) => a.date.localeCompare(b.date));
  fs.writeFileSync(completedDaysArchivePath, JSON.stringify(archive, null, 2), "utf-8");
}

function buildAverageSummary(data, start, end, days, options = {}) {
  const micronutrientKeys = collectMicronutrientKeys(data);
  const useCompletedOnly = Boolean(options.useCompletedOnly);
  const useLoggedDaysOnly = Boolean(options.useLoggedDaysOnly);
  const completedByDate = new Map(
    (Array.isArray(data.completedDays) ? data.completedDays : []).map((entry) => [entry.date, entry])
  );
  const intakeTotals = emptyNutrients();
  const intakeMicronutrientTotals = emptyMicronutrients(micronutrientKeys);
  let contributingDays = 0;

  const burnedTotals = { workouts: 0, steps: 0, total: 0 };

  if (useCompletedOnly) {
    for (const date of listDatesInRange(start, end)) {
      const completed = completedByDate.get(date);
      if (!completed) {
        continue;
      }

      contributingDays += 1;

      for (const field of nutrientFields) {
        intakeTotals[field] += numberOrZero(completed.intake?.[field]);
      }

      for (const key of micronutrientKeys) {
        intakeMicronutrientTotals[key] += numberOrZero(completed.intakeMicronutrients?.[key]);
      }

      burnedTotals.workouts += numberOrZero(completed.burned?.workouts);
      burnedTotals.steps += numberOrZero(completed.burned?.steps);
    }

    burnedTotals.total = burnedTotals.workouts + burnedTotals.steps;
  } else {
    const activeDates = new Set();

    for (const log of data.foodLogs) {
      if (!isWithinRange(log.date, start, end)) {
        continue;
      }
      activeDates.add(log.date);
      for (const field of nutrientFields) {
        intakeTotals[field] += numberOrZero(log[field]);
      }

      const logMicronutrients = calculateLogMicronutrients(data, log, micronutrientKeys);
      for (const key of micronutrientKeys) {
        intakeMicronutrientTotals[key] += numberOrZero(logMicronutrients[key]);
      }
    }

    for (const workout of data.workouts) {
      if (isWithinRange(workout.date, start, end)) {
        activeDates.add(workout.date);
        burnedTotals.workouts += numberOrZero(workout.calories_burned);
      }
    }

    for (const steps of data.steps) {
      if (isWithinRange(steps.date, start, end)) {
        activeDates.add(steps.date);
        burnedTotals.steps += numberOrZero(steps.calories_burned);
      }
    }

    burnedTotals.total = burnedTotals.workouts + burnedTotals.steps;
    contributingDays = useLoggedDaysOnly ? activeDates.size : days;
  }

  const divisor = Math.max(1, numberOrZero(contributingDays));

  const intakeAverage = emptyNutrients();
  const intakeMicronutrientAverage = emptyMicronutrients(micronutrientKeys);
  for (const field of nutrientFields) {
    intakeAverage[field] = intakeTotals[field] / divisor;
  }

  for (const key of micronutrientKeys) {
    intakeMicronutrientAverage[key] = intakeMicronutrientTotals[key] / divisor;
  }

  return {
    intakeAverage,
    intakeMicronutrientAverage,
    daysAveraged: numberOrZero(contributingDays),
    burnedAverage: {
      workouts: burnedTotals.workouts / divisor,
      steps: burnedTotals.steps / divisor,
      total: burnedTotals.total / divisor,
    },
  };
}

async function appendToGoogleSheet(rowData) {
  if (!GOOGLE_SHEETS_ENABLED || !GOOGLE_SHEETS_ID || !GOOGLE_SHEETS_CREDENTIALS) {
    console.log("[Google Sheets] Integration disabled or not configured");
    return;
  }

  try {
    const auth = new GoogleAuth({
      credentials: GOOGLE_SHEETS_CREDENTIALS,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });

    await sheets.spreadsheets.values.append({
      spreadsheetId: GOOGLE_SHEETS_ID,
      range: "Sheet1!A:H",
      valueInputOption: "RAW",
      requestBody: {
        values: [rowData],
      },
    });

    console.log("[Google Sheets] Row appended successfully");
  } catch (error) {
    console.error("[Google Sheets] Error appending row:", error.message);
  }
}

function now() {
  return new Date().toISOString();
}

function weightState(data) {
  const source = data && typeof data.weight === "object" && data.weight ? data.weight : {};
  const goalKg = numberOrZero(source.goalKg) || 52;
  const logs = Array.isArray(source.logs)
    ? [...source.logs].sort((a, b) => {
        const dateCmp = String(a.date || "").localeCompare(String(b.date || ""));
        if (dateCmp !== 0) {
          return dateCmp;
        }
        return String(a.created_at || "").localeCompare(String(b.created_at || ""));
      })
    : [];
  const latest = logs.length ? logs[logs.length - 1] : null;
  const currentFromSource = source.currentKg;
  const currentKg =
    currentFromSource === null || currentFromSource === undefined
      ? latest
        ? numberOrZero(latest.weight_kg)
        : null
      : numberOrZero(currentFromSource);

  return {
    goalKg,
    currentKg,
    logs,
  };
}

function dailyPercent(actual, target) {
  const safeTarget = numberOrZero(target);
  if (safeTarget <= 0) {
    return 0;
  }
  return numberOrZero(actual) / safeTarget;
}

function normalizeNutrients(input = {}) {
  const normalized = {};
  for (const field of nutrientFields) {
    normalized[field] = numberOrZero(input[field]);
  }
  return normalized;
}

function emptyNutrients() {
  return { calories: 0, protein: 0, carbs: 0, fiber: 0, sugar: 0, fats: 0 };
}

function calculatePresetTotals(data, presetId) {
  const preset = data.presets.find((p) => p.id === presetId);
  if (!preset) {
    return emptyNutrients();
  }

  const totals = emptyNutrients();
  for (const item of preset.items) {
    const food = data.foods.find((f) => f.id === item.foodId);
    if (!food) {
      continue;
    }
    for (const field of nutrientFields) {
      totals[field] += numberOrZero(food[field]) * numberOrZero(item.quantity || 1);
    }
  }

  return totals;
}

function completedDayExportRow(day) {
  return {
    day: day.date,
    calories: numberOrZero(day.intake?.calories),
    caloriePct: dailyPercent(day.intake?.calories, day.goals?.calories),
    carbs: numberOrZero(day.intake?.carbs),
    carbsPct: dailyPercent(day.intake?.carbs, day.goals?.carbs),
    protein: numberOrZero(day.intake?.protein),
    proteinPct: dailyPercent(day.intake?.protein, day.goals?.protein),
    fats: numberOrZero(day.intake?.fats),
    fatsPct: dailyPercent(day.intake?.fats, day.goals?.fats),
    sugar: numberOrZero(day.intake?.sugar),
    sugarPct: dailyPercent(day.intake?.sugar, day.goals?.sugar),
    workout: numberOrZero(day.burned?.workouts),
    steps: numberOrZero(day.burned?.steps),
    totalBurn: numberOrZero(day.burned?.total),
  };
}

function formatSheetColumns(sheet) {
  sheet.columns = [
    { header: "Day", key: "day", width: 14 },
    { header: "Calories", key: "calories", width: 12 },
    { header: "Tar", key: "caloriePct", width: 8 },
    { header: "Carbs", key: "carbs", width: 12 },
    { header: "Tar", key: "carbsPct", width: 8 },
    { header: "Protein", key: "protein", width: 12 },
    { header: "Tar", key: "proteinPct", width: 8 },
    { header: "Fats", key: "fats", width: 12 },
    { header: "Tar", key: "fatsPct", width: 8 },
    { header: "Sugar", key: "sugar", width: 12 },
    { header: "Tar", key: "sugarPct", width: 8 },
    { header: "Workout", key: "workout", width: 12 },
    { header: "Steps", key: "steps", width: 10 },
    { header: "Total Burn", key: "totalBurn", width: 12 },
  ];

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F5B4F" } };
  header.alignment = { vertical: "middle", horizontal: "center" };
  header.height = 22;
}

function stylePercentCell(cell, fraction) {
  cell.numFmt = "0%";
  const value = numberOrZero(fraction);
  let fill = "FFF4CCCC";
  if (value >= 1) {
    fill = "FF76C893";
  } else if (value >= 0.85) {
    fill = "FFCDECCF";
  } else if (value >= 0.65) {
    fill = "FFE5F4C7";
  } else {
    fill = "FFF8E7A1";
  }
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
  cell.font = { bold: true };
  cell.alignment = { horizontal: "center" };
}

function styleDataRow(row) {
  row.eachCell((cell, colNumber) => {
    cell.border = {
      top: { style: "thin", color: { argb: "FFD0D7DE" } },
      bottom: { style: "thin", color: { argb: "FFD0D7DE" } },
    };
    if ([3, 5, 7, 9, 11].includes(colNumber)) {
      stylePercentCell(cell, cell.value);
    }
  });
}

function addTotalsRow(sheet, rows) {
  if (!rows.length) {
    return;
  }

  const average = (key) => rows.reduce((sum, row) => sum + numberOrZero(row[key]), 0) / rows.length;
  const total = (key) => rows.reduce((sum, row) => sum + numberOrZero(row[key]), 0);
  const totalRow = sheet.addRow({
    day: "Average",
    calories: average("calories"),
    caloriePct: average("caloriePct"),
    carbs: average("carbs"),
    carbsPct: average("carbsPct"),
    protein: average("protein"),
    proteinPct: average("proteinPct"),
    fats: average("fats"),
    fatsPct: average("fatsPct"),
    sugar: average("sugar"),
    sugarPct: average("sugarPct"),
    workout: total("workout"),
    steps: total("steps"),
    totalBurn: total("totalBurn"),
  });

  totalRow.font = { bold: true };
  totalRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2F0D9" } };
  totalRow.border = {
    top: { style: "medium", color: { argb: "FF70AD47" } },
    bottom: { style: "medium", color: { argb: "FF70AD47" } },
  };
  totalRow.getCell(1).alignment = { horizontal: "right" };

  [3, 5, 7, 9, 11].forEach((col) => stylePercentCell(totalRow.getCell(col), totalRow.getCell(col).value));
}

async function exportCompletedDaysWorkbook(data) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GitHub Copilot";
  workbook.created = new Date();

  const grouped = new Map();
  const sortedDays = [...(data.completedDays || [])].sort((a, b) => a.date.localeCompare(b.date));

  for (const day of sortedDays) {
    const weekInfo = getIsoWeekInfo(day.date);
    const key = `${weekInfo.year}-W${String(weekInfo.week).padStart(2, "0")}`;
    if (!grouped.has(key)) {
      grouped.set(key, { label: weekInfo.label, rows: [] });
    }
    grouped.get(key).rows.push(completedDayExportRow(day));
  }

  for (const [sheetKey, group] of grouped.entries()) {
    const sheet = workbook.addWorksheet(group.label.slice(0, 31));
    formatSheetColumns(sheet);
    for (const rowData of group.rows) {
      const row = sheet.addRow(rowData);
      styleDataRow(row);
    }
    addTotalsRow(sheet, group.rows);
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  }

  if (!workbook.worksheets.length) {
    const sheet = workbook.addWorksheet("Week 00");
    formatSheetColumns(sheet);
  }

  await workbook.xlsx.writeFile(completedDaysWorkbookPath);
}

function calculatePresetMicronutrients(data, presetId, keys = collectMicronutrientKeys(data)) {
  const preset = data.presets.find((p) => p.id === presetId);
  if (!preset) {
    return emptyMicronutrients(keys);
  }

  const totals = emptyMicronutrients(keys);
  for (const item of preset.items) {
    const food = data.foods.find((f) => f.id === item.foodId);
    if (!food) {
      continue;
    }

    const micros = foodMicronutrients(food);
    for (const key of keys) {
      totals[key] += numberOrZero(micros[key]) * numberOrZero(item.quantity || 1);
    }
  }

  return totals;
}

function calculateLogMicronutrients(data, log, keys = collectMicronutrientKeys(data)) {
  const existing = normalizeMicronutrients(log?.micronutrients || {});
  const hasExistingValues = Object.values(existing).some((value) => Number(value) !== 0);
  if (hasExistingValues) {
    return {
      ...emptyMicronutrients(keys),
      ...existing,
    };
  }

  const quantity = numberOrZero(log?.quantity) || 1;

  if (log?.source_type === "food") {
    const food = data.foods.find((item) => item.id === numberOrZero(log.source_id));
    const micros = foodMicronutrients(food);
    const totals = emptyMicronutrients(keys);
    for (const key of keys) {
      totals[key] = numberOrZero(micros[key]) * quantity;
    }
    return totals;
  }

  if (log?.source_type === "preset") {
    const presetMicros = calculatePresetMicronutrients(data, numberOrZero(log.source_id), keys);
    const totals = emptyMicronutrients(keys);
    for (const key of keys) {
      totals[key] = numberOrZero(presetMicros[key]) * quantity;
    }
    return totals;
  }

  return emptyMicronutrients(keys);
}

function nutrientValue(source, keys) {
  for (const key of keys) {
    const value = numberOrZero(source[key]);
    if (value > 0) {
      return value;
    }
  }
  return 0;
}

function nutrientFromUsda(foodNutrients, names) {
  const normalizedNames = names.map((name) => name.toLowerCase());
  const found = (foodNutrients || []).find((item) => {
    const nutrientName = String(item.nutrientName || "").toLowerCase();
    return normalizedNames.some((name) => nutrientName.includes(name));
  });
  return numberOrZero(found ? found.value : 0);
}

function searchBuiltInFoods(query) {
  const tokens = String(query || "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!tokens.length) {
    return [];
  }

  return COMMON_FOODS.filter((food) => {
    const haystack = `${food.name} ${food.serving_size}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  }).slice(0, 8);
}

async function searchUsdaFoods(query) {
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("api_key", USDA_API_KEY);
  url.searchParams.set("query", query);
  url.searchParams.set("pageSize", "8");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("USDA lookup failed.");
  }

  const payload = await response.json();
  const foods = Array.isArray(payload.foods) ? payload.foods : [];

  return foods.map((food) => ({
    provider: "USDA",
    external_id: `usda:${food.fdcId}`,
    name: String(food.description || "Unknown food"),
    serving_size: String(food.servingSizeUnit || "100 g").toLowerCase().includes("g")
      ? `${numberOrZero(food.servingSize) || 100} g`
      : String(food.householdServingFullText || "100 g"),
    calories: nutrientFromUsda(food.foodNutrients, ["energy"]),
    protein: nutrientFromUsda(food.foodNutrients, ["protein"]),
    carbs: nutrientFromUsda(food.foodNutrients, ["carbohydrate"]),
    fiber: nutrientFromUsda(food.foodNutrients, ["fiber"]),
    sugar: nutrientFromUsda(food.foodNutrients, ["sugar"]),
    fats: nutrientFromUsda(food.foodNutrients, ["fat", "lipid"]),
    micronutrients: {
      cholesterol: nutrientFromUsda(food.foodNutrients, ["cholesterol"]),
      potassium: nutrientFromUsda(food.foodNutrients, ["potassium"]),
      sodium: nutrientFromUsda(food.foodNutrients, ["sodium"]),
      calcium: nutrientFromUsda(food.foodNutrients, ["calcium"]),
      iron: nutrientFromUsda(food.foodNutrients, ["iron"]),
    },
  }));
}

async function searchOpenFoodFacts(query) {
  const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "8");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("OpenFoodFacts lookup failed.");
  }

  const payload = await response.json();
  const products = Array.isArray(payload.products) ? payload.products : [];

  return products
    .filter((product) => product && product.nutriments)
    .map((product) => {
      const nutriments = product.nutriments || {};
      return {
        provider: "OpenFoodFacts",
        external_id: `off:${String(product.code || "")}`,
        name: String(product.product_name || product.generic_name || "Unknown food"),
        serving_size: String(product.serving_size || "100 g"),
        calories: nutrientValue(nutriments, ["energy-kcal_serving", "energy-kcal_100g", "energy-kcal"]),
        protein: nutrientValue(nutriments, ["proteins_serving", "proteins_100g", "proteins"]),
        carbs: nutrientValue(nutriments, ["carbohydrates_serving", "carbohydrates_100g", "carbohydrates"]),
        fiber: nutrientValue(nutriments, ["fiber_serving", "fiber_100g", "fiber"]),
        sugar: nutrientValue(nutriments, ["sugars_serving", "sugars_100g", "sugars"]),
        fats: nutrientValue(nutriments, ["fat_serving", "fat_100g", "fat"]),
        micronutrients: {
          cholesterol: nutrientValue(nutriments, ["cholesterol_serving", "cholesterol_100g", "cholesterol"]),
          potassium: nutrientValue(nutriments, ["potassium_serving", "potassium_100g", "potassium"]),
          sodium: nutrientValue(nutriments, ["sodium_serving", "sodium_100g", "sodium"]),
          calcium: nutrientValue(nutriments, ["calcium_serving", "calcium_100g", "calcium"]),
          iron: nutrientValue(nutriments, ["iron_serving", "iron_100g", "iron"]),
        },
      };
    })
    .filter((item) => item.name && (item.calories > 0 || item.protein > 0 || item.carbs > 0 || item.fats > 0));
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/goals", (_req, res) => {
  const data = readData();
  res.json(data.goals);
});

app.get("/api/weight", (_req, res) => {
  const data = readData();
  res.json(weightState(data));
});

app.post("/api/weight", (req, res) => {
  const weightKg = numberOrZero(req.body.weightKg);
  const goalKgRaw = req.body.goalKg;
  const goalKg = goalKgRaw === undefined || goalKgRaw === null ? null : numberOrZero(goalKgRaw);
  const date = getDateOrToday(req.body.date);

  if (weightKg <= 0) {
    return res.status(400).json({ error: "Weight must be greater than 0." });
  }

  updateData((data) => {
    if (!data.weight || typeof data.weight !== "object") {
      data.weight = { goalKg: 52, currentKg: null, logs: [] };
    }
    if (!Array.isArray(data.weight.logs)) {
      data.weight.logs = [];
    }

    if (goalKg !== null && goalKg > 0) {
      data.weight.goalKg = goalKg;
    }

    const entry = {
      id: nextId(data, "weightLog"),
      date,
      weight_kg: weightKg,
      created_at: now(),
    };

    data.weight.currentKg = weightKg;
    data.weight.logs.push(entry);

    return entry;
  });

  const latestData = readData();
  return res.status(201).json(weightState(latestData));
});

app.put("/api/goals", (req, res) => {
  const requestedScope = String(req.body.scope || "daily").toLowerCase();
  const validScopes = ["daily", "weekly", "monthly"];
  const scope = validScopes.includes(requestedScope) ? requestedScope : "daily";
  const incoming = normalizeNutrients(req.body.values || req.body);

  const goals = updateData((data) => {
    data.goals = {
      ...data.goals,
      [scope]: {
        ...data.goals[scope],
        ...incoming,
      },
      updatedAt: now(),
    };
    return data.goals;
  });
  res.json(goals);
});

app.get("/api/goals/averages", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const days = daysInMonth(date);
  const data = readData();

  const averages = {
    daily: { ...data.goals.daily },
    weekly: {},
    monthly: {},
  };

  for (const field of nutrientFields) {
    averages.weekly[field] = numberOrZero(data.goals.weekly[field]) / 7;
    averages.monthly[field] = numberOrZero(data.goals.monthly[field]) / days;
  }

  res.json({
    date,
    daysInMonth: days,
    averages,
  });
});

app.get("/api/foods", (_req, res) => {
  const data = readData();
  const foods = [...data.foods].sort((a, b) => a.name.localeCompare(b.name));
  res.json(foods);
});

app.post("/api/foods", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) {
    return res.status(400).json({ error: "Food name is required." });
  }

  const nutrients = normalizeNutrients(req.body);
  const micronutrients = normalizeMicronutrients(req.body);
  const servingSize = String(req.body.servingSize || "").trim();

  const result = updateData((data) => {
    const duplicate = data.foods.some((f) => f.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      throw new Error("Food already exists.");
    }

    const food = {
      id: nextId(data, "food"),
      name,
      serving_size: servingSize,
      ...nutrients,
      micronutrients,
      created_at: now(),
    };
    data.foods.push(food);
    return food;
  });

  return res.status(201).json(result);
});

app.get("/api/foods/search", async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (query.length < 2) {
    return res.json({ results: [] });
  }

  let usdaResults = [];
  let offResults = [];

  try {
    usdaResults = await searchUsdaFoods(query);
  } catch (_error) {
    usdaResults = [];
  }

  try {
    offResults = await searchOpenFoodFacts(query);
  } catch (_error) {
    offResults = [];
  }

  const builtInResults = searchBuiltInFoods(query);
  const merged = [...builtInResults, ...usdaResults, ...offResults];
  const seen = new Set();
  const unique = [];

  for (const item of merged) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(item);
  }

  return res.json({
    results: unique.slice(0, 12),
    providers: {
      builtIn: true,
      usda: true,
      usdaMode: USDA_USING_DEMO ? "demo" : "api-key",
      openFoodFacts: true,
    },
  });
});

app.post("/api/foods/import", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) {
    return res.status(400).json({ error: "Food name is required." });
  }

  const nutrients = normalizeNutrients(req.body);
  const micronutrients = normalizeMicronutrients(req.body);
  const servingSize = String(req.body.servingSize || req.body.serving_size || "").trim();

  const result = updateData((data) => {
    const duplicate = data.foods.some((f) => f.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      throw new Error("Food already exists.");
    }

    const food = {
      id: nextId(data, "food"),
      name,
      serving_size: servingSize,
      ...nutrients,
      micronutrients,
      created_at: now(),
    };
    data.foods.push(food);
    return food;
  });

  return res.status(201).json(result);
});

app.post("/api/foods/seed-common", (_req, res) => {
  const seeded = updateData((data) => {
    let added = 0;
    let updated = 0;

    for (const item of COMMON_FOODS) {
      const name = String(item.name || "").trim();
      if (!name) {
        continue;
      }

      const normalizedMicronutrients = normalizeMicronutrients(item.micronutrients || {});
      const existingIndex = data.foods.findIndex((food) => food.name.toLowerCase() === name.toLowerCase());

      if (existingIndex >= 0) {
        const existing = data.foods[existingIndex];
        const nextSnapshot = {
          serving_size: String(item.serving_size || ""),
          calories: numberOrZero(item.calories),
          protein: numberOrZero(item.protein),
          carbs: numberOrZero(item.carbs),
          fiber: numberOrZero(item.fiber),
          sugar: numberOrZero(item.sugar),
          fats: numberOrZero(item.fats),
          micronutrients: normalizedMicronutrients,
        };

        const currentSnapshot = {
          serving_size: String(existing.serving_size || ""),
          calories: numberOrZero(existing.calories),
          protein: numberOrZero(existing.protein),
          carbs: numberOrZero(existing.carbs),
          fiber: numberOrZero(existing.fiber),
          sugar: numberOrZero(existing.sugar),
          fats: numberOrZero(existing.fats),
          micronutrients: normalizeMicronutrients(existing.micronutrients || {}),
        };

        if (JSON.stringify(currentSnapshot) !== JSON.stringify(nextSnapshot)) {
          data.foods[existingIndex] = {
            ...existing,
            ...nextSnapshot,
            updated_at: now(),
          };
          updated += 1;
        }
        continue;
      }

      data.foods.push({
        id: nextId(data, "food"),
        name,
        serving_size: String(item.serving_size || ""),
        calories: numberOrZero(item.calories),
        protein: numberOrZero(item.protein),
        carbs: numberOrZero(item.carbs),
        fiber: numberOrZero(item.fiber),
        sugar: numberOrZero(item.sugar),
        fats: numberOrZero(item.fats),
        micronutrients: normalizedMicronutrients,
        created_at: now(),
      });
      added += 1;
    }

    return { added, updated, totalFoods: data.foods.length };
  });

  res.json(seeded);
});

app.get("/api/presets", (_req, res) => {
  const data = readData();
  const presets = [...data.presets]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((preset) => ({
      ...preset,
      totals: calculatePresetTotals(data, preset.id),
    }));
  res.json(presets);
});

app.get("/api/presets/:id", (req, res) => {
  const id = numberOrZero(req.params.id);
  const data = readData();
  const preset = data.presets.find((p) => p.id === id);
  if (!preset) {
    return res.status(404).json({ error: "Preset not found." });
  }

  const items = preset.items
    .map((item) => {
      const food = data.foods.find((f) => f.id === item.foodId);
      if (!food) {
        return null;
      }
      return {
        id: item.id,
        quantity: item.quantity,
        food_id: food.id,
        name: food.name,
        serving_size: food.serving_size,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fiber: food.fiber,
        sugar: food.sugar,
        fats: food.fats,
        micronutrients: foodMicronutrients(food),
      };
    })
    .filter(Boolean);

  return res.json({
    ...preset,
    items,
    totals: calculatePresetTotals(data, id),
  });
});

app.post("/api/presets", (req, res) => {
  const name = String(req.body.name || "").trim();
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (!name) {
    return res.status(400).json({ error: "Preset name is required." });
  }
  if (!items.length) {
    return res.status(400).json({ error: "Preset must include at least one food item." });
  }

  const preset = updateData((data) => {
    const duplicate = data.presets.some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      throw new Error("Preset already exists.");
    }

    const normalizedItems = items.map((item) => {
      const foodId = numberOrZero(item.foodId);
      const quantity = numberOrZero(item.quantity) || 1;
      const food = data.foods.find((f) => f.id === foodId);
      if (!food) {
        throw new Error("Food in preset does not exist.");
      }
      return {
        id: `${foodId}-${Math.random().toString(16).slice(2, 7)}`,
        foodId,
        quantity,
      };
    });

    const created = {
      id: nextId(data, "preset"),
      name,
      items: normalizedItems,
      created_at: now(),
    };
    data.presets.push(created);
    return created;
  });

  const latestData = readData();
  return res.status(201).json({
    ...preset,
    totals: calculatePresetTotals(latestData, preset.id),
  });
});

app.put("/api/presets/:id", (req, res) => {
  const presetId = numberOrZero(req.params.id);
  const nextName = String(req.body.name || "").trim();
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (!nextName) {
    return res.status(400).json({ error: "Preset name is required." });
  }

  if (!items.length) {
    return res.status(400).json({ error: "Preset must include at least one food item." });
  }

  const updated = updateData((data) => {
    const preset = data.presets.find((p) => p.id === presetId);
    if (!preset) {
      throw new Error("Preset not found.");
    }

    const duplicate = data.presets.some(
      (p) => p.id !== presetId && p.name.toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      throw new Error("Preset already exists.");
    }

    const normalizedItems = items.map((item) => {
      const foodId = numberOrZero(item.foodId);
      const quantity = numberOrZero(item.quantity);
      if (quantity <= 0) {
        throw new Error("Quantity must be greater than zero.");
      }

      const food = data.foods.find((f) => f.id === foodId);
      if (!food) {
        throw new Error("Food in preset does not exist.");
      }

      return {
        id: item.id || `${foodId}-${Math.random().toString(16).slice(2, 7)}`,
        foodId,
        quantity,
      };
    });

    preset.name = nextName;
    preset.items = normalizedItems;
    preset.updated_at = now();

    return { ...preset };
  });

  const latestData = readData();
  return res.json({
    ...updated,
    totals: calculatePresetTotals(latestData, presetId),
  });
});

app.delete("/api/presets/:id", (req, res) => {
  const presetId = numberOrZero(req.params.id);

  const removed = updateData((data) => {
    const existingIndex = data.presets.findIndex((preset) => preset.id === presetId);
    if (existingIndex < 0) {
      throw new Error("Preset not found.");
    }

    const [deleted] = data.presets.splice(existingIndex, 1);
    return deleted;
  });

  res.json({ ok: true, deletedId: removed.id, deletedName: removed.name });
});

app.post("/api/logs/food", (req, res) => {
  const date = getDateOrToday(req.body.date);
  const mealType = String(req.body.mealType || "Meal").trim() || "Meal";
  const foodId = numberOrZero(req.body.foodId);
  const quantity = numberOrZero(req.body.quantity) || 1;

  const created = updateData((data) => {
    const food = data.foods.find((f) => f.id === foodId);
    if (!food) {
      throw new Error("Food not found.");
    }

    const totals = emptyNutrients();
    const micronutrientTotals = emptyMicronutrients(collectMicronutrientKeys(data));
    for (const field of nutrientFields) {
      totals[field] = numberOrZero(food[field]) * quantity;
    }

    const foodMicros = foodMicronutrients(food);
    for (const key of Object.keys(micronutrientTotals)) {
      micronutrientTotals[key] = numberOrZero(foodMicros[key]) * quantity;
    }

    const log = {
      id: nextId(data, "foodLog"),
      date,
      meal_type: mealType,
      source_type: "food",
      source_id: foodId,
      source_name: food.name,
      quantity,
      ...totals,
      micronutrients: micronutrientTotals,
      created_at: now(),
    };
    data.foodLogs.push(log);
    return log;
  });

  res.status(201).json(created);
});

app.post("/api/logs/preset", (req, res) => {
  const date = getDateOrToday(req.body.date);
  const mealType = String(req.body.mealType || "Meal").trim() || "Meal";
  const presetId = numberOrZero(req.body.presetId);
  const quantity = numberOrZero(req.body.quantity) || 1;

  const created = updateData((data) => {
    const preset = data.presets.find((p) => p.id === presetId);
    if (!preset) {
      throw new Error("Preset not found.");
    }

    const baseTotals = calculatePresetTotals(data, presetId);
    const baseMicronutrients = calculatePresetMicronutrients(data, presetId, collectMicronutrientKeys(data));
    const totals = emptyNutrients();
    const micronutrientTotals = emptyMicronutrients(Object.keys(baseMicronutrients));
    for (const field of nutrientFields) {
      totals[field] = numberOrZero(baseTotals[field]) * quantity;
    }

    for (const key of Object.keys(micronutrientTotals)) {
      micronutrientTotals[key] = numberOrZero(baseMicronutrients[key]) * quantity;
    }

    const log = {
      id: nextId(data, "foodLog"),
      date,
      meal_type: mealType,
      source_type: "preset",
      source_id: presetId,
      source_name: preset.name,
      quantity,
      ...totals,
      micronutrients: micronutrientTotals,
      created_at: now(),
    };
    data.foodLogs.push(log);
    return log;
  });

  res.status(201).json(created);
});

app.get("/api/logs", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const data = readData();
  const logs = data.foodLogs
    .filter((log) => log.date === date)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json(logs);
});

app.put("/api/logs/:id", (req, res) => {
  const id = numberOrZero(req.params.id);

  const updated = updateData((data) => {
    const log = data.foodLogs.find((item) => item.id === id);
    if (!log) {
      throw new Error("Log not found.");
    }

    const nextMealType = String(req.body.mealType || log.meal_type).trim() || "Meal";
    const parsedQuantity = numberOrZero(req.body.quantity);
    const quantity = parsedQuantity > 0 ? parsedQuantity : numberOrZero(log.quantity) || 1;
    const micronutrientKeys = collectMicronutrientKeys(data);

    let sourceTotals = emptyNutrients();
    let sourceMicronutrients = emptyMicronutrients(micronutrientKeys);
    if (log.source_type === "food") {
      const food = data.foods.find((item) => item.id === numberOrZero(log.source_id));
      if (!food) {
        throw new Error("Food not found.");
      }
      for (const field of nutrientFields) {
        sourceTotals[field] = numberOrZero(food[field]);
      }
      sourceMicronutrients = foodMicronutrients(food);
    } else {
      sourceTotals = calculatePresetTotals(data, numberOrZero(log.source_id));
      sourceMicronutrients = calculatePresetMicronutrients(data, numberOrZero(log.source_id), micronutrientKeys);
    }

    for (const field of nutrientFields) {
      log[field] = numberOrZero(sourceTotals[field]) * quantity;
    }

    log.micronutrients = emptyMicronutrients(micronutrientKeys);
    for (const key of micronutrientKeys) {
      log.micronutrients[key] = numberOrZero(sourceMicronutrients[key]) * quantity;
    }

    log.meal_type = nextMealType;
    log.quantity = quantity;
    log.updated_at = now();
    return log;
  });

  res.json(updated);
});

app.delete("/api/logs/:id", (req, res) => {
  const id = numberOrZero(req.params.id);

  const removed = updateData((data) => {
    const index = data.foodLogs.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new Error("Log not found.");
    }

    const [deleted] = data.foodLogs.splice(index, 1);
    return deleted;
  });

  res.json({ ok: true, deletedId: removed.id });
});

app.get("/api/workouts", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const data = readData();
  const workouts = data.workouts
    .filter((workout) => workout.date === date)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json(workouts);
});

app.post("/api/workouts", (req, res) => {
  const date = getDateOrToday(req.body.date);
  const workoutType = String(req.body.workoutType || "").trim();
  if (!workoutType) {
    return res.status(400).json({ error: "Workout type is required." });
  }

  const created = updateData((data) => {
    const workout = {
      id: nextId(data, "workout"),
      date,
      workout_type: workoutType,
      duration_minutes: numberOrZero(req.body.durationMinutes),
      calories_burned: numberOrZero(req.body.caloriesBurned),
      notes: String(req.body.notes || "").trim(),
      created_at: now(),
    };
    data.workouts.push(workout);
    return workout;
  });

  res.status(201).json(created);
});

app.put("/api/workouts/:id", (req, res) => {
  const id = numberOrZero(req.params.id);

  const updated = updateData((data) => {
    const workout = data.workouts.find((item) => item.id === id);
    if (!workout) {
      throw new Error("Workout not found.");
    }

    const nextType = String(req.body.workoutType || workout.workout_type).trim();
    if (!nextType) {
      throw new Error("Workout type is required.");
    }

    workout.workout_type = nextType;
    workout.duration_minutes = numberOrZero(req.body.durationMinutes ?? workout.duration_minutes);
    workout.calories_burned = numberOrZero(req.body.caloriesBurned ?? workout.calories_burned);
    const nextNotes = req.body.notes ?? workout.notes ?? "";
    workout.notes = String(nextNotes).trim();
    workout.updated_at = now();
    return workout;
  });

  res.json(updated);
});

app.delete("/api/workouts/:id", (req, res) => {
  const id = numberOrZero(req.params.id);

  const removed = updateData((data) => {
    const index = data.workouts.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new Error("Workout not found.");
    }

    const [deleted] = data.workouts.splice(index, 1);
    return deleted;
  });

  res.json({ ok: true, deletedId: removed.id });
});

app.get("/api/steps", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const data = readData();
  const steps = data.steps.find((s) => s.date === date);
  res.json(steps || { date, step_count: 0, calories_burned: 0 });
});

app.post("/api/steps", (req, res) => {
  const date = getDateOrToday(req.body.date);
  const stepCount = Math.max(0, Math.floor(numberOrZero(req.body.stepCount)));
  const manualCalories = numberOrZero(req.body.caloriesBurned);

  const steps = updateData((data) => {
    const caloriesPerStep = numberOrZero(data.settings.caloriesPerStep) || 0.04;
    const caloriesBurned = manualCalories > 0 ? manualCalories : stepCount * caloriesPerStep;
    const normalizedCalories = Number(caloriesBurned.toFixed(2));
    const existing = data.steps.find((s) => s.date === date);

    if (existing) {
      existing.step_count = stepCount;
      existing.calories_burned = normalizedCalories;
      existing.updated_at = now();
      return existing;
    }

    const created = {
      id: nextId(data, "step"),
      date,
      step_count: stepCount,
      calories_burned: normalizedCalories,
      created_at: now(),
      updated_at: now(),
    };
    data.steps.push(created);
    return created;
  });

  res.json(steps);
});

app.delete("/api/steps", (req, res) => {
  const date = getDateOrToday(req.query.date);

  const removed = updateData((data) => {
    const index = data.steps.findIndex((item) => item.date === date);
    if (index < 0) {
      throw new Error("Steps not found.");
    }

    const [deleted] = data.steps.splice(index, 1);
    return deleted;
  });

  res.json({ ok: true, deletedId: removed.id, date });
});

app.get("/api/summary", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const data = readData();
  const snapshot = calculateDailySnapshot(data, date);
  res.json({
    ...snapshot,
    micronutrientRecommendations: getMicronutrientRecommendations(data),
    micronutrientDisplayKeys: getDisplayMicronutrientKeys(data),
  });
});

app.post("/api/days/complete", (req, res) => {
  const date = getDateOrToday(req.body.date);
  let snapshotForExport = null;
  const completed = updateData((data) => {
    const snapshot = calculateDailySnapshot(data, date);

    const entry = {
      id:
        data.completedDays.find((day) => day.date === date)?.id ||
        nextId(data, "completedDay"),
      date,
      goals: snapshot.goals,
      intake: snapshot.intake,
      intakeMicronutrients: snapshot.intakeMicronutrients,
      burned: snapshot.burned,
      remaining: snapshot.remaining,
      completed_at: now(),
      source_counts: {
        logs: data.foodLogs.filter((log) => log.date === date).length,
        workouts: data.workouts.filter((workout) => workout.date === date).length,
        hasSteps: data.steps.some((steps) => steps.date === date),
      },
    };

    const existingIndex = data.completedDays.findIndex((day) => day.date === date);
    if (existingIndex >= 0) {
      data.completedDays[existingIndex] = entry;
    } else {
      data.completedDays.push(entry);
    }

    writeCompletedDayArchive(entry);
    snapshotForExport = JSON.parse(JSON.stringify(data));
    return entry;
  });

  Promise.resolve()
    .then(async () => {
      if (snapshotForExport) {
        await exportCompletedDaysWorkbook(snapshotForExport);
      }
    })
    .then(async () => {
      // Send to Google Sheets if enabled
      if (GOOGLE_SHEETS_ENABLED && completed) {
        const rowData = [
          completed.date,
          completed.intake.calories || 0,
          completed.intake.protein || 0,
          completed.intake.carbs || 0,
          completed.intake.fats || 0,
          completed.burned.total || 0,
          completed.remaining.calories || 0,
          completed.completed_at,
        ];
        await appendToGoogleSheet(rowData);
      }
    })
    .then(() => {
      res.status(201).json({
        ...completed,
        workbookPath: completedDaysWorkbookPath,
      });
    })
    .catch((error) => {
      res.status(500).json({
        error: `Day saved, but workbook export failed: ${error.message}`,
      });
    });
});

app.get("/api/period-summary", (req, res) => {
  const date = getDateOrToday(req.query.date);
  const period = String(req.query.period || "daily").toLowerCase();
  const data = readData();

  let range;
  if (period === "weekly") {
    range = getWeekRange(date);
  } else if (period === "monthly") {
    range = getMonthRange(date);
  } else {
    range = { start: date, end: date, days: 1 };
  }

  const useLoggedDaysOnly = period === "weekly" || period === "monthly";
  const current = buildAverageSummary(data, range.start, range.end, range.days, {
    useLoggedDaysOnly,
  });

  let previousRange;
  if (period === "weekly") {
    previousRange = {
      start: addDays(range.start, -7),
      end: addDays(range.end, -7),
      days: 7,
    };
  } else if (period === "monthly") {
    previousRange = getMonthRange(addDays(range.start, -1));
  } else {
    previousRange = { start: addDays(date, -1), end: addDays(date, -1), days: 1 };
  }

  const previous = buildAverageSummary(
    data,
    previousRange.start,
    previousRange.end,
    previousRange.days,
    { useLoggedDaysOnly }
  );

  const goalDaily = data.goals.daily;
  const remainingAverage = {
    calories:
      numberOrZero(goalDaily.calories) -
      numberOrZero(current.intakeAverage.calories) +
      numberOrZero(current.burnedAverage.total),
    protein: numberOrZero(goalDaily.protein) - numberOrZero(current.intakeAverage.protein),
    carbs: numberOrZero(goalDaily.carbs) - numberOrZero(current.intakeAverage.carbs),
    fiber: numberOrZero(goalDaily.fiber) - numberOrZero(current.intakeAverage.fiber),
    sugar: numberOrZero(goalDaily.sugar) - numberOrZero(current.intakeAverage.sugar),
    fats: numberOrZero(goalDaily.fats) - numberOrZero(current.intakeAverage.fats),
  };

  res.json({
    date,
    period,
    range,
    goalDaily,
    micronutrientRecommendations: getMicronutrientRecommendations(data),
    micronutrientDisplayKeys: getDisplayMicronutrientKeys(data),
    averageDaily: {
      intake: current.intakeAverage,
      intakeMicronutrients: current.intakeMicronutrientAverage,
      burned: current.burnedAverage,
      remaining: remainingAverage,
    },
    previousAverageDaily: {
      intake: previous.intakeAverage,
      intakeMicronutrients: previous.intakeMicronutrientAverage,
      burned: previous.burnedAverage,
    },
  });
});

// Express default error boundary for controlled validation errors.
app.use((error, _req, res, _next) => {
  const message = String(error.message || "Unexpected server error.");
  const known = ["already exists", "not found", "does not exist"];
  const status = known.some((k) => message.toLowerCase().includes(k)) ? 400 : 500;
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`Calorie Counter running on http://localhost:${PORT}`);
});
