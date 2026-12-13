# Developer Context & Architecture Rules

## Developer Profile
* Approach problems from a Product Management perspective. Prioritize clean, structured code that aligns closely with explicit Product Requirements.
* Do not over-engineer. Focus on the core problem: calculating, tracking, and progressing hypertrophy/strength, alongside frictionless macro tracking.

## Infrastructure & Deployment
When proposing deployment scripts or containerization, adhere strictly to this environment:
* **Target:** Bare-metal Ubuntu host (a home server).
* **Containerization:** Docker & Docker Compose (`docker-compose.yml`).
* **Network:** The frontend and backend bind to localhost by default. LAN access, for using the app from a phone, is opt-in through `HOST` and `ALLOWED_HOSTS`, and requires `ACCESS_TOKEN`.
* **No Kubernetes:** Do not suggest or write manifests for k3s, k8s, or Proxmox.

## Domain Logic: Madcow 5x5 & Plate Math
When writing calculation logic, adhere strictly to these constraints:
* **Bar & Plates:** Standard 20kg bar. Available plates: 25, 20, 15, 10, 5, 2.5, 1.25.
* **Progressions:** Calculate weekly increments (standard: 2.5kg upper body, 5kg lower body).
* **Warm-up Constraint:** 1.25kg plates are forbidden during warm-up sets. Warm-up targets must round to the nearest 5kg increment.
* **Progressive Optimization:** Evaluate all 5 sets at once. Prioritize adding plates sequentially over stripping plates. Output a single "Haul List" of all plates needed before Set 1.
* **Deload/Stall Logic:** If a top set fails (reps < 5), do not increment that lift for the following week.

## Domain Logic: Adaptive Nutrition
* Implement a `FoodTranslationService` to parse natural language (e.g., "250g beef burger").
* Default to the Nutritionix Natural Language API. Build a fallback try/catch route to Edamam API if Nutritionix fails.
* Deduct parsed macros from a daily target budget and provide conditional alerts if macros become severely skewed.
