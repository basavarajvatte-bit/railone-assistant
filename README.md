# RailOne AI Railway Assistant (Android)

An AI railway travel assistant for your own phone. You type or paste one Hindi / Hinglish /
English sentence, and the agent does everything that is legally allowed, then hands the rest
to you with the whole booking draft ready.

**Download the APK:** open the latest release under *Releases* on this repository.

## What it does

1. Understands `kal subah Bangalore se Chennai, sleeper, do log, window seat`
2. Resolves stations, date, class, quota and passenger count
3. Searches trains, compares fare and duration, checks availability, recommends one
4. Loads your saved passengers, validates them, sets berth preference
5. Builds the full booking draft and the exact payable amount
6. Asks for your explicit authorisation, then hands you to the official channel
7. Takes the PNR back, verifies it, saves the ticket and the history entry

## What it refuses, on purpose

Filling and submitting the form inside RailOne / IRCTC, CAPTCHA, OTP, bank authentication and
payment are **not** automated. IRCTC's terms of use prohibit automation and scripting software,
and its agent rules ban the "Tatkal robot", saving the booking form, and opening the Tatkal form
before the permitted time. Automating those steps risks deactivation and ticket cancellation
without refund. The app shows this table on screen (tap "What the agent automates").

## Build

The APK is built by GitHub Actions on every push to `main`
(`.github/workflows/android.yml`) and published as a release asset. Nothing needs to be
installed locally.

To build by hand: JDK 17, Android SDK 34, then `gradle :app:assembleDebug`.

## Layout

```
app/src/main/assets/index.html     the whole UI (no framework, no network)
app/src/main/assets/agent.js       agent core: parser, sample provider, state machine, storage
app/src/main/java/.../MainActivity.kt   WebView shell, ~60 lines
```

The same `agent.js` runs in a browser and in Node, so the logic is testable without Android:

```bash
node -e "const R=require('./app/src/main/assets/agent.js'); console.log(R.start('kal Bangalore se Chennai, sleeper, do log').state.state)"
```

## Data

This build ships a **sample provider**: trains, fares, availability and PNR checks are generated
deterministically on the device. No real ticket is booked and no money moves. To go live,
implement the provider interface in `agent.js` (`trainsBetween`, `pnrStatus`, `verifyBooking`)
against an authorised source: IRCTC web services through an authorised PSP/RSP, CRIS Pravah,
or a licensed data API. A booking is only shown as VERIFIED when the provider confirms it.

## Not affiliated

This app is not connected with, endorsed by or sponsored by Indian Railways, CRIS or IRCTC.
