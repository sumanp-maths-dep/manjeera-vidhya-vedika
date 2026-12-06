# Firebase setup

This app can keep using browser-local storage until Firebase is configured. Once configured, teachers share one Firestore question bank and the projector/guest view receives published questions and competition updates in real time.

## 1. Create and configure the Firebase project

1. Create a Firebase project and register a **Web app** in Project settings.
2. Enable **Authentication → Sign-in method → Email/Password**. There is no public sign-up form; create teacher accounts yourself in the Firebase Console.
3. Create a Cloud Firestore database and a Cloud Storage bucket.
4. Publish this repository's `firestore.rules` and `storage.rules` in the Firebase Console (Firestore → Rules; Storage → Rules). Do not leave test-mode rules enabled.
5. In Authentication → Users, create the quiz administrator and teacher accounts. For each account, copy its UID and create `users/{UID}` in Firestore with a string field `role` set to `admin` or `teacher`. Role documents are intentionally not writable by browser clients.

## 2. Configure local development

Copy `.env.example` to `.env.local` and fill in the Web app config values from Project settings → Your apps → SDK setup and configuration. Keep `.env.local` out of Git. Restart `npm run dev` after changing it.

The Web app config (including its API key) is a client identifier, not a server secret. Never put a Firebase service-account JSON/private key in this frontend repository. Access control comes from Authentication and the deployed database/storage rules.

## 3. Configure GitHub Pages

In GitHub → repository **Settings → Secrets and variables → Actions → Variables**, add `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, and `VITE_FIREBASE_APP_ID`. The existing Pages workflow injects these at build time. Set `VITE_BASE_PATH` to `/` for a custom domain, or `/zphs_ppt_quiz/` for the repository subpath. Re-run the workflow after adding variables.

Add the deployed Pages origin (and any custom domain) to Firebase Authentication → Settings → Authorized domains. Firebase Storage currently requires the project to use the Blaze pay-as-you-go plan; set a billing budget/alert and review usage before the event.

## Roles and data

- **Admin:** run and control the competition, manage teams/settings, and manage all questions.
- **Teacher:** sign in and add/edit/delete questions they authored. The admin can edit or remove any question.
- **Guest/projector:** no login; can read the live event and published question text/images, but cannot read private answers. The answer is added to the live event only when the admin reveals it.
- Question records live in `questions`; answers are separated into `questionAnswers`; event state is in `events/current`; role assignments are in `users/{uid}`; images are uploaded to Storage.

Teachers can select Text or Image, one of Telugu, Hindi, English, Maths, Science, or Social, and enter the question and answer. Image questions also accept an image file. Images are limited to 8 MiB and common image formats by the Storage rules.

## Question counts

Defaults are 10 Pass + 10 Visual questions per subject (60 each), 2 Buzzer questions per subject (12), and 15 Rapid questions per team per subject. For five teams, if every team selects the same theme and Rapid questions do not repeat, the complete pool is **450 Rapid + 132 other-round = 582 questions**. Each round/subject target and the maximum team count are editable in Settings. The app can run with fewer questions than the recommended target; the Questions page shows coverage.

If Firebase is not configured, the app intentionally falls back to local browser mode (PIN `1234`); local changes do not sync to other devices. Do not use that fallback for a shared event.
