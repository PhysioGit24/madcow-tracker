const TIMEOUT_MS = 5000

// Standardised food item:
// { foodName, quantity, unit, calories, protein, carbs, fats,
//   fiber, sugars, saturatedFat, sodium, cholesterol, potassium }
// translateFood returns an array of these (one per parsed food).

function nutritionixItem(f) {
  return {
    foodName: f.food_name ?? 'food',
    quantity: f.serving_qty ?? null,
    unit: f.serving_unit ?? null,
    calories: f.nf_calories ?? 0,
    protein: f.nf_protein ?? 0,
    carbs: f.nf_total_carbohydrate ?? 0,
    fats: f.nf_total_fat ?? 0,
    fiber: f.nf_dietary_fiber ?? 0,
    sugars: f.nf_sugars ?? 0,
    saturatedFat: f.nf_saturated_fat ?? 0,
    sodium: f.nf_sodium ?? 0,
    cholesterol: f.nf_cholesterol ?? 0,
    potassium: f.nf_potassium ?? 0,
  }
}

async function nutritionixParse(rawInput, fetchFn) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const res = await fetchFn('https://trackapi.nutritionix.com/v2/natural/nutrients', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-app-id': process.env.NUTRITIONIX_APP_ID,
        'x-app-key': process.env.NUTRITIONIX_API_KEY,
      },
      body: JSON.stringify({ query: rawInput }),
      signal: controller.signal,
    })

    if (!res.ok) throw new Error(`Nutritionix HTTP ${res.status}`)

    const data = await res.json()
    return (data.foods ?? []).map(nutritionixItem)
  } finally {
    clearTimeout(timer)
  }
}

// Edamam's nutrition-data endpoint covers a single ingredient query, so it
// degrades to one aggregated item carrying the whole input.
async function edamamParse(rawInput, fetchFn) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const params = new URLSearchParams({
      ingr: rawInput,
      app_id: process.env.EDAMAM_APP_ID,
      app_key: process.env.EDAMAM_APP_KEY,
    })

    const res = await fetchFn(`https://api.edamam.com/api/nutrition-data?${params}`, {
      signal: controller.signal,
    })

    if (!res.ok) throw new Error(`Edamam HTTP ${res.status}`)

    const data = await res.json()
    const n = data.totalNutrients ?? {}
    const q = (code) => n[code]?.quantity ?? 0
    return [
      {
        foodName: rawInput,
        quantity: null,
        unit: null,
        calories: q('ENERC_KCAL'),
        protein: q('PROCNT'),
        carbs: q('CHOCDF'),
        fats: q('FAT'),
        fiber: q('FIBTG'),
        sugars: q('SUGAR'),
        saturatedFat: q('FASAT'),
        sodium: q('NA'),
        cholesterol: q('CHOLE'),
        potassium: q('K'),
      },
    ]
  } finally {
    clearTimeout(timer)
  }
}

// Parse natural language food input into an array of food items.
// Primary: Nutritionix. Fallback: Edamam (on any error or timeout).
export async function translateFood(rawInput, fetchFn = globalThis.fetch) {
  try {
    return await nutritionixParse(rawInput, fetchFn)
  } catch (err) {
    console.warn('[FoodTranslation] Nutritionix failed, falling back to Edamam:', err.message)
    return await edamamParse(rawInput, fetchFn)
  }
}
