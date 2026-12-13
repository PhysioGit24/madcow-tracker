# Madcow 5x5 Tracker

**A workout tracker that does the Madcow 5x5 maths for you, so you can lift instead of calculate.**

- **Problem:** Madcow 5x5 ramps the weight on almost every set and raises it week by week. Done by hand, that means working out percentages, rounding to plates you own, and remembering last week's numbers, all between heavy sets.
- **Who it's for:** lifters running Madcow 5x5 with a 20 kg bar and kg plates.
- **Why it exists:** the app should hold the programme, so the only question left mid-workout is "which plates do I add next?" It runs on your own machine and needs no account.

<!-- TODO(Eshed): add docs/images/workout.png (demo data only) and replace the line below. -->
> `TODO(Eshed)`: screenshot of the Workout tab goes here (see [docs/images](docs/images/README.md)).

## Features

- **Set-by-set plate guide:** shows what to load on each side for every set, and which plates to add as the weight climbs.
- **Haul list:** every plate an exercise needs, so you can collect them before the first set.
- **Planned sessions:** enter a starting 5RM for each main lift, and the app builds the heavy, light and top-set days with their warm-ups.
- **Weekly progression:** hit the Day C top set and Squat, Bench Press and Barbell Row go up the following week; miss it and the weight holds. Overhead Press and Deadlift do not go up automatically yet.
- **Next session preview:** weights and plates for the upcoming workout.
- **Accessory work:** a short list for each training day, with editable weights or targets.
- **Nutrition checklist:** tick off a fixed daily meal plan, adjust ingredient amounts, and see calories and macros against a daily target.
- **Body weight log:** a simple trend line.

The server also has an API that turns text such as "250g beef burger" into macros, using Nutritionix with Edamam as a fallback. It needs your own API keys and has no screen in the app yet.

**Built with:** React, Vite, Tailwind CSS, Express and SQLite.

## Run locally

You need Git and [Node.js](https://nodejs.org/) 22.

```bash
git clone https://github.com/PhysioGit24/madcow-tracker.git
cd madcow-tracker
npm install
npm run dev
```

Open <http://localhost:5173>. Only your own computer can reach it.

Your data is stored in `madcow.db` in the project folder, which Git ignores.

To use the food text API, copy the example settings and fill in your keys:

```bash
cp .env.example server/.env
```

### Use it from your phone (LAN, opt-in)

> **Warning:** there is no sign-in. Anyone on the same network can read and change your data while this is on. Use it only on a network you trust.

Replace `192.0.2.10` with your computer's IP address:

```bash
HOST=0.0.0.0 ALLOWED_HOSTS=192.0.2.10 npm run dev
```

Then open `http://192.0.2.10:5173` on your phone.

## Tests

```bash
npm run lint
npm test
```

Tests use Node's built-in test runner. They cover the plate maths, progression, food parsing, API routes and request guards.

## Security model

The app has no sign-in, so it is built to stay on your machine. By default it listens on localhost only, rejects requests addressed to any other host name, and limits cross-origin access to localhost. Opening it to your network is a deliberate step, described above.

## Docs

- [Product spec](docs/PRD.md): requirements, user experience and build plan
- [Domain and architecture rules](docs/skills.md): the plate and progression rules
- [Development workflow](docs/cicd.md): commit checks and testing rules
- [CLAUDE.md](CLAUDE.md): instructions for AI coding tools

## License

No license has been added yet.
