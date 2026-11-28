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
| 1 Passive / 2 Visual | Q1 starts with Team A, Q2 with Team B, and so on, whoever answered before. 15 s per team. Correct = marks. Wrong or time up = passes to the next team and the timer restarts at 15 s. If every team has tried, it shows **Not Answered** and nobody gets marks. |
| 3 Rapid | Choose the team and its theme, then Start. 60 s in total. Correct, wrong or Pass all move to the next question at once (no negative marks). If nobody speaks for 15 s it moves on by itself. The projector shows no right/wrong or marks in this round. Questions are never repeated across teams. |
| 4 Buzzer | The question appears for everyone. Press the team's number key (1 to 8) or click the team button when it buzzes first, then Correct (+marks) or Wrong (−1). A team that got it wrong is locked out for that question; the others can still buzz. Nobody buzzes in 15 s = Not Answered. |

## Keyboard shortcuts (admin)

| Key | Action |
|---|---|
| Enter / → | Next question (or Start / Next team in Rapid) |
| C / W | Correct / Wrong |
| N | Not answered (rounds 1, 2, 4) |
| P | Pass (rapid) |
| 1–8 | Team buzzed (buzzer round) |
| Space | Pause / resume timer |
| R | Show the answer on the projector |
| Ctrl+Z | Undo last action |

## Marks (editable in Settings)

Defaults: Passive 5, Visual 10, Rapid 5 per correct answer, Buzzer +10 / −1. Changes apply to answers given after the change.

## Questions

Add them in **Admin → Questions**, or import a CSV. Columns: `round,theme,question,answer,image`
(round is `passive`, `visual`, `rapid` or `buzzer`; theme is only for rapid.) Use **CSV template** in the app for an example.

- Excel: save as **CSV UTF-8** so Telugu stays correct.
- Picture questions: put the files in the `images` folder (next to `index.html`) and type the file name, e.g. `hexagon.svg`. If you add pictures to the `offline` folder, keep them there when you copy it.

## Telugu text

Questions can be in Telugu. Windows already has a Telugu font (Nirmala UI / Gautami), so it normally just works. For a guaranteed result on any computer, save the free **Noto Sans Telugu** font as `fonts/NotoSansTelugu.woff2` (see `public/fonts/README.txt`). It is picked up automatically. Test your Telugu questions on the real projector laptop before the event.

## Backup and good habits

- Data is saved in the browser of the laptop you use (it survives refresh and restart). Use the **same browser** every time.
- Settings → **Download backup** before the event; **Restore backup** if the browser data is cleared.
- Admin PIN only keeps students out; it is not strong security (everything is in the browser). That is fine for a school event.

## Later (optional)

If you want phones as buzzers or a second device to follow live, a free backend (for example Firebase) can be added. Not needed for the current version.
