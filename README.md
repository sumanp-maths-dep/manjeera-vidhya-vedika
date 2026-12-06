# Quiz Competition (React, no backend, no cost)

A quiz competition app for school events. Runs entirely in the browser: no server, no database, no internet needed during the event.

## Two ways to run it

**A. Just open it (no install).** Open `offline/index.html` in Chrome or Edge. Copy the whole `offline` folder to a pen drive to carry it to the school.

**B. Developer way (to change the code).** Needs Node.js 18+ and internet once:

```
npm install
npm run dev            # development
npm run build          # normal website build -> dist/ (host free on GitHub Pages / Netlify)
npm run build:offline  # rebuilds the double-click folder -> offline/
npm test               # checks the game rules
```

## Event setup (one laptop + projector)

1. Open the app, choose **Admin**, PIN `1234` (change it in Settings).
2. **Teams** tab: add up to 8 teams, edit names, type up to 5 members each.
3. **Questions** tab: edit or import the questions (samples are included).
4. Click **Open projector screen**. A second window opens. Drag it onto the projector and press **F** for full screen. Keep the admin window visible on the laptop screen (timers can slow down if it is minimised).
5. **Run the quiz** tab: pick a round and go.

The projector window is the **Guest** mode: view only, no controls.

## How each round works

| Round | Flow |
|---|---|
| 1 Pass / 2 Visual | A round intro slide appears first. Teams take turns choosing an unused question number from the projector board. A correct team-choice answer earns its editable full marks (default 10) within its editable timer (15 s). Pass or timeout gives the next team one chance for the editable passed-question marks (default 5) and timer (10 s). The projector shows the scoreboard when every question has been used, or the quiz master can finish the round early. |
| 3 Rapid | A round intro slide appears first. Choose a team and theme, then Start. 60 s in total. Correct, wrong or Pass all move to the next question at once (no negative marks). If nobody speaks for 15 s it moves on by itself. Every team can choose every theme; question progress is tracked separately per team. The projector shows no right/wrong or marks during the turn. |
| 4 Buzzer | The question appears for everyone. Press the team's number key (1 to 8) or click the team button when it buzzes first, then Correct (+marks) or Wrong (−1). A team that got it wrong is locked out for that question; the others can still buzz. Nobody buzzes in 15 s = Not Answered. |

## Keyboard shortcuts (admin)

| Key | Action |
|---|---|
| Enter / → | Next question in Buzzer, or Start / Next team in Rapid. Pass and Visual questions are selected from the number board. |
| C / W | Correct / Wrong |
| N | Not answered (rounds 1, 2, 4) |
| P | Pass current question (Pass, Visual or Rapid) |
| 1–8 | Team buzzed (buzzer round) |
| Space | Pause / resume timer |
| R | Show the answer on the projector |
| Ctrl+Z | Undo last action |

## Marks (editable in Settings)

Defaults: Pass choice 10 / passed question 5; Visual choice 10 / passed question 5; Rapid 5 per correct answer; Buzzer +10 / −1. Pass and Visual marks and timers are editable separately in Settings.

## Questions

Add them in **Admin → Questions**, or import a CSV. Questions are categorized by round and subject; the editor supports text and image-based questions. Use **CSV template** in the app for the current column format.

- Excel: save as **CSV UTF-8** so Telugu stays correct.
- Picture questions: put the files in the `images` folder (next to `index.html`) and type the file name, e.g. `hexagon.svg`. If you add pictures to the `offline` folder, keep them there when you copy it.

## Telugu text

Questions can be in Telugu. Windows already has a Telugu font (Nirmala UI / Gautami), so it normally just works. For a guaranteed result on any computer, save the free **Noto Sans Telugu** font as `fonts/NotoSansTelugu.woff2` (see `public/fonts/README.txt`). It is picked up automatically. Test your Telugu questions on the real projector laptop before the event.

## Backup and good habits

- With Firebase configured, question and event data are shared across teacher/admin and guest/projector devices. Teachers sign in with accounts created by the Firebase project administrator.
- Without Firebase configuration, data stays in the current browser and does not sync between devices.
- For full Firebase configuration, role provisioning, and GitHub Pages variables, see [Firebase setup](./FIREBASE_SETUP.md).

## Firebase and question planning

The default competition plan uses 132 Pass/Visual/Buzzer questions. Rapid supports up to 15 questions per team per subject; with five teams and no repeats this adds up to 450 questions, for 582 total. Counts are editable per round and subject in Settings. Firebase Storage billing requirements and setup steps are documented in [Firebase setup](./FIREBASE_SETUP.md).
