# Calorie Counter

A full-stack website to track nutrition and activity.

## Features

- Daily goals for Calories, Protein, Carbs, Fiber, Sugar, and Fats.
- Food database that grows as you add foods.
- Online food search and one-click import (OpenFoodFacts, plus optional USDA).
- Preset meal builder so common meals can be logged in one step.
- Meal logging by individual food or preset meal.
- Workout logging with calories burned.
- Step tracking with automatic calories-burned calculation.
- Daily summary showing goals, intake, calories burned, and remaining targets.

## Tech

- Backend: Node.js + Express
- Persistence: JSON file database at `data/calorie-counter.json`
- Frontend: Vanilla HTML/CSS/JS

## Run locally

1. Install dependencies:

   npm.cmd install

2. Start the app:

   npm.cmd start

3. Open in browser:

   http://localhost:4000

## Notes

- Steps calories use a default factor of `0.04 calories per step`.
- Data is stored locally in the project, so your entries persist between runs.
- No account/auth is included yet.

## Online food database setup

- OpenFoodFacts search works out of the box.
- USDA search is enabled by default using USDA's `DEMO_KEY`.
- For higher rate limits and reliability, use your own USDA key:

   PowerShell:
   $env:USDA_API_KEY="your_key_here"
   npm.cmd start
