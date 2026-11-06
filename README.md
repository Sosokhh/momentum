# Momentum

A private, local-first life dashboard for iPhone (and Android): training, ski-season prep, medications and supplements, habits, work focus, screen-time reduction and trading study. Georgian by default, English optional. No account, no backend, no analytics. Everything is stored on the device.

Built with Expo SDK 58, React Native 0.88, TypeScript, Expo Router, expo-sqlite and expo-notifications.

> Not medical advice. Momentum records what you enter. It never sets, changes or recommends doses, and it never tells you to double a missed dose. Adherence figures only count your own records.

---

## 1. Run it on your iPhone (Expo Go, fastest)

Everything the app uses (SQLite, local notifications with action buttons, the date/time picker, sharing, document picker, biometrics) is bundled in Expo Go, so no native build is needed to try it.

1. Install **Expo Go** from the App Store. It must support SDK 58; the App Store version always tracks the latest SDK.
2. On the Mac:

   ```bash
   cd ~/WebstormProjects/momentum
   npm install
   npx expo start
   ```

3. Scan the QR code with the iPhone camera. The phone and Mac must be on the same Wi-Fi. If they can't reach each other, use `npx expo start --tunnel`.
4. When asked, allow notifications (or later via the setup wizard's last step / Settings).

Expo Go limits:
- **Face ID** is not available inside Expo Go. App lock falls back to the device passcode. A standalone build (below) uses Face ID.
- Data lives inside Expo Go's sandbox for this project. Deleting Expo Go deletes it, so export a backup first (Settings → Export).
- The app is only running while the dev server is reachable for the first load. For day-to-day use, install a standalone build.

## 2. Install it as a real app (needed for app blocking and the Live Activity)

Expo Go can run almost everything, but **app blocking (Screen Time) and the lock-screen / Dynamic Island countdown only work in Momentum's own build**. Apple doesn't give Expo Go access to them. In Expo Go and the browser the Focus timer still works fully and clearly says blocking is unavailable.

The native project is generated from `app.json` (`npx expo prebuild`). It contains five targets:

| Target | Bundle ID | What it is |
| --- | --- | --- |
| Momentum | `com.personal.momentum` | the app |
| ActivityMonitorExtension | `com.personal.momentum.ActivityMonitorExtension` | lets iOS start and **end** blocks on its own, even if Momentum is closed |
| ShieldConfiguration | `com.personal.momentum.ShieldConfiguration` | the Georgian "ფოკუსის დროა" screen shown over a blocked app |
| ShieldAction | `com.personal.momentum.ShieldAction` | what the button on that screen does (closes it) |
| ExpoWidgetsTarget | `com.personal.momentum.ExpoWidgetsTarget` | the Live Activity (lock screen + Dynamic Island countdown) |

All five share the App Group `group.com.personal.momentum`.

### What Apple requires

- **An Apple Developer Program membership ($99/year).** The Family Controls capability isn't offered to free "Personal Team" Apple IDs, as far as I know. If Xcode does let your free team add it, local runs will work.
- **For local builds from Xcode to your own iPhone:** Xcode adds the *Family Controls (Development)* capability automatically. No approval needed.
- **For TestFlight, the App Store or EAS cloud builds:** you must first request the *Family Controls (Distribution)* entitlement from Apple (https://developer.apple.com/contact/request/family-controls-distribution) for **all four** Screen Time bundle IDs above. Approval can take days to weeks. Until then, build from Xcode.
- **Your iPhone** needs Developer Mode on (Settings → Privacy & Security → Developer Mode) and iOS 16.2 or newer for the countdown.

### Steps (one time)

1. Xcode is installed. Point the command-line tools at it:

   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

2. Add your Team ID (Xcode → Settings → Accounts → your team, or developer.apple.com → Membership) to `app.json` under `expo.ios`:

   ```json
   "appleTeamId": "ABCDE12345"
   ```

3. Generate the native project and install pods. CocoaPods needs a UTF-8 locale:

   ```bash
   cd ~/WebstormProjects/momentum
   export LANG=en_US.UTF-8
   npx expo prebuild --platform ios --clean
   ```

4. Plug in the iPhone and run:

   ```bash
   npx expo run:ios --device
   ```

   If signing errors appear, open `ios/Momentum.xcworkspace` in Xcode, select **each of the five targets** → *Signing & Capabilities* → tick *Automatically manage signing* and choose your team, then press ▶︎.

5. In the app: Focus → **App blocking** → *Grant permission* (Face ID/passcode) → create a list → choose apps in Apple's picker → attach it to a preset or pick it when starting a session.

### What to check on the phone

These have **not** been verified on a real iPhone yet:

- [ ] Permission: grant, deny, and revoke (Settings → Screen Time → Apps with Screen Time Access).
- [ ] Start a 15+ minute session with a list → the chosen apps show the Momentum shield.
- [ ] Pause → apps open again; resume → blocked again.
- [ ] End early → unblocked immediately.
- [ ] Let a session finish with Momentum **closed** (swipe it away) → apps unblock at the end time on their own.
- [ ] A recurring schedule blocks and unblocks at its times.
- [ ] "Remove all restrictions" clears everything.
- [ ] The lock screen and Dynamic Island show the countdown, which ticks with the app closed and disappears when the session ends.

Blocks shorter than 15 minutes are never applied. iOS can only end a block by itself after at least 15 minutes, and Momentum won't risk leaving apps blocked.

### Android

`npx expo start` + the Expo Go Android app works for trying it, or `eas build --platform android --profile preview` for an installable APK.

---

## 3. What is implemented

| Area | Status |
| --- | --- |
| Navigation: Home, Training, Meds, Habits, Progress tabs; Focus, Screen time, Learning and Ski prep from the Home tiles; Settings from the gear | ✅ |
| Local persistence (SQLite, synchronous writes, survives restarts) | ✅ tested |
| First-launch wizard (8 steps, skippable, "finish later" banner on Home) | ✅ |
| Dashboard: date, completion ring, next action, doses / activities / habits with done-skip-postpone, focus & screen-time targets, top-3 tasks, 7-day summary, quick-add sheet | ✅ |
| Medication & supplement manager: all fields from the brief, draft → confirm → active, pause / resume / discontinue / delete | ✅ |
| Seeded drafts (Euthyrox, iron, vitamin D, vitamin B, creatine) with **no** dose, time, frequency or start date | ✅ tested |
| Local reminders: daily, specific weekdays, every-N-days; Taken / Snooze / Skip buttons on the notification; snooze length per item; sound on/off | ✅ logic tested; delivery needs a device |
| Dose states: upcoming / now / taken (with actual time, editable) / skipped / snoozed / **not recorded** (never assumed missed) | ✅ tested |
| Schedule history: edits apply from today, past days keep the old schedule; log entries snapshot name + dose | ✅ tested |
| Dose history calendar, per-medication filter, weekly & monthly adherence | ✅ |
| General timing notes (levothyroxine on an empty stomach; iron ≥ 4 h apart) shown as information only, plus a separation warning that never changes anything; toggle in Settings | ✅ |
| Weekly training planner: edit / move / add / one-off activities, duration, optional flag, done / skip / postpone-to-tomorrow | ✅ |
| Workout logger: sets × reps × weight, time, distance, rest, notes, completion, "last time" values (never auto-increased), PRs | ✅ |
| Exercise library (upper, lower, core, balance, mobility, swimming, conditioning, plus your own knee-conditioning list, which starts empty on purpose) | ✅ |
| Ski-season prep: countdown, editable goals by area, result log, trend, progress to target | ✅ |
| Habits: create / edit / archive / delete, targets with +/−, streaks, best streak, weekly %, month calendar, day notes, reminders | ✅ |
| Focus mode: Pomodoro and Deep Work, presets (Deep Work 60, Quick 25, Study 45, Gym 90, Custom), 15–90 min quick picks or custom, task pick/create, counts toward a habit, gentle early-end confirmation, daily and weekly goals, stats (today/week/month, completed vs ended early, best hours, goal streak, milestones, time per task), full history | ✅ logic tested |
| Full-screen focus: animated scenes (ocean, forest, night, sunset), ambient sound (rain, waves, deep noise; generated locally, no downloads) with volume, start/end bell | ✅ checked in browser |
| Lock-screen notification while a session runs (updates on pause/resume/blocking, clears on end) | ✅ logic tested; device not checked |
| App blocking with Apple Screen Time: permission, Apple's app picker, app lists, per-preset lists, recurring schedules, live status, remove-all; restrictions end with the session even if the app is closed | ⚠️ implemented and compiled; **not yet tested on a real iPhone** (needs own build, see §2) |
| Live Activity countdown on the lock screen and Dynamic Island | ⚠️ implemented; **not yet tested on a real iPhone** (needs own build) |
| Top-3 tasks + light day planner (optional time, move to tomorrow) | ✅ |
| 30-day screen-time reduction: editable baseline / goal / start, weekly step-down, manual logging for any past day, reflections, 14-day chart, evening log reminder | ✅ |
| Trading learning: daily goal, study stopwatch or manual minutes, topics & notes, resources, concepts, paper-trading journal; no recommendations | ✅ |
| Progress: 7 / 30 / custom range; workouts per week, strength line chart, swimming, habits, focus, screen time, recorded doses, learning, monthly overview | ✅ |
| My wealth (Home → Tools → Wealth): net worth from assets − debts in GEL/USD/EUR, manual exchange rates, history chart (30 d / 3 m / 6 m / 1 y / all), savings goals with contributions, withdrawals and estimates, income/expense/transfer records, bills and subscriptions, optional monthly review | ✅ calculations tested |
| Settings: language, theme (system / light / dark), app name, notification status & re-request, resync, test notification, app lock, export / import backup, delete all data (double confirm), re-run setup | ✅ |

### Honest limits
- **Screen-time minutes are entered manually.** Momentum can *block* apps through Apple's Screen Time APIs (own build only), but it doesn't read how long you used other apps. Apple doesn't hand that data to apps. The Screen time screen explains where to find the number.
- **"Reminder when I reach my target"** therefore becomes an evening reminder to log the day's total, plus an over/under-target message when you log it.
- **Notification delivery on a real device has not been observed.** No iPhone or simulator was available while building this. The scheduling logic is covered by tests against a mocked notification API (identifiers, triggers, weekday mapping, idempotent resync, snooze, action handling). Use Settings → "Test notification" on the phone to confirm delivery.
- **Notification action buttons** (Taken / Snooze / Skip) open the app to record the action. That's the reliable path in Expo; actions handled fully in the background would need extra native work.
- A reminder for a daily dose you already marked taken *early* is suppressed only while the app is open. If the app is closed, the repeating reminder still fires. The alternative (one-off dated reminders) would stop reminding you if you didn't open the app for a while, so repeating reminders were chosen for reliability.
- Every-N-days schedules, and schedules with a future start or near end date, use dated reminders for the next 14 days. They're refreshed every time the app opens. Open the app at least once every two weeks for those.

## 4. How reminders work

- Reminders are scheduled only for items that are **confirmed, active, have a dose and at least one time, and have reminders on**. Drafts never remind.
- On every relevant change, and each time the app comes to the foreground, the app cancels *its own* scheduled reminders (`med:*`, `habit:*`, `social:*`) and schedules them again from the data. That makes duplicates impossible and recovers from permission changes. Snoozes (`snooze:*`) and the focus timer (`focus:end`) are left alone.
- iOS keeps scheduled local notifications across device restarts. Android's expo-notifications re-registers them after boot.
- iOS allows 64 pending local notifications per app. Repeating daily/weekly triggers count once each, and the app caps itself at 60.

## 5. My wealth: how the numbers work

Everything is entered by you. The app is never connected to a bank and never downloads anything.

- **Amounts** are stored in tetri/cents (whole numbers), so there are no rounding errors.
- **Account balance on a date** = the latest balance you entered on or before that date + income, expenses and transfers recorded on that account after it. A newer manual balance always replaces what came before, so you never count the same money twice.
- **Net worth** = sum of asset balances − sum of debt balances, converted to the display currency.
- **Exchange rates** are only the ones you enter (₾ per 1 USD/EUR). A conversion uses the latest rate dated on or before the day being shown, and the screen states the rate and its date. With no rate, the total is shown per currency and nothing is converted. The history chart can fall back to your *earliest* rate for days before it, marked "(later rate)".
- **Transfers** between your own accounts take money from one account and add it to another (with the received amount you enter when the currencies differ). They are not income or expense, so they don't change net worth or the savings rate. Paying a credit card is a transfer from the bank account to the card: assets and debt both go down.
- **History** is built from the dated balances you enter, which are never overwritten. Each chart point is the net worth from the balances known on that day.
- **Savings goals** are an allocation: money set aside for a goal stays in its account and in net worth. Saved = contributions − withdrawals. Remaining = target − saved. Needed per month = remaining ÷ months until the target date (rounded up). The projected date = today + remaining ÷ your planned monthly amount. No interest or returns are assumed.
- **Change since last month** = net worth now − net worth at the end of last month, computed from balances known then.
- **Savings rate** for a month = (income − expenses) ÷ income, from your income/expense records only. It's shown only when that month has income.
- **Bills**: "Paid" records an expense and moves the next due date. "Per month" converts weekly (× 52 ÷ 12) and yearly (÷ 12) bills.
- **Monthly review** appears on the Wealth screen in the last 3 days of a month and the first 5 of the next. Saving it records the net worth, the rates used and any accounts with balances older than 31 days or missing rates. If there are any, the button says "Save with limitations" and the review is marked that way.

All finance records are part of the normal backup file (`accounts`, `balances`, `txns`, `fxRates`, `goals`, `goalEntries`, `bills`, `reviews`). Older backups without them still import.

## 6. Data and backup

- Storage: one SQLite database (`momentum.db`) with a `docs(col, id, data, updated_at)` table and a `meta(key, value)` table (`settings`, `schemaVersion`).
- Nothing leaves the device unless you export a backup yourself.
- **Backup format** (Settings → Export, a `.json` file shared through the iOS share sheet):

  ```json
  {
    "format": "momentum-backup",
    "version": 1,
    "schemaVersion": 1,
    "exportedAt": "2026-10-27T09:00:00.000Z",
    "settings": { "language": "ka", "theme": "system", "focusGoalMin": 120, "...": "..." },
    "collections": {
      "meds": [ { "id": "…", "name": "…", "dose": "…", "unit": "…", "times": ["07:00"], "schedules": [ { "from": "2026-10-27", "fromTime": "08:12", "off": false, "times": ["07:00"], "frequency": "daily", "weekdays": [], "intervalDays": 1 } ], "...": "…" } ],
      "doseLogs": [ { "id": "medId|2026-10-27|07:00", "status": "taken", "takenAt": 1793000000000, "medName": "…", "dose": "…", "unit": "…", "...": "…" } ],
      "activities": [], "activityLogs": [], "workouts": [], "exercises": [],
      "habits": [], "habitLogs": [], "focusSessions": [], "tasks": [],
      "socialLogs": [], "learnSessions": [], "resources": [], "concepts": [],
      "trades": [], "skiGoals": [], "skiEntries": [],
      "accounts": [], "balances": [], "txns": [], "fxRates": [], "goals": [], "goalEntries": [], "bills": [], "reviews": []
    }
  }
  ```

  Dates are local `YYYY-MM-DD`, times `HH:mm` (24 h), instants are epoch milliseconds. Import validates the format and replaces all current data after a confirmation.
- Delete all data: Settings → Delete all data (two confirmations). The app returns to the setup wizard with fresh drafts.

## 7. Project layout

```
src/app/              screens (Expo Router)
  (tabs)/             index (Home), training, meds, habits, progress
  med/[id], med/history, activity/[id], workout/[id], exercise/library, exercise/[id], habit/[id]
  focus, social, trading, ski, settings, onboarding
  wealth/             index, account/[id], goal/[id], money, bills, rates, review
src/components/       ui kit (ui.tsx), charts (svg), rows, exercise picker, lock gate
src/lib/
  db.ts               SQLite persistence (db.web.ts: localStorage shim used only for browser previews)
  store.ts            zustand store, hydration, first-launch seed
  meds.ts             schedules, versions, dose states, adherence, guidance
  notifications.ts    permission, idempotent sync, snooze, action handling
  domain.ts           training, habits, social program, helpers
  finance.ts          net worth, rates, transfers, goals, bills, monthly review
  focus.ts            timestamp-based focus timer
  backup.ts           export / import
  i18n/               ka.ts (default), en.ts
tests/                logic + restart tests with native-module mocks
```

To rename the app: change `appName` in Settings (shown in the lock screen and About), and `expo.name` in `app.json` for the home-screen label.

## 8. Development

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # expo lint
npm test              # 17 logic tests, an app-restart test, 11 finance tests
npx expo-doctor       # dependency / config check
```
