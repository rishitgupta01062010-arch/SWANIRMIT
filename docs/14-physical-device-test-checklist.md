# SWANIRMIT — Physical device test checklist (build 2026.12.19-2)

> **Status: NOT PERFORMED on any physical phone.** No iPhone or Android phone was
> available. Every item below is **NOT PERFORMED** and must stay that way until
> someone runs it on that real device and records the result.
>
> Browser automation in headless Chrome (including 320 and 390 px viewports) is
> **not** physical-device testing and must not be described as such.

Release under test:

- Build: `2026.12.19-2` (app version `1.1.1`)
- Staging preview URL: `https://kitchencare-ai-de1ceg-preview.freebuff.site`
- Production URL (only after the owner approves promotion):
  `https://kitchencare-ai-de1ceg.freebuff.site`
- Email on preview: registration and password reset need the Resend secrets
  (`RESEND_API_KEY`, `EMAIL_FROM`) in the preview environment. If those are not
  set yet, the preview shows the clear "email verification is not configured"
  message. In that case, record the account email steps as **BLOCKED**, not PASS.

Before starting, confirm which build the device is loading:

```bash
curl -s https://kitchencare-ai-de1ceg-preview.freebuff.site/version.json
```

It must report `"buildId": "2026.12.19-2"`. If not, stop: the device is testing a
different build. Also confirm `curl -s https://kitchencare-ai-de1ceg-preview.freebuff.site/api/dev/state`
returns 404 (local test helpers must be off on the preview).

Record for each item: **PASS / FAIL / BLOCKED / NOT PERFORMED**, with a short note,
phone model, OS version and browser version. Never mark an item PASS without
running it.

---

## 0. Pre-flight (both devices)

- [ ] Phone is charged or on a charger.
- [ ] Mobile data is available; test on mobile data, not only Wi-Fi.
- [ ] The preview URL opens in the browser with no download, no app install and
      no developer laptop needed.
- [ ] `/version.json` reports build `2026.12.19-2` (see above).
- [ ] `/api/dev/state` returns 404 on the public site.

## 1. Android Chrome (real phone)

### Layout and touch
- [ ] **Open URL.** Welcome screen shows the SWANIRMIT logo, "Start a wellness
      check" and "Shared device? Clear saved checks". No crash, blank page or
      connection error.
- [ ] **No sideways scroll.** On welcome, home, questionnaire, results, history,
      profile, account and ingredient pages, the page does not scroll sideways
      and no button text is cut off.
- [ ] **Tap targets.** Buttons and bottom controls are easy to tap; the keyboard
      does not cover the email or password fields.
- [ ] **Rotation / small screen.** Rotate the phone or use a small-screen phone;
      content stays readable and reachable.

### Wellness journeys (safety rules unchanged)
- [ ] **Mild cough.** Start a check → no warning signs → Cough → Today → Mild →
      18–64 years → no allergies/context/medication → results show Level A
      comfort guidance with kitchen options and **no** emergency heading.
- [ ] **Back button.** From results, in-app Back re-opens the questionnaire with
      "Cough" still selected.
- [ ] **Refresh.** Reload the results page; the result stays, history has exactly
      one record for that check, and no duplicate appears.
- [ ] **Seizure.** New check → select "Seizure" on the safety screen → finish.
      Result is emergency guidance with first-aid steps and **zero** kitchen
      preparation cards.
- [ ] **Fresh check after emergency.** Return home and start a new check with
      only mild cough and no warning signs. It must return Level A and must not
      inherit "Seizure".
- [ ] **Ask SWANIRMIT.** On a preparation page, ask "chest pain and cannot
      breathe" → refusal and emergency guidance. Ask "how much water do I need?"
      → local rule-based answer (e.g. 240 ml). The device airplane-mode test is
      below; the assistant must never call an external AI.

### Accounts and sessions
- [ ] **Register.** Create an account with a real inbox. A clear message appears;
      no error about the server, and the verification email arrives.
- [ ] **Verify link.** Open the email link on the phone. It opens the preview site
      and shows "Your email is verified". The link must work only once.
- [ ] **Log in.** Log in; the app shows "How are you feeling?". Close the browser
      and reopen the site; the session is still signed in (cookie persists).
- [ ] **Saved check.** Do a mild check while signed in; it appears in History.
      Log in from a second browser or phone with the same account; the same
      history shows there.
- [ ] **Log out.** Log out from Profile. Profile shows "Optional account" and the
      account email is gone. Browser back must not show old account data.
- [ ] **Expired session.** Wait for the server-side session to expire (or ask the
      developer to expire it). The next account action shows the signed-out view
      and does not leave the old account email on screen.
- [ ] **Password reset.** Log out → Forgot password → open the email link on the
      phone → choose a new password → log in with the new password.
- [ ] **Delete account.** Profile → Delete my account and all data → enter the
      password → confirm. Login with that account now fails.
- [ ] **Second account.** Log in with a different account on the same phone.
      History and kitchen list are empty of the first account's data.

### PWA, cache and CSP
- [ ] **Install.** Chrome menu → "Add to Home screen" / "Install app". The icon
      and name SWANIRMIT appear. Open the installed app; it loads the site.
- [ ] **Offline page.** Turn on airplane mode and open a page or reload. The
      static "You are offline" notice appears. It must not show a saved
      signed-in page or the account email.
- [ ] **Back online.** Turn off airplane mode and tap "Try again"; the app loads.
- [ ] **No console CSP errors.** If a remote debugging session is available
      (`chrome://inspect`), the console must show no "Content Security Policy"
      or "Refused to" errors while loading, logging in and using a check. If no
      debugging is possible, record this item as NOT PERFORMED.

## 2. iPhone Safari (real phone)

Repeat the same checks in Safari on the iPhone and record PASS / FAIL / BLOCKED /
NOT PERFORMED for each:

### Layout and touch
- [ ] **Open URL** in Safari; welcome screen renders; no crash or login prompt.
- [ ] **Safe areas.** Content is not hidden behind the notch, Dynamic Island or
      the home indicator; sticky bottom controls are reachable.
- [ ] **No sideways scroll** and **tap targets** work on every main page
      (welcome, home, questionnaire, results, history, profile, account, recipe).
- [ ] **Keyboard.** The on-screen keyboard does not cover the email, password or
      display-name fields on the account screen.

### Wellness journeys
- [ ] Mild cough → Level A with kitchen options, no emergency heading.
- [ ] In-app Back re-opens answers pre-filled.
- [ ] Refresh keeps the result and does not duplicate history.
- [ ] Seizure / chest pain → emergency guidance, zero preparation cards.
- [ ] Fresh mild cough after an emergency check → Level A (no stale sign).
- [ ] Ask SWANIRMIT refuses the emergency question and answers a recipe question
      locally.

### Accounts and sessions
- [ ] Register → verification email arrives and the link opens in Safari.
- [ ] Log in works; session persists after closing and reopening Safari.
- [ ] Saved check appears in History and after a page refresh.
- [ ] **Private browsing test.** In a Private tab (or after clearing site data),
      logging out or closing the tab leaves no signed-in view. Account pages are
      not available without logging in.
- [ ] Password reset works with the email link.
- [ ] Delete account removes the account; login fails afterwards.
- [ ] A second account on the same phone cannot see the first account's data.

### PWA, cache and CSP
- [ ] **Add to Home Screen** via Share → "Add to Home Screen". The icon opens the
      site. This is a home-screen shortcut, not an App Store install.
- [ ] **Offline.** Airplane mode → open the home-screen icon or reload. The static
      "You are offline" notice appears, with no account data.
- [ ] **Back online** works after airplane mode is turned off.
- [ ] **CSP errors** (only if a Mac Web Inspector is attached): none. Otherwise
      record NOT PERFORMED.

## 3. Notes specific to this build

- The service worker (`/sw.js`) is version `swanirmit-v3`. It caches only
  `/offline.html`, `/manifest.webmanifest`, `/icon.png` and hashed build assets.
  It never stores `/api` responses, `/version.json` or any page HTML. If an old
  installed copy still shows an old cache, use Profile → "Refresh app assets".
- The offline notice is stored as a rebuilt, non-redirected copy. Cloudflare
  Assets redirects `/offline.html` to `/offline`, and browsers reject a page
  navigation served with a redirected response. The Worker now serves
  `/offline.html` (and other `.html` addresses) directly with 200.
- The automated local Chrome test `scripts/offline-tests.mjs` stops the Worker
  after the app loads and checks the offline notice, API failure and cache
  contents. It passed 8 of 8 checks on desktop Chrome (2026-12-20). It does
  **not** replace the phone rows below; those stay NOT PERFORMED until a real
  phone is used, including the home-screen (PWA) mode.
- Sessions use an HttpOnly cookie with a 30-day limit and `Secure` on HTTPS.
  iPhone Safari and Android Chrome keep this cookie across restarts. Clearing
  site data or using Private mode removes it.
- The page CSP allows scripts only from the site itself and from exact SHA-256
  hashes of the page's inline scripts. It does not allow `unsafe-inline` or
  `unsafe-eval` for scripts. Inline styles are allowed because React Native Web
  needs style attributes.
- Email links require the preview email secrets. Without them, email steps are
  BLOCKED, not failed app logic.

## 4. Results table (fill in only after running)

| Area | Android Chrome | iPhone Safari |
| --- | --- | --- |
| URL opens without install or login | NOT PERFORMED | NOT PERFORMED |
| No sideways scroll / usable touch targets | NOT PERFORMED | NOT PERFORMED |
| Mild cough → Level A with options | NOT PERFORMED | NOT PERFORMED |
| Back re-opens answers pre-filled | NOT PERFORMED | NOT PERFORMED |
| Refresh keeps result, no duplicate history | NOT PERFORMED | NOT PERFORMED |
| Emergency sign → urgent, 0 preparation cards | NOT PERFORMED | NOT PERFORMED |
| Fresh check after emergency → Level A | NOT PERFORMED | NOT PERFORMED |
| Ask SWANIRMIT local answer and refusal | NOT PERFORMED | NOT PERFORMED |
| Register + email verification | NOT PERFORMED | NOT PERFORMED |
| Login, persistence, logout | NOT PERFORMED | NOT PERFORMED |
| Expired session clears signed-in view | NOT PERFORMED | NOT PERFORMED |
| Password reset | NOT PERFORMED | NOT PERFORMED |
| Delete account | NOT PERFORMED | NOT PERFORMED |
| Second account isolation | NOT PERFORMED | NOT PERFORMED |
| Install / Add to Home Screen | NOT PERFORMED | NOT PERFORMED |
| Offline page, no account data | NOT PERFORMED | NOT PERFORMED |
| No CSP errors in console (if debugger available) | NOT PERFORMED | NOT PERFORMED |

## 5. Limitations

- This checklist tests behaviour on real phones. It is **not** clinical
  validation and does not replace review by a qualified clinician.
- The app does not diagnose, treat, prescribe or replace medical care.
- Results can vary by phone model, OS version and browser version; record both.
- The automated offline run uses a stopped local Worker on desktop Chrome.
  It does not prove iOS Safari offline behaviour, home-screen (PWA) mode, or
  real mobile network loss.
- Staff must not present automated Chrome runs, emulators or assumptions as
  physical-device evidence.
