# Abeba Hisab (byTaza)

Offline-first sales and stock records for a flower shop with a shower service (Android, Expo).

## Setup
1. Push to GitHub. "Build APK" runs and publishes `abeba-hisab.apk` under the `apk-latest` release.
2. Online backup: create a Firebase project; enable Authentication > Email/Password and add one user;
   create a Firestore database; publish `firestore.rules`; put the Web API key and project ID in `config.json`.
   In the app: Manage > Settings > Sign in.
3. Automatic updates: create an Expo project, put its ID in `config.json` (`easProjectId`),
   add the repository secret `EXPO_TOKEN`, then install a freshly built APK once.

Native changes (new package, `app.json`) need `version` in `app.json` raised and a new APK.

## Check
`npm test` and `npm run typecheck`
