export function shoppingItems(entries, recipes) {
  const totals = new Map();
  for (const {id, portions} of entries) {
    const recipe = recipes.find(item => item.id === id);
    if (!recipe) continue;
    for (const [name, quantity, unit] of recipe.ingredients) {
      const key = JSON.stringify([name, unit]);
      const total = totals.get(key) || {name, unit, quantity: 0};
      total.quantity += quantity * portions / recipe.servings;
      totals.set(key, total);
    }
  }
  return [...totals.values()]
    .sort((a, b) => a.name.localeCompare(b.name, "uk") || a.unit.localeCompare(b.unit, "uk"))
    .map(item => ({...item, key: JSON.stringify([item.name, item.unit, Number(item.quantity.toFixed(2))])}));
}
