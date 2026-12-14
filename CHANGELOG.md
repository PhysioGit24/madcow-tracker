# Changelog

## v0.1.0 (2026-12-14)

First tagged version.

### Workouts

- First-run setup from a 5RM for each main lift, then heavy, light and top-set days in rotation.
- Plate guide for every set that adds plates as the weight climbs, with a haul list for each exercise.
- Warm-ups that never use 1.25 kg plates.
- Passed and Failed buttons for each set, and a back-off set after the Day C top set.
- Weekly progression for Squat, Bench Press and Barbell Row, based on the Day C top set.
- Accessory exercises for each training day, with editable weights or targets.
- Preview of the next session.

### Nutrition and progress

- Daily meal checklist with editable ingredient amounts and running macro totals.
- Body weight log with a trend line.
- Food text API using Nutritionix, with Edamam as a fallback. It has no screen in the app.

### Security

- Listens on localhost by default, and rejects unknown host names and cross-origin callers.
- Refuses to start on a network address without an access token.
- Documented threat model and private vulnerability reporting.

### Project

- Pre-commit checks, CI, CodeQL and weekly Dependabot updates.
- MIT license.

### Known limitations

- Overhead Press and Deadlift do not progress automatically.
- LAN use has no HTTPS.
