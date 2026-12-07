# On-device voice

Speech recognition that runs in the browser, for browsers without Chrome's speech service (Safari, Firefox, Brave) and for
teachers who'd rather the audio stayed in the room (Settings → Keep voice on this device). To the rest of the app it looks
like the browser's own recogniser: [store/speech.ts](../store/speech.ts) picks which one to use, and
[store/voice.ts](../store/voice.ts) drives it either way.

## From the microphone to words

```
microphone
  → AudioWorklet tap (recognizer.ts)          about 20 batches of samples a second
  → Resampler (segmenter.ts)                  down to 16 kHz
  → vad-worker.ts                             finds where someone is talking:
      Framer → Silero (silero.ts), or Loudness until Silero has loaded
      → Segmenter (segmenter.ts)              cuts at pauses: "speech", "interim" and "final" events
  → recognizer.ts                             sends each piece to a model, in worker.ts:
      interim → Moonshine                     fast first guesses while the sentence is still being said
      final   → Whisper (transcribe.ts)       the finished sentence, with the lesson as a hint and how sure it is of each word
  → onresult, shaped like the Web Speech API's results
```

## Files

| File | What it does |
| --- | --- |
| [recognizer.ts](recognizer.ts) | `WhisperRecognizer`: opens the microphone, keeps the workers (they live between listening sessions, so the models load once), and turns their answers into results. Picks the model for the device. |
| [protocol.ts](protocol.ts) | The messages between the app and the two workers, and the models (with the measurements behind each choice). |
| [segmenter.ts](segmenter.ts) | Resampling, 32 ms frames, the loudness detector, cutting speech into sentences, and dropping what Whisper makes up from silence ("Thank you."). |
| [silero.ts](silero.ts) | The Silero speech detector, and the trace of noise it needs after exact digital silence. |
| [vad-worker.ts](vad-worker.ts) | The worker that runs the detector and the segmenter. |
| [worker.ts](worker.ts) | The worker that runs one speech model (Whisper or Moonshine), one piece at a time, in order. |
| [transcribe.ts](transcribe.ts) | Whisper with a hint of the words to expect, a confidence for each word, and a guard against repeating itself. |
| [hint.ts](hint.ts) | What the hint says: the script around where the teacher is reading, or the last things said in Just talk. |

The models come from Hugging Face the first time and are cached by the browser after that. Whisper's tiny model (41 MB) and
Moonshine (28 MB) listen first; then the most accurate Whisper this computer runs (small on a graphics card that does 16-bit
sums, otherwise base: `ladder` and `modelPlan` in [protocol.ts](protocol.ts)) downloads in the background and takes over. If
the computer falls behind with it, a quicker one takes over, and is used from the start for a week. Settings → "Smaller voice
download" keeps to tiny. Tests: [tests/whisper.test.js](../../../tests/whisper.test.js).
