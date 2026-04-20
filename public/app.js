const today = new Date().toISOString().slice(0, 10);

const state = {
  foods: [],
  presets: [],
  presetDraft: [],
  currentPeriod: "daily",
  searchResults: [],
  logItemLoadError: "",
  editingPreset: null,
};

const apiBases = (() => {
  const bases = ["http://localhost:4000"];
  if (window.location.protocol.startsWith("http") && window.location.origin !== "http://localhost:4000") {
    bases.push(window.location.origin);
  }
  return [...new Set(bases)];
})();

const nutrientFields = ["calories", "protein", "carbs", "fiber", "sugar", "fats"];
const micronutrientRecommendationDefaults = {
  cholesterol: { label: "Cholesterol", unit: "mg", recommended: 300, color: "#f87171" },
  potassium: { label: "Potassium", unit: "mg", recommended: 4700, color: "#38bdf8" },
  sodium: { label: "Sodium", unit: "mg", recommended: 2300, color: "#f59e0b" },
  calcium: { label: "Calcium", unit: "mg", recommended: 1300, color: "#a78bfa" },
  iron: { label: "Iron", unit: "mg", recommended: 18, color: "#34d399" },
};

const el = {
  summaryDate: document.getElementById("summaryDate"),
  toast: document.getElementById("toast"),
  dailyGoalsForm: document.getElementById("dailyGoalsForm"),
  calorieDonut: document.getElementById("calorieDonut"),
  donutGoalValue: document.getElementById("donutGoalValue"),
  calorieLeftValue: document.getElementById("calorieLeftValue"),
  workoutBurnValue: document.getElementById("workoutBurnValue"),
  stepBurnValue: document.getElementById("stepBurnValue"),
  formulaGoalValue: document.getElementById("formulaGoalValue"),
  formulaWorkoutValue: document.getElementById("formulaWorkoutValue"),
  intakeCaloriesValue: document.getElementById("intakeCaloriesValue"),
  adjustedGoalValue: document.getElementById("adjustedGoalValue"),
  periodCompareText: document.getElementById("periodCompareText"),
  carbsDonut: document.getElementById("carbsDonut"),
  proteinDonut: document.getElementById("proteinDonut"),
  fatsDonut: document.getElementById("fatsDonut"),
  sugarDonut: document.getElementById("sugarDonut"),
  carbsIntakeValue: document.getElementById("carbsIntakeValue"),
  proteinIntakeValue: document.getElementById("proteinIntakeValue"),
  fatsIntakeValue: document.getElementById("fatsIntakeValue"),
  sugarIntakeValue: document.getElementById("sugarIntakeValue"),
  micronutrientGrid: document.getElementById("micronutrientGrid"),
  carbsLeftText: document.getElementById("carbsLeftText"),
  proteinLeftText: document.getElementById("proteinLeftText"),
  fatsLeftText: document.getElementById("fatsLeftText"),
  sugarLeftText: document.getElementById("sugarLeftText"),
  periodTabs: document.querySelectorAll(".period-tab"),
  foodSearchForm: document.getElementById("foodSearchForm"),
  foodSearchInput: document.getElementById("foodSearchInput"),
  foodSearchResults: document.getElementById("foodSearchResults"),
  foodSearchNote: document.getElementById("foodSearchNote"),
  foodForm: document.getElementById("foodForm"),
  foodsTableBody: document.getElementById("foodsTableBody"),
  presetBuilderForm: document.getElementById("presetBuilderForm"),
  presetFoodSearch: document.getElementById("presetFoodSearch"),
  presetFoodResults: document.getElementById("presetFoodResults"),
  presetFoodId: document.getElementById("presetFoodId"),
  presetFoodQty: document.getElementById("presetFoodQty"),
  presetDraftList: document.getElementById("presetDraftList"),
  savePresetBtn: document.getElementById("savePresetBtn"),
  presetsTableBody: document.getElementById("presetsTableBody"),
  presetEditor: document.getElementById("presetEditor"),
  presetEditForm: document.getElementById("presetEditForm"),
  editPresetName: document.getElementById("editPresetName"),
  editPresetFoodSearch: document.getElementById("editPresetFoodSearch"),
  editPresetFoodId: document.getElementById("editPresetFoodId"),
  editPresetFoodResults: document.getElementById("editPresetFoodResults"),
  editPresetFoodQty: document.getElementById("editPresetFoodQty"),
  addFoodToEditPresetBtn: document.getElementById("addFoodToEditPresetBtn"),
  editPresetItems: document.getElementById("editPresetItems"),
  savePresetEditsBtn: document.getElementById("savePresetEditsBtn"),
  cancelPresetEditsBtn: document.getElementById("cancelPresetEditsBtn"),
  logForm: document.getElementById("logForm"),
  logSourceType: document.getElementById("logSourceType"),
  logItemSearch: document.getElementById("logItemSearch"),
  logItemResults: document.getElementById("logItemResults"),
  selectedServingHint: document.getElementById("selectedServingHint"),
  logSourceId: document.getElementById("logSourceId"),
  logsTableBody: document.getElementById("logsTableBody"),
  completeDayBtn: document.getElementById("completeDayBtn"),
  workoutForm: document.getElementById("workoutForm"),
  workoutsTableBody: document.getElementById("workoutsTableBody"),
  stepsForm: document.getElementById("stepsForm"),
  stepsSummary: document.getElementById("stepsSummary"),
  addFoodToPresetBtn: document.getElementById("addFoodToPresetBtn"),
  weightForm: document.getElementById("weightForm"),
  currentWeightValue: document.getElementById("currentWeightValue"),
  goalWeightValue: document.getElementById("goalWeightValue"),
  weightLastUpdated: document.getElementById("weightLastUpdated"),
};

function resolveApiUrl(base, path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  if (base.endsWith("/") && path.startsWith("/")) {
    return `${base}${path.slice(1)}`;
  }
  if (!base.endsWith("/") && !path.startsWith("/")) {
    return `${base}/${path}`;
  }
  return `${base}${path}`;
}

async function api(path, options = {}) {
  let lastError = null;

  for (const base of apiBases) {
    const url = resolveApiUrl(base, path);
    try {
      const response = await fetch(url, {
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
        ...options,
      });

      if (!response.ok) {
        const rawText = await response.text().catch(() => "");
        let body = {};
        try {
          body = rawText ? JSON.parse(rawText) : {};
        } catch (_error) {
          body = {};
        }

        const fallbackText = String(rawText || "").trim();
        const statusPart = `Request failed (${response.status})`;
        const message = body.error || fallbackText || statusPart;
        lastError = new Error(message);
        continue;
      }

      return response.json();
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError && String(lastError.message || "").toLowerCase().includes("network")) {
    throw new Error("Cannot connect to API server. Start backend on http://localhost:4000.");
  }

  throw lastError || new Error("Request failed");
}

function format(num) {
  return Number(num || 0).toFixed(1);
}

function formatCompactInt(num) {
  return String(Math.round(Number(num || 0)));
}

function labelizeKey(key) {
  return String(key || "")
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function notify(message) {
  el.toast.textContent = message;
  el.toast.classList.add("show");
  setTimeout(() => el.toast.classList.remove("show"), 1900);
}

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sourceNameById(type, id) {
  if (type === "food") {
    const found = state.foods.find((f) => String(f.id) === String(id));
    return found ? found.name : "Unknown food";
  }

  const found = state.presets.find((p) => String(p.id) === String(id));
  return found ? found.name : "Unknown preset";
}

function renderFoodTypeahead(inputEl, resultsEl, onSelect) {
  const query = String(inputEl.value || "").trim().toLowerCase();
  if (!query) {
    resultsEl.classList.remove("show");
    resultsEl.innerHTML = "";
    return;
  }

  const matches = state.foods
    .filter((food) => food.name.toLowerCase().includes(query))
    .slice(0, 8);

  if (!matches.length) {
    resultsEl.innerHTML = `<button type="button" class="typeahead-option" disabled>No matches</button>`;
    resultsEl.classList.add("show");
    return;
  }

  resultsEl.innerHTML = matches
    .map(
      (food) =>
        `<button type="button" class="typeahead-option" data-food-id="${food.id}">${escapeHtml(food.name)}</button>`
    )
    .join("");
  resultsEl.classList.add("show");

  resultsEl.querySelectorAll(".typeahead-option[data-food-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const foodId = Number(button.dataset.foodId);
      const chosen = state.foods.find((food) => Number(food.id) === foodId);
      if (chosen) {
        onSelect(chosen);
      }
      resultsEl.classList.remove("show");
      resultsEl.innerHTML = "";
    });
  });
}

function getLogSourceItems() {
  return el.logSourceType.value === "food" ? state.foods : state.presets;
}

function closeLogTypeahead() {
  el.logItemResults.classList.remove("show");
  el.logItemResults.innerHTML = "";
}

async function ensureLogItemsLoadedForActiveSource() {
  if (getLogSourceItems().length) {
    state.logItemLoadError = "";
    return;
  }

  try {
    if (el.logSourceType.value === "food") {
      await loadFoods();
      await ensureSeedFoodsIfEmpty();
    } else {
      await loadPresets();
    }
    state.logItemLoadError = "";
  } catch (_error) {
    state.logItemLoadError = "Could not load items from API. Ensure backend is running on localhost:4000.";
  }
}

function setLogItemSearchState() {
  const isFood = el.logSourceType.value === "food";
  const items = getLogSourceItems();

  if (!items.length) {
    el.logItemSearch.placeholder = isFood
      ? "No foods yet. Add or import first"
      : "No preset meals yet";
    el.logItemSearch.value = "";
    el.logSourceId.value = "";
    closeLogTypeahead();
    return;
  }

  el.logItemSearch.placeholder = "Type to search items";
}

function selectLogItem(item) {
  el.logItemSearch.value = item.name;
  el.logSourceId.value = String(item.id);
  if (el.selectedServingHint) {
    if (el.logSourceType.value === "food") {
      const serving = String(item.serving_size || "1 serving");
      el.selectedServingHint.textContent = `1 qty = ${serving}`;
    } else {
      el.selectedServingHint.textContent = "1 qty = 1 preset serving";
    }
  }
  closeLogTypeahead();
}

function renderLogItemTypeahead(queryText) {
  const items = getLogSourceItems();
  if (!items.length) {
    const sourceLabel = el.logSourceType.value === "food" ? "foods" : "preset meals";
    const message = state.logItemLoadError || `No ${sourceLabel} loaded yet`;
    el.logItemResults.innerHTML = `
      <button type="button" class="typeahead-option" disabled>${escapeHtml(message)}</button>
      <button type="button" class="typeahead-option" data-action="retry">Retry</button>
    `;
    el.logItemResults.classList.add("show");

    el.logItemResults.querySelectorAll(".typeahead-option[data-action='retry']").forEach((button) => {
      button.addEventListener("click", async () => {
        await ensureLogItemsLoadedForActiveSource();
        setLogItemSearchState();
        renderLogItemTypeahead(el.logItemSearch.value);
      });
    });

    return;
  }

  const query = String(queryText || "").trim().toLowerCase();
  if (!query) {
    closeLogTypeahead();
    return;
  }

  const matches = items
    .filter((item) => item.name.toLowerCase().includes(query))
    .slice(0, 8);

  if (!matches.length) {
    el.logItemResults.innerHTML = `<button type="button" class="typeahead-option" disabled>No matches</button>`;
    el.logItemResults.classList.add("show");
    return;
  }

  el.logItemResults.innerHTML = matches
    .map(
      (item) =>
        `<button type="button" class="typeahead-option" data-id="${item.id}">${escapeHtml(item.name)}</button>`
    )
    .join("");
  el.logItemResults.classList.add("show");

  el.logItemResults.querySelectorAll(".typeahead-option[data-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = Number(button.dataset.id);
      const chosen = items.find((item) => Number(item.id) === id);
      if (chosen) {
        selectLogItem(chosen);
      }
    });
  });
}

function ratio(intake, goal) {
  const safeGoal = Number(goal || 0);
  if (safeGoal <= 0) {
    return 0;
  }
  return Math.max(0, Number(intake || 0) / safeGoal);
}

function applyDonutProgress(element, valueRatio, color) {
  const safeRatio = Math.max(0, Number(valueRatio || 0));
  const fillDegrees = Math.min(360, safeRatio * 360);
  const overflowRatio = Math.max(0, safeRatio - 1);
  const overflowDegrees = Math.min(360, overflowRatio * 360);
  const trackColor = "#1a233b";
  const overflowColor = "#ff4f5d";
  const ringColor = color;

  element.style.background = `conic-gradient(${ringColor} 0 ${fillDegrees}deg, ${trackColor} ${fillDegrees}deg 360deg)`;
  element.style.setProperty("--overflow-degrees", `${overflowDegrees}deg`);
  element.style.setProperty("--overflow-color", overflowColor);

  if (overflowDegrees > 0) {
    element.classList.add("over-goal");
  } else {
    element.classList.remove("over-goal");
  }
}

function formatRemaining(goalValue, intakeValue) {
  const delta = Number(goalValue || 0) - Number(intakeValue || 0);
  if (delta >= 0) {
    return `${format(delta)} left`;
  }
  return `${format(Math.abs(delta))} over`;
}

function renderMicronutrientGrid(intakeMicronutrients = {}, recommendations = {}, displayKeys = [], macroContext = {}) {
  if (!el.micronutrientGrid) {
    return;
  }

  const mergedRecommendations = {
    ...micronutrientRecommendationDefaults,
    ...(recommendations || {}),
  };
  const keys = Array.isArray(displayKeys) && displayKeys.length
    ? displayKeys
    : [...new Set([...Object.keys(mergedRecommendations), ...Object.keys(intakeMicronutrients || {})])];

  const rows = [];
  for (const key of keys) {
    if (key === "fiber") {
      const intakeValue = Number(macroContext.fiberIntake || 0);
      const recommendedValue = Number(macroContext.fiberGoal || 0);
      if (recommendedValue <= 0) {
        continue;
      }

      const percent = (intakeValue / recommendedValue) * 100;
      rows.push({
        key,
        label: "Fiber",
        unit: "g",
        recommended: recommendedValue,
        intake: intakeValue,
        percent,
        color: "#177887",
      });
      continue;
    }

    const rec = mergedRecommendations[key] || {
      label: labelizeKey(key),
      unit: "units",
      recommended: 100,
      color: "#7c93c0",
    };
    if (Number(rec.recommended || 0) <= 0) {
      continue;
    }

    const intakeValue = Number(intakeMicronutrients?.[key] || 0);
    const percent = (intakeValue / Number(rec.recommended || 1)) * 100;
    rows.push({
      key,
      label: rec.label || labelizeKey(key),
      unit: rec.unit || "units",
      recommended: Number(rec.recommended || 0),
      intake: intakeValue,
      percent,
      color: rec.color || "#7c93c0",
    });
  }

  if (!rows.length) {
    el.micronutrientGrid.innerHTML = "";
    return;
  }

  el.micronutrientGrid.innerHTML = rows
    .map(
      (row) => `
      <article class="micro-donut-card">
        <p>${escapeHtml(row.label)}</p>
        <div class="donut donut-sm micro-donut" data-micro-key="${escapeHtml(row.key)}">
          <div class="donut-center">
            <p class="donut-value-sm">${escapeHtml(format(row.intake))}</p>
            <p class="donut-unit-sm">${escapeHtml(row.unit)}</p>
          </div>
        </div>
        <p class="mini-left ${row.percent > 100 ? "over" : ""}">${format(row.percent)}% of rec.</p>
      </article>
    `
    )
    .join("");

  rows.forEach((row) => {
    const element = el.micronutrientGrid.querySelector(`[data-micro-key="${row.key}"]`);
    if (element) {
      applyDonutProgress(element, Math.max(0, row.percent / 100), row.color);
    }
  });
}

function fillGoalForm(form, values) {
  for (const field of nutrientFields) {
    form[field].value = Number(values[field] || 0);
  }
}

function valuesFromGoalForm(form) {
  const values = {};
  for (const field of nutrientFields) {
    values[field] = Number(form[field].value || 0);
  }
  return values;
}

function compareText(current, previous) {
  const nowValue = Number(current || 0);
  const prevValue = Number(previous || 0);
  if (prevValue <= 0) {
    return "No previous data yet";
  }

  const delta = ((nowValue - prevValue) / prevValue) * 100;
  const direction = delta >= 0 ? "more" : "less";
  const label = state.currentPeriod === "daily" ? "day" : "period";
  return `${Math.abs(delta).toFixed(0)}% ${direction} than previous ${label}`;
}

function formatWeight(value) {
  return `${format(value)} kg`;
}

function renderWeightPanel(payload) {
  if (!el.currentWeightValue || !el.goalWeightValue) {
    return;
  }

  const currentValue = payload && payload.currentKg;
  const goalValue = payload && payload.goalKg;
  const logs = Array.isArray(payload && payload.logs) ? payload.logs : [];
  const latest = logs.length ? logs[logs.length - 1] : null;

  el.currentWeightValue.textContent =
    currentValue === null || currentValue === undefined ? "-- kg" : formatWeight(currentValue);
  el.goalWeightValue.textContent = formatWeight(goalValue || 52);

  if (el.weightLastUpdated) {
    if (!latest) {
      el.weightLastUpdated.textContent = "No weight logs yet";
    } else {
      el.weightLastUpdated.textContent = `Last log: ${latest.date} (${logs.length} total entries)`;
    }
  }
}

async function loadWeightPanel() {
  const payload = await api("/api/weight");
  renderWeightPanel(payload);
}

function leftValueColor(remainingCalories, adjustedGoalCalories) {
  const remaining = Number(remainingCalories || 0);
  const adjustedGoal = Number(adjustedGoalCalories || 0);

  if (adjustedGoal <= 0) {
    return "hsl(0 84% 64%)";
  }

  const ratio = Math.max(0, Math.min(1, remaining / adjustedGoal));
  const hue = Math.round(ratio * 120);
  return `hsl(${hue} 84% 64%)`;
}

function setDefaultDates() {
  el.summaryDate.value = today;
  el.logForm.date.value = today;
  el.workoutForm.date.value = today;
  el.stepsForm.date.value = today;
}

function renderFoods() {
  if (el.foodsTableBody) {
    el.foodsTableBody.innerHTML = state.foods
      .map(
        (food) => `
        <tr>
          <td>${food.name}</td>
          <td>${food.serving_size || "-"}</td>
          <td>${format(food.calories)}</td>
          <td>${format(food.protein)}</td>
          <td>${format(food.carbs)}</td>
          <td>${format(food.fiber)}</td>
          <td>${format(food.sugar)}</td>
          <td>${format(food.fats)}</td>
        </tr>
      `
      )
      .join("");
  }

  if (!state.foods.length) {
    el.presetFoodSearch.placeholder = "No foods yet";
  } else {
    el.presetFoodSearch.placeholder = "Search foods";
  }

  if (el.logSourceType.value === "food") {
    setLogItemSearchState();
  }
}

function renderSearchResults() {
  if (!state.searchResults.length) {
    el.foodSearchResults.innerHTML = "";
    return;
  }

  el.foodSearchResults.innerHTML = state.searchResults
    .map(
      (item, index) => `
      <article class="search-card">
        <div>
          <p class="search-title">${escapeHtml(item.name)}</p>
          <p class="small-note">${escapeHtml(item.provider)} | ${escapeHtml(item.serving_size || "Serving unknown")}</p>
          <p class="small-note">Cal ${format(item.calories)} | P ${format(item.protein)} | C ${format(item.carbs)} | F ${format(item.fats)}</p>
        </div>
        <button type="button" class="import-food-btn" data-index="${index}">Add</button>
      </article>
    `
    )
    .join("");

  el.foodSearchResults.querySelectorAll(".import-food-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const index = Number(button.dataset.index);
      const item = state.searchResults[index];
      if (!item) {
        return;
      }

      try {
        await api("/api/foods/import", {
          method: "POST",
          body: JSON.stringify({
            name: item.name,
            servingSize: item.serving_size,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fiber: item.fiber,
            sugar: item.sugar,
            fats: item.fats,
            micronutrients: item.micronutrients || {},
          }),
        });
        notify(`Added ${item.name}`);
        await loadFoods();
        switchLogSource();
      } catch (error) {
        notify(error.message);
      }
    });
  });
}

function renderPresets() {
  el.presetsTableBody.innerHTML = state.presets
    .map(
      (preset) => `
      <tr>
        <td>${preset.name}</td>
        <td>${formatCompactInt(preset.totals.calories)}</td>
        <td>${formatCompactInt(preset.totals.protein)}</td>
        <td>${formatCompactInt(preset.totals.carbs)}</td>
        <td>${formatCompactInt(preset.totals.sugar)}</td>
        <td>${formatCompactInt(preset.totals.fats)}</td>
        <td class="preset-actions">
          <button type="button" class="edit-preset-btn" data-preset-id="${preset.id}">Edit</button>
          <button type="button" class="delete-preset-btn" data-preset-id="${preset.id}" title="Delete preset" aria-label="Delete preset">🗑</button>
        </td>
      </tr>
    `
    )
    .join("");

  el.presetsTableBody.querySelectorAll(".edit-preset-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const presetId = Number(button.dataset.presetId);
      await openPresetEditor(presetId);
    });
  });

  el.presetsTableBody.querySelectorAll(".delete-preset-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const presetId = Number(button.dataset.presetId);
      const preset = state.presets.find((item) => Number(item.id) === presetId);
      const label = preset ? preset.name : "this preset";
      const confirmed = window.confirm(`Delete ${label}?`);
      if (!confirmed) {
        return;
      }

      try {
        await api(`/api/presets/${presetId}`, { method: "DELETE" });
        if (state.editingPreset && Number(state.editingPreset.id) === presetId) {
          closePresetEditor();
        }
        notify("Preset deleted");
        await loadPresets();
        switchLogSource();
      } catch (error) {
        notify(error.message);
      }
    });
  });

  if (el.logSourceType.value === "preset") {
    setLogItemSearchState();
  }
}

function renderEditPresetItems() {
  if (!state.editingPreset) {
    el.editPresetItems.innerHTML = "";
    return;
  }

  if (!state.editingPreset.items.length) {
    el.editPresetItems.innerHTML = `<p class="small-note">No ingredients yet.</p>`;
    return;
  }

  el.editPresetItems.innerHTML = state.editingPreset.items
    .map((item, index) => {
      const food = state.foods.find((f) => Number(f.id) === Number(item.foodId));
      return `
      <div class="edit-item-row">
        <p>${escapeHtml(food ? food.name : "Unknown food")}</p>
        <input type="number" min="0.1" step="0.1" value="${item.quantity}" data-edit-index="${index}" class="edit-item-qty" />
        <button type="button" class="remove-edit-item" data-edit-index="${index}">Remove</button>
      </div>
    `;
    })
    .join("");

  el.editPresetItems.querySelectorAll(".edit-item-qty").forEach((input) => {
    input.addEventListener("input", () => {
      const index = Number(input.dataset.editIndex);
      const value = Number(input.value || 0);
      if (state.editingPreset && state.editingPreset.items[index]) {
        state.editingPreset.items[index].quantity = value > 0 ? value : 0;
      }
    });
  });

  el.editPresetItems.querySelectorAll(".remove-edit-item").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.editIndex);
      if (!state.editingPreset) {
        return;
      }
      state.editingPreset.items.splice(index, 1);
      renderEditPresetItems();
    });
  });
}

async function openPresetEditor(presetId) {
  try {
    const preset = await api(`/api/presets/${presetId}`);
    state.editingPreset = {
      id: preset.id,
      name: preset.name,
      items: (preset.items || []).map((item) => ({
        id: item.id,
        foodId: item.food_id,
        quantity: Number(item.quantity || 1),
      })),
    };

    el.editPresetName.value = state.editingPreset.name;
    el.editPresetFoodSearch.value = "";
    el.editPresetFoodId.value = "";
    el.editPresetFoodQty.value = 1;
    renderEditPresetItems();
    el.presetEditor.classList.remove("hidden");
  } catch (error) {
    notify(error.message);
  }
}

function closePresetEditor() {
  state.editingPreset = null;
  el.presetEditor.classList.add("hidden");
  el.editPresetItems.innerHTML = "";
}

function renderPresetDraft() {
  el.presetDraftList.innerHTML = state.presetDraft
    .map(
      (item, index) =>
        `<li>${sourceNameById("food", item.foodId)} x ${format(item.quantity)} <button data-index="${index}" class="remove-chip">x</button></li>`
    )
    .join("");

  el.presetDraftList.querySelectorAll(".remove-chip").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      const index = Number(button.dataset.index);
      state.presetDraft.splice(index, 1);
      renderPresetDraft();
    });
  });
}

function switchLogSource() {
  setLogItemSearchState();
  el.logItemSearch.value = "";
  el.logSourceId.value = "";
  if (el.selectedServingHint) {
    el.selectedServingHint.textContent = "";
  }
  closeLogTypeahead();
}

async function loadGoals() {
  const goals = await api("/api/goals");
  fillGoalForm(el.dailyGoalsForm, goals.daily || {});
}

async function loadFoods() {
  state.foods = await api("/api/foods");
  renderFoods();
}

async function ensureSeedFoodsIfEmpty() {
  try {
    const seeded = await api("/api/foods/seed-common", { method: "POST" });
    if (Number(seeded.added) > 0) {
      await loadFoods();
    }
  } catch (_error) {
    // Keep app usable even if seeding fails.
  }
}

async function loadPresets() {
  state.presets = await api("/api/presets");
  renderPresets();
}

async function loadLogs(date) {
  const logs = await api(`/api/logs?date=${date}`);
  el.logsTableBody.innerHTML = logs
    .map(
      (log) => `
      <tr>
        <td>${log.meal_type}</td>
        <td>${log.source_name || "Unknown"}</td>
        <td>${formatCompactInt(log.quantity)}</td>
        <td>${formatCompactInt(log.calories)}</td>
        <td>${formatCompactInt(log.protein)}</td>
        <td>${formatCompactInt(log.carbs)}</td>
        <td>${formatCompactInt(log.fiber)}</td>
        <td>${formatCompactInt(log.sugar)}</td>
        <td>${formatCompactInt(log.fats)}</td>
        <td class="table-actions">
          <button type="button" class="row-action-btn" data-kind="edit-log" data-id="${log.id}">Edit</button>
          <button type="button" class="row-action-btn row-action-delete" data-kind="delete-log" data-id="${log.id}">🗑</button>
        </td>
      </tr>
    `
    )
    .join("");

  const logsById = new Map(logs.map((log) => [Number(log.id), log]));
  el.logsTableBody.querySelectorAll(".row-action-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const action = String(button.dataset.kind || "");
      const id = Number(button.dataset.id);
      const log = logsById.get(id);
      if (!log) {
        return;
      }

      if (action === "edit-log") {
        const nextMealType = window.prompt("Meal type", log.meal_type || "Meal");
        if (nextMealType === null) {
          return;
        }

        const nextQuantityRaw = window.prompt("Quantity", String(log.quantity || 1));
        if (nextQuantityRaw === null) {
          return;
        }

        const nextQuantity = Number(nextQuantityRaw);
        if (!Number.isFinite(nextQuantity) || nextQuantity <= 0) {
          notify("Quantity must be greater than zero.");
          return;
        }

        try {
          await api(`/api/logs/${id}`, {
            method: "PUT",
            body: JSON.stringify({
              mealType: nextMealType,
              quantity: nextQuantity,
            }),
          });
          notify("Meal log updated");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }

      if (action === "delete-log") {
        const confirmed = window.confirm("Delete this meal log?");
        if (!confirmed) {
          return;
        }

        try {
          await api(`/api/logs/${id}`, { method: "DELETE" });
          notify("Meal log deleted");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }
    });
  });
}

async function loadWorkouts(date) {
  const [workouts, steps] = await Promise.all([api(`/api/workouts?date=${date}`), api(`/api/steps?date=${date}`)]);

  const workoutRows = workouts
    .map(
      (w) => `
      <tr>
        <td>${w.workout_type}</td>
        <td>${format(w.duration_minutes)}</td>
        <td>${format(w.calories_burned)}</td>
        <td>${w.notes || "-"}</td>
        <td class="table-actions">
          <button type="button" class="row-action-btn" data-kind="edit-workout" data-id="${w.id}">Edit</button>
          <button type="button" class="row-action-btn row-action-delete" data-kind="delete-workout" data-id="${w.id}">🗑</button>
        </td>
      </tr>
    `
    )
    .join("");

  const hasCommittedSteps = Number(steps.step_count || 0) > 0 || Number(steps.calories_burned || 0) > 0;
  const stepRow = hasCommittedSteps
    ? `
      <tr>
        <td>Steps (${Number(steps.step_count || 0)})</td>
        <td>-</td>
        <td>${format(steps.calories_burned)}</td>
        <td>Committed</td>
        <td class="table-actions">
          <button type="button" class="row-action-btn" data-kind="edit-steps" data-date="${steps.date}">Edit</button>
          <button type="button" class="row-action-btn row-action-delete" data-kind="delete-steps" data-date="${steps.date}">🗑</button>
        </td>
      </tr>
    `
    : "";

  el.workoutsTableBody.innerHTML = `${workoutRows}${stepRow}`;

  const workoutsById = new Map(workouts.map((workout) => [Number(workout.id), workout]));
  el.workoutsTableBody.querySelectorAll(".row-action-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const action = String(button.dataset.kind || "");

      if (action === "edit-workout") {
        const id = Number(button.dataset.id);
        const workout = workoutsById.get(id);
        if (!workout) {
          return;
        }

        const nextType = window.prompt("Workout type", workout.workout_type || "");
        if (nextType === null) {
          return;
        }

        const nextMinutesRaw = window.prompt("Duration (minutes)", String(workout.duration_minutes || 0));
        if (nextMinutesRaw === null) {
          return;
        }

        const nextCaloriesRaw = window.prompt("Calories burned", String(workout.calories_burned || 0));
        if (nextCaloriesRaw === null) {
          return;
        }

        const nextNotes = window.prompt("Notes", String(workout.notes || ""));
        if (nextNotes === null) {
          return;
        }

        try {
          await api(`/api/workouts/${id}`, {
            method: "PUT",
            body: JSON.stringify({
              workoutType: nextType,
              durationMinutes: Number(nextMinutesRaw || 0),
              caloriesBurned: Number(nextCaloriesRaw || 0),
              notes: nextNotes,
            }),
          });
          notify("Workout updated");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }

      if (action === "delete-workout") {
        const id = Number(button.dataset.id);
        const confirmed = window.confirm("Delete this workout?");
        if (!confirmed) {
          return;
        }

        try {
          await api(`/api/workouts/${id}`, { method: "DELETE" });
          notify("Workout deleted");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }

      if (action === "edit-steps") {
        const rowDate = String(button.dataset.date || el.summaryDate.value);
        const nextCountRaw = window.prompt("Step count", String(steps.step_count || 0));
        if (nextCountRaw === null) {
          return;
        }

        const nextCaloriesRaw = window.prompt(
          "Calories burned (leave 0 for auto)",
          String(steps.calories_burned || 0)
        );
        if (nextCaloriesRaw === null) {
          return;
        }

        try {
          await api("/api/steps", {
            method: "POST",
            body: JSON.stringify({
              date: rowDate,
              stepCount: Number(nextCountRaw || 0),
              caloriesBurned: Number(nextCaloriesRaw || 0),
            }),
          });
          notify("Steps updated");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }

      if (action === "delete-steps") {
        const rowDate = String(button.dataset.date || el.summaryDate.value);
        const confirmed = window.confirm("Delete committed steps for this day?");
        if (!confirmed) {
          return;
        }

        try {
          await api(`/api/steps?date=${encodeURIComponent(rowDate)}`, { method: "DELETE" });
          notify("Steps deleted");
          await refreshDaily(el.summaryDate.value);
        } catch (error) {
          notify(error.message);
        }
      }
    });
  });
}

async function loadSteps(date) {
  await api(`/api/steps?date=${date}`);
}

async function loadQuickDraft(date) {
  const snapshot = await api(`/api/period-summary?date=${date}&period=${state.currentPeriod}`);
  const goal = snapshot.goalDaily;
  const intake = snapshot.averageDaily.intake;
  const burned = snapshot.averageDaily.burned;
  const remaining = snapshot.averageDaily.remaining;
  const previousIntake = snapshot.previousAverageDaily.intake;
  const baseGoalCalories = Number(goal.calories || 0);
  const workoutBurnCalories = Number(burned.workouts || 0);
  const stepBurnCalories = Number(burned.steps || 0);
  const adjustedGoalCalories = baseGoalCalories + Number(burned.total || 0);

  el.donutGoalValue.textContent = format(intake.calories);
  el.calorieLeftValue.textContent = format(remaining.calories);
  el.workoutBurnValue.textContent = format(workoutBurnCalories);
  el.stepBurnValue.textContent = format(stepBurnCalories);
  el.adjustedGoalValue.textContent = format(baseGoalCalories);
  el.formulaGoalValue.textContent = format(baseGoalCalories);
  el.formulaWorkoutValue.textContent = format(workoutBurnCalories);
  el.intakeCaloriesValue.textContent = format(intake.calories);
  el.periodCompareText.textContent = compareText(intake.calories, previousIntake.calories);
  el.calorieLeftValue.style.color = leftValueColor(remaining.calories, adjustedGoalCalories);

  applyDonutProgress(el.calorieDonut, ratio(intake.calories, adjustedGoalCalories), "#0f8b66");
  applyDonutProgress(el.carbsDonut, ratio(intake.carbs, goal.carbs), "#6d50ea");
  applyDonutProgress(el.proteinDonut, ratio(intake.protein, goal.protein), "#2b5de0");
  applyDonutProgress(el.fatsDonut, ratio(intake.fats, goal.fats), "#e28a33");
  applyDonutProgress(el.sugarDonut, ratio(intake.sugar, goal.sugar), "#d86cf2");

  el.carbsIntakeValue.textContent = format(intake.carbs);
  el.proteinIntakeValue.textContent = format(intake.protein);
  el.fatsIntakeValue.textContent = format(intake.fats);
  el.sugarIntakeValue.textContent = format(intake.sugar);

  el.carbsLeftText.textContent = formatRemaining(goal.carbs, intake.carbs);
  el.proteinLeftText.textContent = formatRemaining(goal.protein, intake.protein);
  el.fatsLeftText.textContent = formatRemaining(goal.fats, intake.fats);
  el.sugarLeftText.textContent = formatRemaining(goal.sugar, intake.sugar);

  el.carbsLeftText.classList.toggle("over", Number(intake.carbs || 0) > Number(goal.carbs || 0));
  el.proteinLeftText.classList.toggle("over", Number(intake.protein || 0) > Number(goal.protein || 0));
  el.fatsLeftText.classList.toggle("over", Number(intake.fats || 0) > Number(goal.fats || 0));
  el.sugarLeftText.classList.toggle("over", Number(intake.sugar || 0) > Number(goal.sugar || 0));

  renderMicronutrientGrid(
    snapshot.averageDaily.intakeMicronutrients || {},
    snapshot.micronutrientRecommendations || {},
    snapshot.micronutrientDisplayKeys || [],
    {
      fiberIntake: intake.fiber,
      fiberGoal: goal.fiber,
    }
  );
}

async function refreshDaily(date) {
  await Promise.all([loadQuickDraft(date), loadLogs(date), loadWorkouts(date)]);
}

el.dailyGoalsForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    await api("/api/goals", {
      method: "PUT",
      body: JSON.stringify({
        scope: "daily",
        values: valuesFromGoalForm(el.dailyGoalsForm),
      }),
    });
    notify("Daily goals updated");
    await refreshDaily(el.summaryDate.value);
  } catch (error) {
    notify(error.message);
  }
});

if (el.weightForm) {
  el.weightForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const weightKg = Number(el.weightForm.weightKg.value || 0);
    if (weightKg <= 0) {
      notify("Enter a valid weight greater than 0.");
      return;
    }

    try {
      const payload = await api("/api/weight", {
        method: "POST",
        body: JSON.stringify({
          date: el.summaryDate.value || today,
          weightKg,
        }),
      });
      renderWeightPanel(payload);
      el.weightForm.reset();
      notify("Weight logged");
    } catch (error) {
      notify(error.message);
    }
  });
}

el.periodTabs.forEach((button) => {
  button.addEventListener("click", async () => {
    state.currentPeriod = button.dataset.period;
    el.periodTabs.forEach((tab) => tab.classList.remove("active"));
    button.classList.add("active");
    await loadQuickDraft(el.summaryDate.value);
  });
});

if (el.foodSearchForm) {
  el.foodSearchForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = el.foodSearchInput.value.trim();
    if (query.length < 2) {
      notify("Type at least 2 characters");
      return;
    }

    try {
      const payload = await api(`/api/foods/search?query=${encodeURIComponent(query)}`);
      state.searchResults = Array.isArray(payload.results) ? payload.results : [];
      const providerNotes = [];
      if (payload.providers?.builtIn) {
        providerNotes.push("Built-in");
      }
      if (payload.providers?.openFoodFacts) {
        providerNotes.push("OpenFoodFacts");
      }
      if (payload.providers?.usda) {
        providerNotes.push("USDA");
      }
      el.foodSearchNote.textContent = state.searchResults.length
        ? `Found ${state.searchResults.length} result(s) from ${providerNotes.join(" + ") || "online sources"}.`
        : "No matches found online. Use manual add below.";
      renderSearchResults();
    } catch (error) {
      notify(error.message);
      el.foodSearchNote.textContent = `${error.message} You can still use manual add below.`;
    }
  });
}

el.foodForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    name: el.foodForm.name.value,
    servingSize: el.foodForm.servingSize.value,
    calories: Number(el.foodForm.calories.value),
    protein: Number(el.foodForm.protein.value || 0),
    carbs: Number(el.foodForm.carbs.value || 0),
    fiber: Number(el.foodForm.fiber.value || 0),
    sugar: Number(el.foodForm.sugar.value || 0),
    fats: Number(el.foodForm.fats.value || 0),
    micronutrients: {
      cholesterol: Number(el.foodForm.cholesterol.value || 0),
      potassium: Number(el.foodForm.potassium.value || 0),
      sodium: Number(el.foodForm.sodium.value || 0),
      calcium: Number(el.foodForm.calcium.value || 0),
      iron: Number(el.foodForm.iron.value || 0),
    },
  };

  try {
    await api("/api/foods", { method: "POST", body: JSON.stringify(payload) });
    el.foodForm.reset();
    notify("Food added");
    await loadFoods();
    switchLogSource();
  } catch (error) {
    notify(error.message);
  }
});

el.addFoodToPresetBtn.addEventListener("click", () => {
  const foodId = Number(el.presetFoodId.value);
  const quantity = Number(el.presetFoodQty.value || 1);
  if (!foodId || quantity <= 0) {
    notify("Choose a food and quantity");
    return;
  }

  state.presetDraft.push({ foodId, quantity });
  el.presetFoodSearch.value = "";
  el.presetFoodId.value = "";
  el.presetFoodResults.classList.remove("show");
  el.presetFoodResults.innerHTML = "";
  renderPresetDraft();
});

el.savePresetBtn.addEventListener("click", async () => {
  const name = el.presetBuilderForm.presetName.value.trim();
  if (!name) {
    notify("Preset name is required");
    return;
  }

  if (!state.presetDraft.length) {
    notify("Add at least one food item");
    return;
  }

  try {
    await api("/api/presets", {
      method: "POST",
      body: JSON.stringify({ name, items: state.presetDraft }),
    });
    state.presetDraft = [];
    el.presetBuilderForm.reset();
    el.presetFoodQty.value = 1;
    renderPresetDraft();
    notify("Preset meal created");
    await loadPresets();
    switchLogSource();
  } catch (error) {
    notify(error.message);
  }
});

el.presetFoodSearch.addEventListener("input", () => {
  el.presetFoodId.value = "";
  renderFoodTypeahead(el.presetFoodSearch, el.presetFoodResults, (food) => {
    el.presetFoodSearch.value = food.name;
    el.presetFoodId.value = String(food.id);
  });
});

el.editPresetFoodSearch.addEventListener("input", () => {
  el.editPresetFoodId.value = "";
  renderFoodTypeahead(el.editPresetFoodSearch, el.editPresetFoodResults, (food) => {
    el.editPresetFoodSearch.value = food.name;
    el.editPresetFoodId.value = String(food.id);
  });
});

el.addFoodToEditPresetBtn.addEventListener("click", () => {
  if (!state.editingPreset) {
    return;
  }

  const foodId = Number(el.editPresetFoodId.value);
  const quantity = Number(el.editPresetFoodQty.value || 1);
  if (!foodId || quantity <= 0) {
    notify("Choose a food and quantity");
    return;
  }

  state.editingPreset.items.push({
    id: `new-${foodId}-${Date.now()}`,
    foodId,
    quantity,
  });
  el.editPresetFoodSearch.value = "";
  el.editPresetFoodId.value = "";
  el.editPresetFoodQty.value = 1;
  renderEditPresetItems();
});

el.savePresetEditsBtn.addEventListener("click", async () => {
  if (!state.editingPreset) {
    return;
  }

  const normalizedItems = state.editingPreset.items
    .map((item) => ({
      id: item.id,
      foodId: Number(item.foodId),
      quantity: Number(item.quantity),
    }))
    .filter((item) => item.foodId > 0 && item.quantity > 0);

  if (!normalizedItems.length) {
    notify("Preset must include at least one ingredient.");
    return;
  }

  try {
    await api(`/api/presets/${state.editingPreset.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: el.editPresetName.value.trim(),
        items: normalizedItems,
      }),
    });

    notify("Preset updated");
    closePresetEditor();
    await loadPresets();
    switchLogSource();
  } catch (error) {
    notify(error.message);
  }
});

el.cancelPresetEditsBtn.addEventListener("click", () => {
  closePresetEditor();
});

el.logSourceType.addEventListener("change", switchLogSource);

el.logItemSearch.addEventListener("input", async () => {
  await ensureLogItemsLoadedForActiveSource();
  setLogItemSearchState();

  el.logSourceId.value = "";
  if (el.selectedServingHint) {
    el.selectedServingHint.textContent = "";
  }
  renderLogItemTypeahead(el.logItemSearch.value);
});

el.logItemSearch.addEventListener("focus", async () => {
  await ensureLogItemsLoadedForActiveSource();
  setLogItemSearchState();
  renderLogItemTypeahead(el.logItemSearch.value);
});

document.addEventListener("click", (event) => {
  const withinSearch =
    event.target === el.logItemSearch ||
    event.target === el.logItemResults ||
    el.logItemResults.contains(event.target);

  if (!withinSearch) {
    closeLogTypeahead();
  }
});

el.logForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const sourceType = el.logForm.sourceType.value;
  const sourceItems = getLogSourceItems();
  let sourceIdValue = Number(el.logSourceId.value);

  if (!sourceIdValue) {
    const typed = el.logItemSearch.value.trim().toLowerCase();
    const exactMatch = sourceItems.find((item) => item.name.toLowerCase() === typed);
    if (exactMatch) {
      sourceIdValue = Number(exactMatch.id);
      selectLogItem(exactMatch);
    }
  }

  if (!sourceIdValue) {
    notify("Type and select an item from the matches.");
    return;
  }

  const payload = {
    date: el.logForm.date.value,
    mealType: el.logForm.mealType.value,
    quantity: Number(el.logForm.quantity.value || 1),
  };

  if (sourceType === "food") {
    payload.foodId = sourceIdValue;
  } else {
    payload.presetId = sourceIdValue;
  }

  try {
    await api(`/api/logs/${sourceType}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    notify("Meal logged");
    await refreshDaily(el.summaryDate.value);
  } catch (error) {
    notify(error.message);
  }
});

el.completeDayBtn.addEventListener("click", async () => {
  const date = el.summaryDate.value;
  if (!date) {
    notify("Choose a date first");
    return;
  }

  try {
    await api("/api/days/complete", {
      method: "POST",
      body: JSON.stringify({ date }),
    });
    notify(`Day ${date} completed`);
    await refreshDaily(date);
  } catch (error) {
    notify(error.message);
  }
});

el.workoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    date: el.workoutForm.date.value,
    workoutType: el.workoutForm.workoutType.value,
    durationMinutes: Number(el.workoutForm.durationMinutes.value || 0),
    caloriesBurned: Number(el.workoutForm.caloriesBurned.value || 0),
    notes: el.workoutForm.notes.value,
  };

  try {
    await api("/api/workouts", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    el.workoutForm.reset();
    el.workoutForm.date.value = el.summaryDate.value;
    notify("Workout added");
    await refreshDaily(el.summaryDate.value);
  } catch (error) {
    notify(error.message);
  }
});

el.stepsForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    date: el.stepsForm.date.value,
    stepCount: Number(el.stepsForm.stepCount.value || 0),
    caloriesBurned: Number(el.stepsForm.caloriesBurned.value || 0),
  };

  try {
    await api("/api/steps", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    notify("Steps saved");
    await refreshDaily(el.summaryDate.value);
  } catch (error) {
    notify(error.message);
  }
});

el.summaryDate.addEventListener("change", async () => {
  const date = el.summaryDate.value;
  el.logForm.date.value = date;
  el.workoutForm.date.value = date;
  el.stepsForm.date.value = date;
  await refreshDaily(date);
});

async function init() {
  setDefaultDates();

  try {
    await Promise.all([loadGoals(), loadFoods(), loadPresets(), loadWeightPanel()]);
    await ensureSeedFoodsIfEmpty();
    await refreshDaily(today);
  } catch (error) {
    notify(error.message || "Failed to load app");
  }

  switchLogSource();
}

init();
