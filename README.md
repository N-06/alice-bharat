# Alice

Alice is a voice-first assistant prototype for the Scaler × Wispr Flow hackathon. It helps users plan around a sample timetable, draft messages, set reminders, and check suspicious texts.

[Open the live prototype](https://alice-bharat.vercel.app/). The hosted app runs without a sign-in or Wispr Flow installation. Browser dictation is available without a speech provider key.

## Run locally

With Node.js 22 or later, run this from the repository root:

```sh
npm start
```

Or, with Docker running:

```sh
docker compose up --build
```

Open [localhost:3000](http://localhost:3000). Both commands work without an `.env` file.

## Try the prototype

1. On **Home**, select **Plan my morning** and press **Send**. Alice finds the 9:00 AM class and proposes an 8:30 AM reminder and a Project Group message draft.
2. Select **Edit** to revise the draft, save your edits, and select **Confirm**. The reminder appears under **Schedule**. You can review and undo both actions under **Activity**.
3. Send a suspicious message from the examples on **Home**. The safety card explains which parts of the message triggered the warning.
4. Tap the microphone and grant browser permission. Speak, tap again to stop, then review or edit the transcript before sending it. You can also type directly.

The interface is in English. Assistant replies and safety cards are available in English, Hindi, Telugu, Tamil, Kannada, and Bengali. Browser dictation and spoken replies depend on the browser and the voices available on the device.

## Data and limitations

The timetable and contacts are sample data. Alice stores conversations, reminders, settings, and draft messages in the current browser. Use **Clear conversation history** under **Activity** to remove saved chat. Clear the site's browser data to reset everything. Reminders appear in the app without background notifications. Messages stay as local drafts, and payment examples are simulations.

The safety check uses local rules to inspect message text and filenames. It leaves links unopened and attachments unscanned.

### Hosted demo speech

For the hackathon demo, choose your spoken language before tapping the microphone. Browser dictation uses one language at a time. Automatic spoken-language detection, mixed-language dictation, and the dedicated Telugu voices require Sarvam. The demo account has insufficient Sarvam credits, so use browser dictation for the live walkthrough.

## Optional Sarvam integration

For the local Node.js or Docker server, copy `.env.example` to `.env` and set `SARVAM_API_KEY`. On Vercel, set the variable in the project’s Production environment and redeploy. Turn off **Safe Mode** in Settings to enable Sarvam transcription, spoken replies, and translation. With **Auto detect**, Sarvam transcribes mixed-language audio and Alice rewrites the draft in its dominant language. Browser dictation uses a single language at a time. The speaking styles select different Sarvam speakers or use the browser’s available voices.

Browser dictation may send audio to the browser's speech provider. With Sarvam recording enabled, Alice sends the recording to Sarvam for transcription. Alice does not store raw audio. Safe Mode masks links and sensitive numbers in the displayed transcript. The original submitted text remains in browser storage.

## Tests and deployment

Run `npm test` to check planning, reminders, suspicious-message detection, Indic input, transcript masking, and the key-free HTTP handler. GitHub Actions also builds the Docker image and checks startup, public assets, and the default speech configuration.

For Vercel, import the repository as a project. The checked-in `vercel.json` serves `public/` directly without a frontend build step. The functions under `api/` use the same request handler as the local server. The speech provider is optional.
