# Madcow 5x5 Tracker

[![CI](https://github.com/PhysioGit24/madcow-tracker/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PhysioGit24/madcow-tracker/actions/workflows/ci.yml)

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

> **Warning:** there are no user accounts. An access token is the only thing protecting your data from others on the network, and it travels over plain HTTP. Use this only on a network you trust.

Replace `192.0.2.10` with your computer's IP address:

```bash
export ACCESS_TOKEN="$(openssl rand -hex 32)"
echo "$ACCESS_TOKEN"
HOST=0.0.0.0 ALLOWED_HOSTS=192.0.2.10 npm run dev
```

Open `http://192.0.2.10:5173` on your phone and enter the token once. Without `ACCESS_TOKEN`, the app refuses to start on a network address.

## Tests

```bash
npm run lint
npm test
```

Tests use Node's built-in test runner. They cover the plate maths, progression, food parsing, API routes and request guards.

## Security model

| | |
|---|---|
| **Data held** | Workout history, body weight and food log, in an unencrypted SQLite file on your computer. Food API keys, if you add them, are in `server/.env`. |
| **Who can reach it** | By default, only programs and people on the same computer. Other devices on your network can reach it only if you opt in. |

**What's in place**

- The client and server listen on localhost by default.
- Requests addressed to an unknown host name are rejected. This blocks DNS rebinding, where a malicious website tries to reach a local app through your browser.
- Cross-origin browser access is limited to localhost and hosts you allow.
- LAN use requires an access token. The app refuses to start without one, every API request must carry it, and it is compared in constant time.
- SQL queries are parameterised, and request bodies are capped at 64 KB.

**Out of scope**

- Other users or malware on the same computer, which can read the database file directly.
- Someone capturing traffic on your network: LAN mode has no HTTPS, so the token and your data are readable in transit.
- Separate user accounts, rate limiting, and exposure to the internet. Do not port-forward this app.
- Nutritionix and Edamam: text sent to the food API goes to them.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Docs

- [Product spec](docs/PRD.md): requirements, user experience and build plan
- [Domain and architecture rules](docs/skills.md): the plate and progression rules
- [Development workflow](docs/cicd.md): commit checks and testing rules
- [Changelog](CHANGELOG.md): what is in each version
- [CLAUDE.md](CLAUDE.md): instructions for AI coding tools

## License

[MIT](LICENSE)
