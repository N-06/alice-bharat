# Alice

Alice is a multilingual, voice-first assistant prototype for Build for Bharat. It opens directly in Demo Mode and uses seeded timetable, contact and scam samples.

## Start with Docker

From this folder, with Docker running:

```sh
docker compose up --build
```

Open [Alice on port 3000](http://localhost:3000). No login, API key, dependency installation or .env file is required. Compose maps host port 3000 to the app inside the container.

For local development with Node.js 22 or newer, open the folder in VS Code and run `npm start` from its integrated terminal. Open [Alice on port 3000](http://localhost:3000).

## Judge walkthrough

1. On **Home**, choose **Plan my morning** and press **Send**. Alice finds the 9:00 AM first class, proposes an 8:30 AM reminder and prepares a Project Group draft.
2. Select **Edit**, change the draft, save your edits and select **Confirm**. The action results list the saved reminder and local draft. **Schedule** shows the reminder. **Activity** shows both actions and provides **Undo**.
3. Return to Home and use **Set a reminder**. Send **At 10 AM** when Alice asks for the time, then confirm. Send **Make that 30 minutes earlier** and confirm. Schedule shows a single 9:30 AM entry for that reminder.
4. Select each suspicious message sample and send it. The safety card explains the specific warning signs. Use the top language menu and try again to see localized responses.
5. In a browser that supports speech recognition, tap the microphone, grant access and speak. Review and edit the transcript before pressing Send. **Settings** offers four speech styles and a voice preview.

## What the prototype simulates

Timetable, contacts, local drafts, reminders and alarm schedules use demo data. Reminder schedules and recurrence are persisted in the browser. Background notifications and real external calendar or messaging operations require product integrations. The safety check evaluates message text and filenames using local rules. It performs no network visits, attachment analysis or payments. The English interface provides localized assistant replies and safety cards in English, Hindi, Telugu, Tamil, Kannada and Bengali. Key-free planning recognizes a bounded vocabulary, including representative code-mixed phrases. Browser voice availability and accuracy depend on the device and browser.

## Optional voice providers

Copy .env.example to .env and configure SARVAM_API_KEY for Saaras transcription, Bulbul speech and Sarvam chat translation fallback. Turn off Safe Mode in Settings to allow those requests. Safe Mode masks links and sensitive numbers in displayed transcripts. It is a display filter, and local storage retains the submitted text until you select **Clear demo data**. Alice processes recordings in memory and does not store raw audio.

Wispr Flow is used as an input method. With Flow installed, focus the message field and use the normal Flow shortcut. ALICE_WISPR_PLATFORM changes the shortcut hint. [Wispr Flow dictation guide](https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation)

## Verification

Run `npm test`. The tests cover the cross-app plan, clarification and update without duplication, recurring alarms, all scam examples, representative Indic inputs, transcript masking, and the key-free HTTP handler. The response checks use the same handler as the running server and exercise the page and assets without opening a socket.

`npm start` reported ready on port 3000 without a .env file. `docker compose config` resolved the build and port mapping, with the API key empty. `docker compose up --build` was attempted. The Docker Desktop Linux engine was unavailable in the build session. Browser interaction and live speech still need a device check.

The Judge startup check workflow runs on GitHub after a push. It builds a fresh checkout with Docker Compose, requests the home page and front-end assets on port 3000, and verifies that Sarvam is disabled with no key.

## Deploy Demo Mode on Vercel

Import this repository as a Vercel project. The checked-in vercel.json serves public/ directly with no build or environment variables. The hosted demo uses browser speech and local planning. Use the Docker setup for optional server-side Sarvam features.
