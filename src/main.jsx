import {useEffect, useRef, useState} from "react";
import {createRoot} from "react-dom/client";
import {Heart, LockKeyhole, Moon, RotateCcw, Search, ShoppingBasket, SlidersHorizontal, Sun, UserRound} from "lucide-react";
import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {Card, CardContent} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {NativeSelect, NativeSelectOption} from "@/components/ui/native-select";
import recipes from "./recipes.json";
import {filterCatalog, matchingRecipes} from "./matching";
import {authenticate, currentProfile, signOut} from "./profiles";
import {shoppingItems} from "./shopping";
import "./style.css";

const routes = [["", "Головна"], ["ingredients", "Підбір"], ["recipes", "Каталог"], ["favorites", "Обране"], ["shopping", "Покупки"]];
const ingredients = [...new Set(recipes.flatMap(recipe => recipe.ingredients.map(([name]) => name)))].sort((a, b) => a.localeCompare(b, "uk"));
const recipeUrl = recipe => "#/recipes/" + recipe.id;
const format = new Intl.NumberFormat("uk", {maximumFractionDigits: 2});
const storageKey = "easyrecipe-favorites";
const initialFilters = {query: "", type: "", time: "", difficulty: "", diet: "", sort: "time"};
const popularIngredients = ["яйця", "молоко", "сир", "помідори", "картопля", "курятина", "рис", "олія"];
const privateViews = new Set(["favorites", "shopping"]);
const emptyShopping = {entries: [], checked: []};
const profileKey = (key, profile) => key + ":" + profile.email;

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function ThemeToggle() {
  const [theme, setTheme] = useState(() => readStored("easyrecipe-theme", null));
  const [systemDark, setSystemDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = theme === null ? systemDark : theme === "dark";
  const label = dark ? "Увімкнути світлу тему" : "Увімкнути темну тему";

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = event => setSystemDark(event.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggle() {
    const next = dark ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem("easyrecipe-theme", JSON.stringify(next)); } catch {}
  }

  return <Button type="button" variant="outline" size="icon" title={label} aria-label={label} onClick={toggle}>
    {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
  </Button>;
}

function Profile({profile, onProfile}) {
  const [registration, setRegistration] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      onProfile(await authenticate({...Object.fromEntries(data), registration}));
    } catch (failure) {
      setError(failure instanceof DOMException ? "Не вдалося увійти. Перевірте налаштування сховища браузера." : failure.message);
    } finally {
      setPending(false);
    }
  }

  if (profile) return <>
    <Intro title="Профіль">Ви увійшли як {profile.name}.</Intro>
    <section className="panel profile-panel">
      <p>{profile.email}</p>
      <div className="actions">
        <Button asChild><a href="#/shopping">Мої покупки</a></Button>
        <Button asChild variant="outline"><a href="#/ingredients">Мій холодильник</a></Button>
        <Button variant="outline" onClick={() => {signOut(); onProfile(null);}}>Вийти</Button>
      </div>
    </section>
  </>;

  const title = registration ? "Створити профіль" : "Увійти";
  return <>
    <Intro title={title}>Профіль, обране та список покупок зберігаються в цьому браузері.</Intro>
    <form className="panel profile-panel profile-form" onSubmit={submit}>
      {registration && <label className="field">Ім’я<Input name="name" autoComplete="name" maxLength={60} required /></label>}
      <label className="field">Електронна пошта<Input type="email" name="email" autoComplete="username" maxLength={254} required /></label>
      <label className="field">Пароль<Input key={title} type="password" name="password" autoComplete={registration ? "new-password" : "current-password"} minLength={registration ? 8 : undefined} maxLength={128} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <Button type="submit" disabled={pending}>{pending ? "Зачекайте…" : title}</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => {setRegistration(!registration); setError("");}}>
          {registration ? "Я вже маю профіль" : "Зареєструватися"}
        </Button>
      </div>
    </form>
  </>;
}

function Shopping({shopping, updateShopping}) {
  const items = shoppingItems(shopping.entries, recipes);
  const checked = new Set(shopping.checked);
  const bought = items.filter(item => checked.has(item.key)).length;

  function toggle(item) {
    if (checked.has(item.key)) checked.delete(item.key);
    else checked.add(item.key);
    updateShopping({...shopping, checked: [...checked]});
  }

  function remove(id) {
    const entries = shopping.entries.filter(entry => entry.id !== id);
    const remaining = shoppingItems(entries, recipes).map(item => item.key);
    updateShopping({entries, checked: remaining.filter(key => checked.has(key))});
  }

  return <>
    <Intro title="Список покупок">Додавайте страви з каталогу. Однакові продукти в тих самих одиницях підсумовуються.</Intro>
    {items.length === 0 ? <Empty>Відкрийте <a href="#/recipes">рецепт у каталозі</a>, оберіть кількість порцій і додайте продукти.</Empty> :
      <div className="shopping-layout">
        <section className="panel">
          <h2>Продукти</h2>
          <p className="muted" role="status">Куплено {bought} із {items.length}</p>
          <progress className="shopping-progress" value={bought} max={items.length} aria-label="Куплені продукти" />
          <ul className="shopping-items">{items.map(item =>
            <li key={item.key}><label className="step">
              <input type="checkbox" checked={checked.has(item.key)} onChange={() => toggle(item)} />
              <span>{item.name} · {format.format(item.quantity)} {item.unit}</span>
            </label></li>)}</ul>
        </section>
        <section className="panel">
          <h2>Додані рецепти</h2>
          <ul className="shopping-recipes">{shopping.entries.map(({id, portions}) => {
            const item = recipes.find(recipe => recipe.id === id);
            return item && <li key={id}><span><a href={recipeUrl(item)}>{item.name}</a><br /><small>Порцій: {portions}</small></span>
              <Button variant="outline" aria-label={`Видалити зі списку: ${item.name}`} onClick={() => remove(id)}>Видалити</Button></li>;
          })}</ul>
          <div className="actions"><Button asChild><a href="#/recipes">До каталогу</a></Button></div>
        </section>
      </div>}
  </>;
}

function Metadata({recipe}) {
  return <p className="metadata"><span>{recipe.type}</span><span>{recipe.time} хв</span><span>{recipe.difficulty}</span><span>≈ {recipe.kcal} ккал / порція</span></p>;
}

function FavoriteButton({recipe, favorites, onFavorite, profile, detail = false}) {
  const saved = favorites.has(recipe.id);
  const label = profile ? `Обране: ${recipe.name}` : "Увійти, щоб зберегти рецепт";
  return <Button type="button" variant="outline" size={detail ? "default" : "icon"} className={detail ? "favorite-detail" : "heart"} data-favorite={recipe.id}
    aria-label={label} title={label} aria-pressed={profile ? saved : undefined} onClick={() => onFavorite(recipe)}>
    {profile ? <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} /> : <LockKeyhole aria-hidden="true" />}
    {detail && (profile ? (saved ? "У збережених" : "Зберегти") : label)}
  </Button>;
}

function RecipeCard({recipe, missing, favoriteProps, heading: Heading = "h3"}) {
  return <Card role="article" className="card">
    <img src={recipe.image} alt={recipe.alt} width="480" height="300" loading="lazy" />
    <FavoriteButton recipe={recipe} {...favoriteProps} />
    <CardContent className="card-body">
      <Heading><a href={recipeUrl(recipe)}>{recipe.name}</a></Heading>
      <Metadata recipe={recipe} />
      <p className="muted">{recipe.ingredients.map(([name]) => name).join(", ")}</p>
      {missing && (missing.length
        ? <Badge variant="secondary" className="status warning">Бракує: {missing.join(", ")}</Badge>
        : <Badge variant="secondary" className="status">Усі інгредієнти є</Badge>)}
    </CardContent>
  </Card>;
}

function RecipeGrid({entries, favoriteProps, heading}) {
  return <div className="grid">
    {entries.map(({recipe, missing}) => <RecipeCard key={recipe.id} {...{recipe, missing, favoriteProps, heading}} />)}
  </div>;
}

function Intro({title, children}) {
  return <div className="intro"><h1>{title}</h1><p>{children}</p></div>;
}

function Empty({children}) {
  return <div className="empty"><p>{children}</p></div>;
}

function Home({favoriteProps}) {
  return <>
    <section className="hero">
      <div className="hero-copy"><h1>Готуй із того, що вже є вдома</h1>
        <p>Обери продукти зі свого холодильника й знайди страву, яку можна приготувати вже сьогодні.</p>
        <div className="actions"><Button asChild><a href="#/ingredients">Підібрати рецепт</a></Button><Button asChild variant="outline"><a href="#/recipes">Переглянути каталог</a></Button></div>
      </div>
      <img src={recipes[0].image} alt={recipes[0].alt} width="744" height="449" fetchPriority="high" />
    </section>
    <section className="section" aria-labelledby="ideas">
      <div className="section-head"><h2 id="ideas">Смачні ідеї на сьогодні</h2><a href="#/recipes">Усі рецепти</a></div>
      <RecipeGrid entries={recipes.slice(0, 3).map(recipe => ({recipe}))} favoriteProps={favoriteProps} />
    </section>
  </>;
}

function IngredientPicker({selected, setSelected, favoriteProps}) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(true);
  const search = useRef(null);
  const results = useRef(null);
  const needle = query.trim().toLocaleLowerCase("uk");
  const list = needle ? ingredients.filter(name => name.includes(needle)) : showAll ? ingredients : popularIngredients;
  const available = list.filter(name => !selected.has(name));
  const matches = matchingRecipes(recipes, selected);
  const groups = [
    ["Можна приготувати прямо зараз", matches.filter(match => !match.missing.length)],
    ["Бракує 1–2 інгредієнтів", matches.filter(match => match.missing.length)],
  ];
  function toggle(name, event) {
    const next = new Set(selected);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    if (event.detail === 0) search.current.focus();
    setSelected(next);
  }
  return <>
    <Intro title="Що є у вашому холодильнику?">{favoriteProps.profile
      ? "Додавайте продукти, які є вдома. Ваш холодильник збережеться у профілі."
      : "Оберіть продукти, щоб побачити, що можна приготувати. Увійдіть, щоб зберігати їх у профілі."}</Intro>
    <div className="browse-layout">
    <aside className="panel browse-sidebar" aria-label="Вибір продуктів">
      <h2 className="sidebar-title"><button type="button" aria-expanded={pickerOpen} aria-controls="ingredient-options" onClick={() => setPickerOpen(!pickerOpen)}>
        <SlidersHorizontal size={18} aria-hidden="true" /> Інгредієнти <span className="muted">({selected.size})</span>
      </button></h2>
      <div id="ingredient-options" hidden={!pickerOpen}>
        <label className="field">Знайти інгредієнт<Input ref={search} type="search" placeholder="Наприклад, яйця" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {selected.size > 0 && <div className="picked-products"><p>Ваші продукти</p><div className="chips ingredient-chips">
          {[...selected].map(name => <button key={name} className="chip" type="button" aria-label={`Прибрати: ${name}`} aria-pressed="true" onClick={event => toggle(name, event)}>{name} ×</button>)}
        </div><button type="button" className="text-action" onClick={event => {setSelected(new Set()); if (event.detail === 0) search.current.focus();}}>Очистити вибір</button></div>}
        <p className="ingredient-label">{needle ? "Результати пошуку" : showAll ? "Усі продукти" : "Популярні продукти"}</p>
        <div className="chips ingredient-chips">{available.map(name =>
          <button key={name} className="chip" type="button" onClick={event => toggle(name, event)}>{name} +</button>)}</div>
        {!available.length && <p className="muted">{list.length ? "Усі ці продукти вже додано." : "Таких продуктів не знайдено."}</p>}
        {!needle && <button type="button" className="text-action" onClick={() => setShowAll(!showAll)}>{showAll ? "Лише популярні" : `Усі продукти (${ingredients.length})`}</button>}
        {selected.size > 0 && <Button className="results-jump" variant="outline" onClick={() => results.current.focus()}>До результатів ({matches.length})</Button>}
      </div>
    </aside>
    <section className="browse-results" ref={results} tabIndex={-1} aria-label="Результати підбору">
      <p className="result-count" role="status">Знайдено рецептів: {matches.length}</p>
      {!selected.size ? <Empty><strong>Почніть з інгредієнтів</strong><br />Оберіть продукти, щоб побачити рецепти.</Empty>
        : !matches.length ? <Empty>За цими продуктами збігів немає. Додайте інші інгредієнти або <a href="#/recipes">перегляньте каталог</a>.</Empty>
          : groups.map(([title, entries]) => entries.length > 0 && <section className="match-group" key={title}>
            <h2>{title}</h2><RecipeGrid entries={entries} favoriteProps={favoriteProps} />
          </section>)}
    </section>
    </div>
  </>;
}

function SelectField({label, values, value, onChange}) {
  return <label className="field">{label}<NativeSelect value={value} onChange={event => onChange(event.target.value)}>
    {values.map(option => {
      const [id, title] = Array.isArray(option) ? option : [option, option];
      return <NativeSelectOption key={id} value={id}>{title}</NativeSelectOption>;
    })}
  </NativeSelect></label>;
}

const any = ["", "Усі"];
const catalogFields = [
  ["type", "Тип страви", [any, ...new Set(recipes.map(recipe => recipe.type))]],
  ["time", "Час", [any, ["15", "До 15 хв"], ["30", "До 30 хв"], ["60", "До 60 хв"]]],
  ["difficulty", "Складність", [any, "Легко", "Середньо"]],
  ["diet", "Раціон", [any, ...new Set(recipes.flatMap(recipe => recipe.diets))]],
  ["sort", "Сортування", [["time", "Найшвидші"], ["difficulty", "За складністю"], ["matches", "За кількістю збігів"], ["name", "За назвою"]]],
];

function Catalog({filters, setFilters, selected, favoriteProps}) {
  const results = filterCatalog(recipes, filters, selected);
  const activeCount = catalogFields.filter(([name]) => name !== "sort" && filters[name]).length;
  const setFilter = (name, value) => setFilters(current => ({...current, [name]: value}));
  return <>
    <Intro title="Каталог рецептів">Знайдіть страву за назвою або скористайтеся фільтрами.</Intro>
    <div className="browse-layout">
    <form className="panel browse-sidebar catalog-sidebar" aria-label="Фільтри каталогу" onSubmit={event => event.preventDefault()}
      onReset={event => {event.preventDefault(); setFilters(initialFilters);}}>
        <label className="field">Назва страви
          <span className="search-control"><Search aria-hidden="true" /><Input type="search" placeholder="Наприклад, омлет" value={filters.query} onChange={event => setFilter("query", event.target.value)} /></span>
        </label>
      <details className="catalog-options">
        <summary><SlidersHorizontal size={18} aria-hidden="true" /> Фільтри й сортування {activeCount > 0 && `(${activeCount})`}</summary>
        <div className="catalog-fields">{catalogFields.map(([name, label, values]) => <SelectField key={name} label={label} values={values}
          value={filters[name]} onChange={value => setFilter(name, value)} />)}</div>
      </details>
      {(activeCount > 0 || filters.query || filters.sort !== initialFilters.sort) &&
        <Button type="reset" variant="outline"><RotateCcw aria-hidden="true" />Скинути</Button>}
    </form>
    <section className="browse-results" aria-label="Рецепти">
      <p className="result-count" role="status">Знайдено рецептів: {results.length}</p>
      {results.length
      ? <RecipeGrid entries={results.map(recipe => ({recipe}))} favoriteProps={favoriteProps} heading="h2" />
      : <Empty>Нічого не знайдено. Змініть назву або послабте фільтри.</Empty>}</section>
    </div>
  </>;
}

function RecipeDetail({recipe, favoriteProps, savedPortions, onShop}) {
  const [portions, setPortions] = useState(savedPortions ?? recipe.servings);
  return <>
    <a href="#/recipes">До каталогу</a>
    <section className="detail">
      <div className="detail-copy"><h1>{recipe.name}</h1><Metadata recipe={recipe} /><FavoriteButton recipe={recipe} detail {...favoriteProps} /></div>
      <img src={recipe.image} alt={recipe.alt} width="480" height="300" />
    </section>
    <div className="recipe-body">
      <section className="panel"><h2>Інгредієнти</h2>
        <SelectField label="Кількість порцій" values={[1, 2, 3, 4, 5, 6]} value={portions} onChange={value => setPortions(Number(value))} />
        <ul aria-live="polite">{recipe.ingredients.map(([name, quantity, unit]) =>
          <li key={name}>{name} — {format.format(quantity * portions / recipe.servings)} {unit}</li>)}</ul>
        <div className="actions">
          <Button onClick={() => onShop(recipe, portions)}>
            {favoriteProps.profile ? <ShoppingBasket aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}
            {!favoriteProps.profile ? "Увійти для списку покупок" : savedPortions === undefined ? "Додати до покупок" : "Оновити список покупок"}
          </Button>
          {savedPortions !== undefined && <a href="#/shopping">Переглянути список</a>}
        </div>
      </section>
      <section className="panel"><h2>Приготування</h2><ol>{recipe.steps.map(step =>
        <li key={step}><label className="step"><input type="checkbox" /><span>{step}</span></label></li>)}</ol></section>
    </div>
  </>;
}

function Favorites({favoriteProps}) {
  const items = recipes.filter(recipe => favoriteProps.favorites.has(recipe.id));
  return <>
    <Intro title="Обране">Тут зібрані рецепти, які ви зберегли в цьому браузері.</Intro>
    <div id="favorites-list">{items.length
      ? <RecipeGrid entries={items.map(recipe => ({recipe}))} favoriteProps={favoriteProps} heading="h2" />
      : <Empty>Поки що тут порожньо. <a href="#/recipes">Знайдіть рецепт у каталозі</a> й натисніть серце.</Empty>}</div>
  </>;
}

function Forbidden({view, requestLogin}) {
  const title = view === "favorites" ? "Обране" : "Список покупок";
  return <>
    <Intro title={title}>Увійдіть у профіль, щоб відкрити цей розділ.</Intro>
    <section className="panel profile-panel">
      <div className="section-head"><h2>Доступ обмежено</h2><LockKeyhole aria-hidden="true" /></div>
      <div className="actions">
        <Button onClick={requestLogin}>Увійти або зареєструватися</Button>
        <Button asChild variant="outline"><a href="#/recipes">До каталогу</a></Button>
      </div>
    </section>
  </>;
}

function App() {
  const readRoute = () => location.hash.startsWith("#/") ? location.hash.slice(2) : "";
  const [route, setRoute] = useState(readRoute);
  const [profile, setProfile] = useState(currentProfile);
  const [selected, setSelected] = useState(() => new Set(profile ? readStored(profileKey("easyrecipe-pantry", profile), []) : []));
  const [filters, setFilters] = useState(initialFilters);
  const [favorites, setFavorites] = useState(() => new Set(profile ? readStored(profileKey(storageKey, profile), []) : []));
  const [shopping, setShopping] = useState(() => profile ? readStored(profileKey("easyrecipe-shopping", profile), emptyShopping) : emptyShopping);
  const [notice, setNotice] = useState("");
  const main = useRef(null);
  const initialRoute = useRef(true);
  const pendingFavoriteFocus = useRef(null);
  const returnAfterLogin = useRef("");
  const [view, id] = route.split("/");
  const recipe = id && recipes.find(item => item.id === id);

  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = main.current.querySelector("h1").textContent + " · EasyRecipe";
    if (initialRoute.current) {
      initialRoute.current = false;
      return;
    }
    main.current.focus({preventScroll: true});
    scrollTo(0, 0);
  }, [route, profile]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    if (view !== "favorites" || pendingFavoriteFocus.current === null) return;
    const buttons = [...main.current.querySelectorAll("[data-favorite]")];
    const focus = buttons[Math.min(pendingFavoriteFocus.current, buttons.length - 1)] || main.current.querySelector("#favorites-list a");
    pendingFavoriteFocus.current = null;
    focus?.focus();
  }, [favorites, view]);

  function onFavorite(item) {
    if (!profile) return requestLogin();
    const next = new Set(favorites);
    const saved = !next.has(item.id);
    if (saved) next.add(item.id);
    else {
      next.delete(item.id);
      if (view === "favorites") {
        const buttons = [...main.current.querySelectorAll("[data-favorite]")];
        pendingFavoriteFocus.current = buttons.findIndex(button => button.dataset.favorite === item.id);
      }
    }
    let persistenceMessage = "";
    try { localStorage.setItem(profileKey(storageKey, profile), JSON.stringify([...next])); }
    catch { persistenceMessage = " Браузерне сховище недоступне. Зміна діє до перезавантаження."; }
    setFavorites(next);
    setNotice(`${saved ? "Збережено" : "Видалено з обраного"}: ${item.name}.${persistenceMessage}`);
  }

  function requestLogin() {
    returnAfterLogin.current = route;
    location.hash = "#/profile";
  }

  function updatePantry(next) {
    setSelected(next);
    if (!profile) return;
    try {
      localStorage.setItem(profileKey("easyrecipe-pantry", profile), JSON.stringify([...next]));
    } catch {
      setNotice("Не вдалося зберегти холодильник у браузері.");
    }
  }

  function onProfile(next) {
    setSelected(new Set(next ? readStored(profileKey("easyrecipe-pantry", next), []) : []));
    setFavorites(new Set(next ? readStored(profileKey(storageKey, next), []) : []));
    setShopping(next ? readStored(profileKey("easyrecipe-shopping", next), emptyShopping) : emptyShopping);
    setProfile(next);
    setNotice(next ? `Вітаємо, ${next.name}!` : "Ви вийшли з профілю.");
    if (next && returnAfterLogin.current) location.hash = "#/" + returnAfterLogin.current;
    returnAfterLogin.current = "";
  }

  function updateShopping(next, message = "") {
    if (!profile) return requestLogin();
    setShopping(next);
    try {
      localStorage.setItem(profileKey("easyrecipe-shopping", profile), JSON.stringify(next));
    } catch {
      message += " Браузерне сховище недоступне. Зміна діє до перезавантаження.";
    }
    if (message) setNotice(message.trim());
  }

  function onShop(item, portions) {
    if (!profile) return requestLogin();
    const entries = shopping.entries.filter(entry => entry.id !== item.id);
    entries.push({id: item.id, portions});
    const checked = shoppingItems(entries, recipes).map(product => product.key).filter(key => shopping.checked.includes(key));
    updateShopping({entries, checked}, `Список покупок оновлено: ${item.name}.`);
  }

  const favoriteProps = {favorites, onFavorite, profile};
  let screen;
  if (!view) screen = <Home favoriteProps={favoriteProps} />;
  else if (view === "ingredients") screen = <IngredientPicker {...{selected, favoriteProps}} setSelected={updatePantry} />;
  else if (view === "recipes" && !id) screen = <Catalog {...{filters, setFilters, selected, favoriteProps}} />;
  else if (view === "recipes" && recipe) screen = <RecipeDetail key={recipe.id} {...{recipe, favoriteProps, onShop}}
    savedPortions={shopping.entries.find(entry => entry.id === recipe.id)?.portions} />;
  else if (!profile && privateViews.has(view)) screen = <Forbidden {...{view, requestLogin}} />;
  else if (view === "favorites") screen = <Favorites favoriteProps={favoriteProps} />;
  else if (view === "shopping") screen = <Shopping {...{shopping, updateShopping}} />;
  else if (view === "profile") screen = <Profile {...{profile, onProfile}} />;
  else screen = <><Intro title="Сторінку не знайдено">Можливо, посилання застаріло.</Intro><a className="button" href="#/recipes">До каталогу</a></>;

  return <>
    <a className="skip" href="#main" onClick={event => {event.preventDefault(); main.current.focus();}}>Перейти до вмісту</a>
    <header className="header"><div className="wrap top">
      <a className="brand" href="#/"><span aria-hidden="true">ER</span> EasyRecipe</a>
      <nav aria-label="Основна навігація">{routes.map(([path, title]) =>
        <a key={path} href={`#/${path}`} aria-current={view === path ? (id ? "location" : "page") : undefined}>
          {title}{!profile && privateViews.has(path) && <LockKeyhole size={13} aria-label="Потрібен вхід" />}
        </a>)}</nav>
      <div className="header-actions">
        <ThemeToggle />
        <Button asChild variant="outline"><a href="#/profile" aria-current={view === "profile" ? "page" : undefined}>
          <UserRound aria-hidden="true" />{profile ? "Профіль" : "Увійти"}
        </a></Button>
      </div>
    </div></header>
    <main className="wrap" id="main" ref={main} tabIndex={-1}>{screen}</main>
    <p id="notice" className={notice ? undefined : "sr"} role="status">{notice}</p>
    <footer><div className="wrap">EasyRecipe · Готуйте з того, що вже є</div></footer>
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
