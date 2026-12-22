# Aarambhathon OBS Helper

This tiny local bridge connects the Aarambhathon web director to OBS Studio over OBS WebSocket 5.x.

## What it does
- connects to OBS on the production Mac
- creates/repairs the named Aarambhathon scenes
- keeps OBS limited to the four or five camera sources and their layouts
- creates one Browser Source per cameraman phone (the WebRTC receiver page) so the
  director can switch cameras by switching scenes
- polls `broadcast_obs_commands`
- executes scene/transition/visibility/stream/record commands
- publishes OBS health into `broadcast_obs`

## What it does NOT do
- no camera transport of its own (phones connect straight to OBS via WebRTC)
- no NDI transport
- no public video server
- no YouTube stream-key handling
- no Supabase credentials in the browser

## Install
1. Install OBS Studio and the OBS WebSocket feature included in modern OBS.
2. In OBS: Tools → WebSocket Server Settings → Enable WebSocket server.
3. Set a strong password and keep the default port 4455 unless you have a reason to change it.
4. Install Python 3.10+.
5. Run:
   `python3 -m pip install -r requirements.txt`

## Environment
Set these only on the production Mac:

`SUPABASE_URL=https://YOUR_PROJECT.supabase.co`
`SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY`
`OBS_HOST=127.0.0.1`
`OBS_PORT=4455`
`OBS_PASSWORD=YOUR_OBS_PASSWORD`
`PUBLIC_BASE_URL=https://aarambhathon.in`

Then:
`python3 aarambhathon_obs_helper.py`

The service-role key is powerful. Never commit it, never put it into client code, and never paste it into a browser.

## Cameras
- Each camera slot gets a Browser Source named `CAM 01 — <name>`, placed in its own
  scene and in `07 — CAMERA WALL`.
- The helper also places camera sources in `06 — TWO CAMERA` and applies exact 2-up,
  4-up, or 5-camera transforms when the director prepares a multi-camera layout.
- In a multi-camera layout every selected feed stays visible, while only the chosen
  primary camera is audible to prevent echo.
- The source URL is the camera receiver page for that slot, including its private code.
- Camera sources are re-checked every 30 seconds, and immediately when the director
  presses **Sync cameras into OBS** in the control room's Setup tab.
- Rotating a camera code in the control room automatically updates the OBS source URL
  on the next sync.
- Browser Sources use "Control audio via OBS", so cameraman microphones appear on the
  OBS audio mixer.

## Show-day order
1. Start OBS, start this helper, wait for "OBS connected".
2. Open the control room and confirm the OBS badge is green.
3. Hand out the camera codes; each cameraman opens `/presenter-cameraman`, enters the
   code and presses GO LIVE.
4. Keep OBS camera-only. Do not add any `/broadcast/*` graphic Browser Sources.
5. Check that OBS Program shows the clean camera composition with no logo or overlays.
6. Connect OBS to YouTube Live, paste that live video ID in Control Room → Event, and save it.
7. Start streaming from the control room. `/tv` adds the complete live header, lower thirds,
   popups, ticker, QR, countdown, sponsors, full-screen cards and rankings over the clean feed.

## Recommended OBS source order
Use only the selected `CAM 01 — …` through `CAM 05 — …` sources. The helper places,
crops and sizes them for 2-up, 4-up and 5-camera layouts. A local emergency slate may sit
above the cameras, but all normal event graphics belong to `/tv`, not OBS.

## OBS output settings
- Canvas and output: 1920×1080
- Frame rate: 30 FPS (use 60 only when the full connection and hardware are tested)
- Encoder: hardware H.264 when available
- Rate control: CBR
- Video bitrate: 6,000–8,000 Kbps for 1080p30
- Keyframe interval: 2 seconds
- Audio: 48 kHz, 160–192 Kbps AAC
- Enable automatic reconnect in OBS
- Record locally while streaming whenever disk space allows

## Audio rules
- Only the on-air camera microphone should be audible.
- Mute standby camera sources in the OBS Audio Mixer to avoid echo.
- Keep desktop audio muted unless a presentation or video needs it.
- Monitor program audio with headphones before pressing Start Stream.

## Rehearsal checklist
1. Test every camera code and confirm video plus audio in its OBS source.
2. Take every scene from the web control room and confirm OBS follows.
3. Show and hide lower third, session, speaker, QR, countdown, sponsor and ticker on `/tv`.
4. Confirm OBS stays clean while `/tv` adds every selected graphic in realtime.
5. Test the native sound and full-screen buttons on `/tv`.
6. Test a phone viewer on mobile data, not only venue Wi-Fi.
7. Record a five-minute private YouTube test and review lip sync and readability.

## Recovery during the show
- **Camera frozen:** take a different scene, then press Sync cameras into OBS.
- **Graphic stale:** reload `/tv`; its realtime state reconnects automatically.
- **Wrong graphic live:** press Clear all graphics; content is preserved for reuse.
- **Urgent privacy issue:** press Blackout, correct the scene, then release blackout.
- **OBS disconnected:** leave the public stream running, restart the helper, and wait for
  the green OBS status before using web controls again.
- **YouTube unavailable:** viewers can use the keyboard-accessible backup player link on
  `/tv`; OBS should continue its local recording.
