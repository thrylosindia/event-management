#!/usr/bin/env python3
"""
Aarambhathon OBS Helper
-----------------------
Small local bridge between the Aarambhathon web control room and OBS Studio.

It does NOT transport camera video. NDI camera sources stay inside OBS.
This helper:
  * connects to OBS WebSocket v5
  * creates/repairs Aarambhathon scenes
  * keeps OBS camera-only; all graphics render on the public /tv page
  * polls the Supabase command queue
  * executes safe OBS commands
  * publishes OBS health/status back to broadcast_obs

Install:
  python3 -m pip install -r requirements.txt

Configure environment variables:
  SUPABASE_URL=https://YOUR_PROJECT.supabase.co
  SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
  OBS_HOST=127.0.0.1
  OBS_PORT=4455
  OBS_PASSWORD=YOUR_OBS_WEBSOCKET_PASSWORD
  PUBLIC_BASE_URL=https://aarambhathon.in

Run:
  python3 aarambhathon_obs_helper.py

Keep the service-role key ONLY on the production Mac. Never put it in the website.
"""
from __future__ import annotations
import json, os, time, uuid, traceback
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import websocket

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
OBS_HOST = os.getenv("OBS_HOST", "127.0.0.1")
OBS_PORT = int(os.getenv("OBS_PORT", "4455"))
OBS_PASSWORD = os.environ["OBS_PASSWORD"]
BASE_URL = os.environ["PUBLIC_BASE_URL"].rstrip("/")
POLL_SECONDS = float(os.getenv("POLL_SECONDS", "0.45"))
STATUS_SECONDS = float(os.getenv("STATUS_SECONDS", "2.0"))

SCENES = [
    "01 — MAIN STAGE","02 — SPEAKER","03 — AUDIENCE","04 — ROAMING",
    "05 — SIDE STAGE","06 — TWO CAMERA","07 — CAMERA WALL","08 — FULL GRAPHIC",
    "09 — COUNTDOWN","10 — ANNOUNCEMENT","11 — SPONSOR","12 — BREAK",
    "13 — WINNER","14 — CLOSING",
]

def sb_request(method: str, path: str, body=None, query=""):
    url = f"{SUPABASE_URL}{path}{query}"
    headers = {
        "apikey": SERVICE_KEY,
        "Authorization": f"Bearer {SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    req = Request(url, method=method, headers=headers, data=(json.dumps(body).encode() if body is not None else None))
    try:
        with urlopen(req, timeout=8) as r:
            raw = r.read()
            return json.loads(raw.decode()) if raw else None
    except HTTPError as e:
        detail = e.read().decode(errors="replace")
        raise RuntimeError(f"Supabase {e.code}: {detail}") from e

class OBS:
    def __init__(self):
        self.ws = None
        self.rid = 0

    def connect(self):
        self.ws = websocket.create_connection(
            f"ws://{OBS_HOST}:{OBS_PORT}",
            timeout=5,
            enable_multithread=True,
        )
        hello = json.loads(self.ws.recv())
        if hello.get("op") != 0:
            raise RuntimeError(f"Unexpected OBS hello: {hello}")
        auth = hello["d"].get("authentication")
        identify = {"op": 1, "d": {"rpcVersion": 1, "eventSubscriptions": 0}}
        if auth:
            import base64, hashlib
            secret = base64.b64encode(hashlib.sha256((OBS_PASSWORD + auth["salt"]).encode()).digest()).decode()
            auth_hash = base64.b64encode(hashlib.sha256((secret + auth["challenge"]).encode()).digest()).decode()
            identify["d"]["authentication"] = auth_hash
        self.ws.send(json.dumps(identify))
        identified = json.loads(self.ws.recv())
        if identified.get("op") != 2:
            raise RuntimeError(f"OBS identify failed: {identified}")
        print("OBS connected")

    def call(self, request_type, request_data=None):
        self.rid += 1
        rid = f"aarambhathon-{self.rid}"
        self.ws.send(json.dumps({"op": 6, "d": {
            "requestType": request_type, "requestId": rid,
            "requestData": request_data or {}
        }}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("op") != 7 or msg["d"].get("requestId") != rid:
                continue
            status = msg["d"]["requestStatus"]
            if not status.get("result"):
                raise RuntimeError(f"OBS {request_type}: {status}")
            return msg["d"].get("responseData", {})

    def close(self):
        try:
            if self.ws: self.ws.close()
        except Exception:
            pass

def obs_status(obs: OBS):
    scene = obs.call("GetCurrentProgramScene").get("currentProgramSceneName")
    preview = None
    try:
        preview = obs.call("GetCurrentPreviewScene").get("currentPreviewSceneName")
    except Exception:
        pass
    stats = obs.call("GetStats")
    return scene, preview, stats

def ensure_scenes(obs: OBS):
    existing = {x["sceneName"] for x in obs.call("GetSceneList").get("scenes", [])}
    for scene in SCENES:
        if scene not in existing:
            obs.call("CreateScene", {"sceneName": scene})
            print("Created scene:", scene)

def camera_rows():
    """Cameras plus their private access codes, so each phone becomes an OBS source."""
    cams = sb_request("GET", "/rest/v1/broadcast_cameras",
                      query="?select=id,slot,name,scene_name,enabled&order=slot.asc") or []
    codes = sb_request("GET", "/rest/v1/broadcast_camera_access",
                       query="?select=camera_id,access_code") or []
    code_map = {c["camera_id"]: c["access_code"] for c in codes}
    out = []
    for cam in cams:
        code = code_map.get(cam["id"])
        if not code or cam.get("enabled") is False:
            continue
        cam["access_code"] = code
        out.append(cam)
    return out


def camera_source_name(cam):
    return f"CAM {int(cam['slot']):02d} — {cam['name']}"


def camera_scene_name(cam):
    scene = cam.get("scene_name")
    if scene in SCENES:
        return scene
    index = int(cam["slot"]) - 1
    return SCENES[index] if 0 <= index < len(SCENES) else SCENES[0]


def ensure_cameras(obs: OBS):
    """Create/refresh one Browser Source per cameraman phone (WebRTC receiver page).

    The director switches cameras by switching scenes; each camera lives in its
    own scene and is also available in the camera-wall scene.
    """
    try:
        cams = camera_rows()
    except Exception as e:
        print("Camera sync skipped:", e)
        return

    wall = "07 — CAMERA WALL"
    for cam in cams:
        name = camera_source_name(cam)
        url = (f"{BASE_URL}/broadcast/camera-receiver"
               f"?cameraId={cam['id']}&code={cam['access_code']}&clean=1")
        settings = {
            "url": url,
            "width": 1920,
            "height": 1080,
            "fps": 30,
            "reroute_audio": True,
            "shutdown": False,
            "restart_when_active": False,
        }
        try:
            current = obs.call("GetInputSettings", {"inputName": name}).get("inputSettings", {})
            if current.get("url") != url:
                obs.call("SetInputSettings", {"inputName": name, "inputSettings": settings, "overlay": True})
                print("Updated camera source URL:", name)
        except Exception:
            try:
                obs.call("CreateInput", {
                    "sceneName": camera_scene_name(cam),
                    "inputName": name,
                    "inputKind": "browser_source",
                    "inputSettings": settings,
                    "sceneItemEnabled": True,
                })
                print("Created camera source:", name)
            except Exception as e:
                print("Could not create camera source:", name, e)
                continue

        for scene in {camera_scene_name(cam), "06 — TWO CAMERA", wall}:
            try:
                items = obs.call("GetSceneItemList", {"sceneName": scene}).get("sceneItems", [])
                if not any(i.get("sourceName") == name for i in items):
                    created = obs.call("CreateSceneItem", {"sceneName": scene, "sourceName": name})
                    if scene in {"06 — TWO CAMERA", wall}:
                        obs.call("SetSceneItemEnabled", {"sceneName": scene, "sceneItemId": created["sceneItemId"], "sceneItemEnabled": False})
            except Exception:
                pass


def camera_by_slot(cams):
    return {int(cam["slot"]): cam for cam in cams}


def layout_frames(mode):
    if mode == "two":
        return [(0, 0, 954, 1080), (966, 0, 954, 1080)]
    if mode == "four":
        return [(0, 0, 954, 534), (966, 0, 954, 534), (0, 546, 954, 534), (966, 546, 954, 534)]
    return [(0, 0, 1146, 1080), (1158, 0, 762, 261), (1158, 273, 762, 261),
            (1158, 546, 762, 261), (1158, 819, 762, 261)]


def configure_camera_layout(obs: OBS, mode, slots, primary, scene):
    cams = camera_rows()
    by_slot = camera_by_slot(cams)
    frames = layout_frames(mode)
    selected = [int(slot) for slot in slots]
    items = obs.call("GetSceneItemList", {"sceneName": scene}).get("sceneItems", [])
    item_map = {item.get("sourceName"): item for item in items}

    for cam in cams:
        name = camera_source_name(cam)
        item = item_map.get(name)
        if not item:
            created = obs.call("CreateSceneItem", {"sceneName": scene, "sourceName": name})
            item = {"sceneItemId": created["sceneItemId"]}
        slot = int(cam["slot"])
        enabled = slot in selected
        obs.call("SetSceneItemEnabled", {"sceneName": scene, "sceneItemId": item["sceneItemId"], "sceneItemEnabled": enabled})
        obs.call("SetInputMute", {"inputName": name, "inputMuted": slot != int(primary)})
        if enabled:
            index = selected.index(slot)
            x, y, width, height = frames[index]
            obs.call("SetSceneItemTransform", {"sceneName": scene, "sceneItemId": item["sceneItemId"], "sceneItemTransform": {
                "positionX": x, "positionY": y, "alignment": 5,
                "boundsType": "OBS_BOUNDS_SCALE_OUTER", "boundsAlignment": 0,
                "boundsWidth": width, "boundsHeight": height,
            }})
            obs.call("SetSceneItemIndex", {"sceneName": scene, "sceneItemId": item["sceneItemId"], "sceneItemIndex": index})

    return {"scene": scene, "mode": mode, "slots": selected, "primary": int(primary)}


def update_status(obs: OBS):
    try:
        scene, preview, stats = obs_status(obs)
        started = None
        streaming = bool(obs.call("GetStreamStatus").get("outputActive", False))
        recording = bool(obs.call("GetRecordStatus").get("outputActive", False))
        if streaming:
            started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        body = {
            "connected": True,
            "current_scene": scene,
            "preview_scene": preview,
            "scenes": SCENES,
            "streaming": streaming,
            "recording": recording,
            "stream_started_at": started,
            "stats": stats,
            "last_seen": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        sb_request("PATCH", "/rest/v1/broadcast_obs", body, "?id=eq.obs")
    except Exception:
        pass

def command_rows():
    return sb_request(
        "GET", "/rest/v1/broadcast_obs_commands",
        query="?status=eq.pending&order=created_at.asc&limit=20"
    ) or []

def mark_command(cid, status, result=None):
    sb_request("PATCH", "/rest/v1/broadcast_obs_commands",
               {"status": status, "result": result or {}},
               f"?id=eq.{cid}")

def execute(obs: OBS, row):
    command = row["command"]
    p = row.get("payload") or {}
    if command == "set_program_scene":
        return obs.call("SetCurrentProgramScene", {"sceneName": p["scene"]})
    if command == "set_preview_scene":
        return obs.call("SetCurrentPreviewScene", {"sceneName": p["scene"]})
    if command == "set_transition":
        name = {"CUT": "Cut", "FADE": "Fade", "STINGER": "Stinger"}.get(str(p["name"]).upper(), str(p["name"]))
        duration = int(p.get("duration", p.get("durationMs", 300)))
        obs.call("SetCurrentSceneTransition", {"transitionName": name})
        return obs.call("SetCurrentSceneTransitionDuration", {"transitionDuration": duration})
    if command == "configure_camera_layout":
        ensure_cameras(obs)
        return configure_camera_layout(obs, str(p["mode"]), p["slots"], int(p["primary"]), str(p["scene"]))
    if command == "set_single_camera_audio":
        primary = int(p["slot"])
        for cam in camera_rows():
            obs.call("SetInputMute", {"inputName": camera_source_name(cam), "inputMuted": int(cam["slot"]) != primary})
        return {"primary": primary}
    if command == "start_stream":
        return obs.call("StartStream")
    if command == "stop_stream":
        return obs.call("StopStream")
    if command == "start_record":
        return obs.call("StartRecord")
    if command == "stop_record":
        return obs.call("StopRecord")
    if command == "trigger_transition":
        return obs.call("TriggerStudioModeTransition")
    if command == "sync_cameras":
        ensure_cameras(obs)
        return {"synced": True}
    raise RuntimeError(f"Unsupported command: {command}")

def main():
    obs = OBS()
    last_status = 0.0
    last_cameras = 0.0
    while True:
        try:
            if not obs.ws:
                obs.connect()
                ensure_scenes(obs)
                ensure_cameras(obs)
                last_cameras = time.time()
                update_status(obs)
            now = time.time()
            if now - last_status >= STATUS_SECONDS:
                update_status(obs)
                last_status = now
            if now - last_cameras >= 30:
                ensure_cameras(obs)
                last_cameras = now


            for row in command_rows():
                cid = row["id"]
                try:
                    result = execute(obs, row)
                    mark_command(cid, "done", result)
                except Exception as e:
                    mark_command(cid, "failed", {"error": str(e)})
                    print("Command failed:", cid, e)

            time.sleep(POLL_SECONDS)
        except KeyboardInterrupt:
            print("Stopped.")
            break
        except Exception as e:
            print("Bridge error:", e)
            try:
                sb_request("PATCH", "/rest/v1/broadcast_obs",
                           {"connected": False, "last_seen": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())},
                           "?id=eq.obs")
            except Exception:
                pass
            obs.close()
            obs = OBS()
            time.sleep(2)

if __name__ == "__main__":
    main()
