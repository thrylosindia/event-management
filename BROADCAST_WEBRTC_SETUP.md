# Aarambhathon Live — Real Phone Camera → OBS

This version uses **real browser WebRTC**. There is no MediaMTX, VDO.Ninja, or paid camera transport service.

## Live path

```text
Phone camera
   ↓
/presenter-cameraman?code=...
   ↓
WebRTC media (video + audio)
   ↓
OBS Browser Source
   ↓
OBS camera scenes / switching
   ↓
OBS Program
   ↓
YouTube Live
   ↓
/tv (native Aarambhathon channel presentation)
```

Supabase Realtime carries only:
- WebRTC offer
- WebRTC answer
- ICE candidates
- small connection/control messages

Supabase does **not** carry the camera video.

## 1. Deploy the website

Deploy the project normally to the HTTPS domain used by your broadcast system, for example:

`https://aarambhathontv.netlify.app`

The camera and OBS receiver pages must be served over HTTPS.

## 2. Cameraman

Open:

`https://aarambhathontv.netlify.app/presenter-cameraman?code=CAM01-XXXXX`

Enter the operator name, allow camera + microphone, then press **GO LIVE**.

The page now creates a real RTCPeerConnection and sends the camera stream to the matching OBS receiver.

## 3. Create the OBS Browser Source

In Broadcast Camera Control, copy the **OBS Browser Source** URL for the camera.

It has this form:

`https://YOUR-DOMAIN/broadcast/camera-receiver?cameraId=UUID&code=CAM01-XXXXX&clean=1`

In OBS:

1. Sources → `+` → **Browser**
2. Name it `CAM 01 — LIVE`
3. Paste the receiver URL
4. Width: `1920`
5. Height: `1080`
6. FPS: `30`
7. Keep the browser source audio enabled in OBS
8. Place the source inside the desired scene

Repeat for CAM 02–05.

## 4. Test order

Do this with one camera first:

1. Open the OBS receiver URL in OBS Browser Source.
2. Open the cameraman URL on the phone.
3. Enter the camera code.
4. Allow camera/mic.
5. Press **GO LIVE**.
6. OBS source should change from `WAITING FOR CAMERA` to the live camera image.
7. Confirm the OBS Audio Mixer receives the phone microphone.
8. Switch the source into the program scene.
9. Only after this works, add the remaining cameras.

## 5. Network

For the event, put:
- all camera phones on the dedicated camera Wi-Fi;
- the OBS Mac on Ethernet where possible;
- the production network and panels on reliable Ethernet/Wi-Fi.

Same-LAN WebRTC is the preferred low-latency path.

## 6. NAT / remote cameras

The project includes Google STUN servers by default. If a camera is outside the venue or a network blocks direct peer-to-peer connectivity, configure a TURN server using:

```env
VITE_WEBRTC_TURN_URL=
VITE_WEBRTC_TURN_USERNAME=
VITE_WEBRTC_TURN_CREDENTIAL=
```

A TURN server is required for networks where direct WebRTC connectivity cannot be established.

## 7. OBS final output

OBS remains the camera video and audio authority.

Use OBS's normal streaming output for the final program through YouTube Live. The `/tv`
page uses YouTube only as the delivery transport: normal player controls and interaction
are hidden, then Aarambhathon's realtime channel graphics are rendered natively on `/tv`.
It does not receive individual camera feeds and cannot replace OBS camera composition.

Recommended production scene order:

1. Optional local emergency slate.
2. Selected camera sources (`CAM 01` through `CAM 05`).
3. Background at the bottom.

Do not add `/broadcast/*` graphics to OBS. The director changes text and visibility in
`/directors-coordinator-manager`; realtime updates `/tv` independently over the clean OBS feed.

## Important

`GO LIVE` is no longer a visual-only toggle. A WebRTC peer connection is created, the phone's real MediaStream tracks are attached, and the receiver returns an SDP answer. The cameraman UI reports the actual WebRTC connection state.
