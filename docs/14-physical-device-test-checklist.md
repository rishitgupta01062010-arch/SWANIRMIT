# SWANIRMIT — Physical device test checklist (build 2026.12.07-5)

> **Status: NOT PERFORMED by the developer.** No iPhone or Android physical device
> was available during this review. Everything below is a checklist for the teacher
> (or the developer, if a device is provided) to run and tick.
>
> Browser emulation in a 390×844 mobile Chromium viewport is **not** physical-device
> testing and must not be described as such. A ticked item here is only evidence
> once it has actually been run on that device.

Release under test: build `2026.12.07-5`, GitHub tag `v1.0.2`,
Production URL `https://kitchencare-ai-de1ceg.freebuff.site`.

Before starting, confirm the live build matches:

```bash
curl -s https://kitchencare-ai-de1ceg.freebuff.site/version.json
```

It must report `"buildId": "2026.12.07-5"`. If it does not, stop: you are testing a
different build.

---

## 0. Pre-flight (both devices)

- [ ] Phone is charged, or on a charger.
- [ ] Mobile data is available (test the app on mobile data, not only Wi-Fi).
- [ ] The URL above opens in the browser without a download or a login prompt.
- [ ] `/version.json` reports build `2026.12.07-5` (see above).
- [ ] No Expo Go app, no developer laptop, and no sign-in are needed. If any of
      these are required, record that as a failure.

## 1. Android Chrome

Do each step and record the result (PASS / FAIL / N/A) and any screenshot or note.

- [ ] **Open URL.** Chrome opens the welcome screen with the SWANIRMIT logo, a
      "Start a wellness check" button, and a "Shared device? Clear saved checks"
      option. No crash, blank page, or "cannot connect".
- [ ] **Start a check.** Tap "Start a wellness check". The first step is the safety
      screen asking for any emergency warning signs (breathing difficulty, chest
      pain, confusion, fainting, blue lips, seizure, inability to keep fluids down,
      rapidly worsening symptoms).
- [ ] **Submit a mild cough.** On the symptom screen choose "Cough" only. Continue
      through timeline (Today), severity (Mild), age (18–64 years), allergies (blank),
      context (pregnancy: No), medication (blank). Tap through to results.
- [ ] **View results.** The result shows Level A comfort guidance with kitchen
      options (e.g. Warm ginger & lemon sipper, Tulsi & ginger warm infusion,
      Honey & lemon warm drink). It does **not** show emergency wording and does
      **not** withhold all preparations.
- [ ] **Use Back.** On the results screen, use the in-app Back control. The
      questionnaire re-opens with the answers pre-filled (the symptom "Cough" is
      still selected) rather than showing a blank questionnaire. If it returns to
      the browser's own back gesture and lands on a blank questionnaire, record a
      failure.
- [ ] **Refresh.** While on the questionnaire (or results), refresh the page. The
      in-progress answers must be preserved. Opening the questionnaire again must
      re-offer the previous answers, not start blank. (This is the behaviour fixed
      in build `2026.12.07-5`.)
- [ ] **Clear history.** From the welcome screen use "Shared device? Clear saved
      checks" → confirm. Confirm the saved checks and any unfinished answers are
      gone, and that the kitchen list and display name (if any) are untouched.

## 2. iPhone Safari

Repeat the same steps in Safari on the iPhone.

- [ ] **Open URL.** Safari opens the welcome screen. No crash or login.
- [ ] **Start a check.** Tap "Start a wellness check"; the safety screen appears.
- [ ] **Submit a mild cough.** Choose "Cough" only, complete the remaining steps,
      reach results.
- [ ] **View results.** Level A comfort guidance with kitchen options; no emergency
      wording and no full withholding.
- [ ] **Use Back.** The in-app Back re-opens the questionnaire with answers
      pre-filled.
- [ ] **Refresh.** Refresh preserves the in-progress answers; reopening the
      questionnaire re-offers them (not blank).
- [ ] **Clear history.** "Shared device? Clear saved checks" clears saved checks
      and unfinished answers only.
- [ ] Optional: add to Home Screen via Share → "Add to Home Screen" and open the
      icon; it should load the same site with no extra login.

Note: iOS Safari is the correct browser for adding a Home Screen icon; Chrome on
iOS cannot do that. This is a bookmark-style icon, not an App Store install.

## 3. One genuine emergency case (both devices)

This confirms the emergency path routes to urgent help and shows **no** kitchen
preparation.

- [ ] Start a new check.
- [ ] On the **safety** screen, select "Seizure" (or "Chest pain or pressure").
- [ ] Continue to the end of the questionnaire with ordinary answers (e.g. mild
      cough).
- [ ] **Expected result:** the result is urgent/emergency guidance, shows "Get
      emergency help now" (or equivalent urgent wording), lists first-aid steps
      (call emergency services / go to an emergency department), and shows
      **zero** kitchen preparation cards.
- [ ] **Negative check:** after that, start a **fresh** check (not the same one)
      with only a mild cough and **no** warning signs. It must **not** inherit the
      previous emergency answer — it should return normal Level A guidance. This
      confirms an emergency answer from one check cannot decide the next.
- [ ] If the device test instead shows a preparation for the emergency case, or
      shows Level A for the emergency case, stop and record it as a critical
      failure.

## 4. What to record

For each device, keep a short table:

| Step | Android Chrome | iPhone Safari |
| --- | --- | --- |
| URL opens without login/laptop | | |
| Mild cough → Level A with options | | |
| Back re-opens answers pre-filled | | |
| Refresh preserves answers | | |
| Clear saved checks works | | |
| Emergency case → urgent, 0 cards | | |
| Fresh check after emergency → Level A | | |

Mark anything not run as **NOT PERFORMED** — never as PASS. Do not present browser
emulation, a desktop browser, or an assumed result as physical-device evidence.

## 5. Limitations to keep in mind

- This checklist tests behaviour on real phones. It is **not** clinical validation
  and does not replace review by a qualified clinician.
- The app does not diagnose, treat, prescribe or replace medical care. Emergency
  wording is guidance to seek help, not a substitute for calling emergency services.
- Test results may vary by phone model, OS version and browser version; note both
  when recording.