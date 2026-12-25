# 🌏 World Kitchen

**Live app: https://acosmiccake.github.io/world-kitchen/**

A planner built around your schedule. You add your classes, work and commute once, and it plans when to train, eat, cook, shop and stretch. Underneath are 73 traditional recipes from 26 countries, a guide to 128 ingredients, a personalised training program and a stretching library. It works offline and can be installed as an app.

## How it's organised
Four tabs, all reading and changing the same plan and the same kitchen:
- **Today:** what to do now or next, with one button to start or finish it, plus Move and Skip. Below are the things you haven't ticked yet, the rest of the day, calories, protein and water, cooked food to eat soon, and tomorrow's cooking and training.
- **Week:** the next 7 days of classes, meals, cooking and workouts. Tap anything to change, move, swap or remove it. Re-planning keeps what you've done, changed or added yourself, and uses up food you've already cooked.
- **Shop:** *To buy* is the grocery list for the plan. Ticking an item puts it in *My kitchen*, which also holds your cooked portions with eat-by dates.
- **Explore:** one search over recipes, ingredients, exercises and stretches.

The **You** button holds everything the plan is built from (body and goal, schedule, food preferences, training) and how it's going (progress, journal, cooking skills), plus the science and your backup.

How the parts connect:
- Finish cooking: ingredients leave the kitchen, and the portions go to the fridge or freezer.
- Tick a meal: a portion is used and its calories count.
- Finish a workout: it's logged, and you're back on Today with what comes next.
- Your day ends at your bedtime, not at midnight.
- Most changes can be undone from the message at the bottom.

First time? A 4-step setup (you, goal, week, plan) takes about 3 minutes. Links and data from earlier versions still work: old data is converted once, and a copy from before is kept under **You → Backup and app**.

## Run it
- **Best:** double-click **`start.cmd`**. It opens http://localhost:5173 in your browser (it needs [Node.js](https://nodejs.org)). Keep the black window open while you use the app, and close it to stop.
  - After the first visit the app works **offline**. **You → Backup and app** shows when offline mode is ready.
  - In Chrome or Edge, use **You → Backup and app → Install the app** to get World Kitchen as its own app with a desktop/Start-menu icon.
- **Quick look:** double-clicking `index.html` also works, but without offline mode or installing.

## On your phone
Phones only allow offline/installable web apps from **https** addresses. To put it on your phone:
1. It is already hosted at https://acosmiccake.github.io/world-kitchen/ (GitHub Pages, from the `main` branch). Every `git push` updates it within a minute or two.
2. Open the https link on your phone. On iPhone, tap Share → **Add to Home Screen**. On Android, tap ⋮ → **Install app**.
3. Move your data across: on the computer go to **You → Backup and app → Save a backup**, then restore it in the same place on the phone.

## Ingredient guide
**Explore → Ingredients** covers 128 key ingredients. Each one has its history, taste, how to use it, buying and storing tips, substitutes, a photo, a short Wikipedia summary, and the recipes that use it. Tap an underlined ingredient inside any recipe to open it. Photos and summaries load from Wikipedia and Wikimedia Commons with credit (CC BY-SA), and they are saved for offline use after the first view.

## How the numbers work
- **Calories:** Mifflin–St Jeor for your body and daily activity, plus your goal, plus what each day's workout, cardio and active commute burn. If you set your own number, it's used as is.
- **Schedule:** training goes in the late afternoon where possible, never in the last hour before bed. Meals come every 3 to 4 hours around your classes, packed when you're away. Bigger cooks go on your freest days.
- **Cost:** estimated from typical prices. Set your currency, price level, budget and own prices at the bottom of **Shop**.
- **Training:** 109 exercises and 32 stretches. The program fits your age, body, experience, goal, equipment, injuries and schedule. Workout mode gives targets, suggested weights and a rest timer, and survives a reload.
- **Science:** every number is listed with its source under **You → The science**.
- These are estimates, not medical or dietary advice. If you have a health condition, check with a professional.

## Files
- `data/recipes.js`: the recipe database. The format is documented at the top of the file, so adding a recipe means copying an existing entry.
- `data/extra-recipes.js`: 25 researched recipes. Each was cross-checked against 2–3 real recipe pages from the dish's country, listed with links in the app.
- `data/ingredients.js`: the ingredient guide.
- `data/nutrition.js`, `data/prices.js`: nutrition values and typical prices per ingredient, used for the estimates, plus the shake recipes.
- `data/workouts.js`: exercises, training programs and training basics.
- `data/workouts-extra.js`: more exercises, the stretching library and routines, and the research on stretching and training times.
- `data/sources.js`: authentic local sources per country, the cooking skills, and the flag for each country.
- `js/core.js`: helpers, nutrition, cost, ingredient matching. `js/food.js`: ingredient guide and skills. `js/training.js`: program, workout and stretch modes, progress. `js/planner.js`: targets, schedule and the 7-day planner. `js/state.js`: the plan and kitchen, and conversion of old data. `js/ui.js`: rows, sheets, cook mode. `js/screens.js`: the screens and startup.
- `sw.js`: the offline cache. **When you change any app file, bump `VERSION` in this file** so installed copies update. The app then shows "Update ready".
- `manifest.webmanifest`, `icons/`: app name and icons for installing. Run `node tools/make-icons.js` to regenerate the icons.
- `tools/serve.js`: a tiny local server with no dependencies.
- `IDEAS.md`: brainstorm and roadmap.

## Your data
Everything is stored only in your browser on this device (localStorage), and nothing is sent anywhere. Use **You → Backup and app** to save it or move it to another device.

## About the recipes
**Researched recipes (25, marked 📚 sourced):** for each dish, 2–3 recipe pages from the dish's country were read, mostly in the local language (Vietnamese, Japanese, Thai, Turkish, Persian, Hungarian…). The recipe was then written in our own words from what those pages agree on. Each recipe shows its source links and a note on what was cross-checked.

**Original 38 recipes:** these are written up from traditional home-cooking methods for each dish. They are not copied from any website. Each recipe links to a site search for its **native dish name** (e.g. 親子丼, phở bò, ผัดกะเพรา) on recipe sites from that country, so you can check how local home cooks make it.
