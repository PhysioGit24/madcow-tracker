# Madcow 5x5 & Adaptive Nutrition Tracker: Master Blueprint

## AI Agent Instructions
This document dictates the High-Level (HL) requirements, System Design, and Step-by-Step Execution Plan. 
**Rule:** Do not jump ahead. Complete the execution phases sequentially. Ask for user review and sign-off before moving to the next phase.

---

## 1. High-Level Requirements (PRD)
**Objective:** Build a web application to control the Madcow 5x5 program, optimize barbell loading, and dynamically track nutrition using natural language food logging.

**Core UX / Navigation (Bottom Tabs):**
1. **Workout (Main):** Shows today's overview. Tapping an exercise expands to show sets, reps, target weights, and the Smart Plate Loading guide.
2. **Progress:** Graphical visualization of weight progressions (Lifts vs. Body Weight vs. Macros).
3. **Plan:** Look-ahead view for the next session.
4. **Nutrition (Adaptive):** * Displays Daily Targets vs. Remaining Budget.
   * **Input:** A single text box where the user types natural language (e.g., "250g beef burger" or "8 slices of pizza").
   * **Feedback:** The system parses the string, displays estimated macros for user confirmation, deducts them from the daily budget, and provides actionable alerts if macros become severely imbalanced.

---

## 2. Domain Logic: Smart Plate Engine & Nutrition Parser
* **Plate Engine:** Standard 20kg bar. Available plates: 25, 20, 15, 10, 5, 2.5, 1.25. Warm-ups must round to 5kg increments (no 1.25kg plates allowed). Progressive Optimization must prioritize adding plates sequentially over stripping them. Generate a single "Haul List" per exercise.
* **Nutrition Parser (Fallback Pattern):** * The backend `FoodTranslationService` takes the raw user string.
  * **Primary:** Send request to Nutritionix Natural Language API.
  * **Fallback:** Implement a `try/catch` block. If Nutritionix fails or times out, automatically route the string to the Edamam API.
  * **Output:** Standardized JSON object returning total Calories, Protein, Carbs, and Fats to the frontend.

---

## 3. System Design & Architecture
**Stack:** React (Vite) + Tailwind CSS + Node.js (Express) + SQLite.
**Target Infra:** Bare-metal Ubuntu host. 
**Deployment:** `docker-compose.yml`. The app binds to localhost by default; local network access from a mobile browser is opt-in.

---

## 4. Code Execution Plan
AI Agent: Execute strictly in order.

### Phase 1: DB & Initialization
- [ ] Initialize monorepo. Set up `.env.example` for Nutritionix and Edamam API keys.
- [ ] Set up SQLite schema (including `food_logs` with raw text and parsed macro columns).
- [ ] **STOP and ask for user review.**

### Phase 2: Core Engines
- [ ] Build the `ProgressivePlateMath` utility (ensure strict warm-up constraints).
- [ ] Build the `MadcowEngine` progression logic.
- [ ] Build the `FoodTranslationService` implementing the Nutritionix -> Edamam fallback pattern.
- [ ] Write unit tests for all three utilities.
- [ ] **STOP and ask for user review.**

### Phase 3: API & State
- [ ] Build Endpoints: Workout CRUD, Nutrition Parsing (POST /api/food/parse), Health Logging.
- [ ] **STOP and ask for user review.**

### Phase 4: Frontend UI
- [ ] Build Natural Language input box and Macro Confirmation modal.
- [ ] Build Bottom Nav layout, Workout UI, and Adaptive Ledger.
- [ ] **STOP and ask for user review.**

### Phase 5: Deployment Prep
- [ ] Generate `docker-compose.yml` to run the stack on an Ubuntu host.
- [ ] **Project Complete.**
