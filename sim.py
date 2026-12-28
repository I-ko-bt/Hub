import os
import struct
import paho.mqtt.client as mqtt

BROKER = os.getenv("EMQX_HOST", "fc62f606.aka.ap-southeast-1.emqxsl.com")
PORT = int(os.getenv("EMQX_PORT", "8883"))
USERNAME = os.getenv("EMQX_USER", "hub")
PASSWORD = os.getenv("EMQX_PASS", "12345678")

TOPIC_STATE = "h/s"
TOPIC_CMD = "h/c"

REPEAT_MODES = ["off", "all", "album", "track"]
MIN_VOL, MAX_VOL = 0, 19
MIN_BRI, MAX_BRI = 0, 4

CMD_MAP = {
    0x01: "play_toggle",
    0x02: "mute_toggle",
    0x03: "shuffle_toggle",
    0x04: "macro_auto_toggle",
    0x05: "repeat_cycle",
    0x06: "vol_up",
    0x07: "vol_down",
    0x08: "bri_up",
    0x09: "bri_down",
    0x0A: "macro_manual",
    0x0B: "prev",
    0x0C: "next",
    0x0D: "seek_back",
    0x0E: "seek_forward",
}

EVT_MACRO_OK = 0x80
EVT_MACRO_BLOCKED = 0x81
EVT_TRANSPORT = {
    "prev": 0x82,
    "next": 0x83,
    "seek_back": 0x84,
    "seek_forward": 0x85,
}

state = {
    "isPlaying": False,
    "isMuted": False,
    "isMacroAutomaticActive": False,
    "isShuffleActive": False,
    "volume": 14,
    "brightness": 3,
    "repeatIndex": 0,
}

_state_published_once = False


def pack_state(s: dict) -> bytes:
    word = (
        (1 if s["isPlaying"] else 0)
        | ((1 if s["isMuted"] else 0) << 1)
        | ((1 if s["isMacroAutomaticActive"] else 0) << 2)
        | ((1 if s["isShuffleActive"] else 0) << 3)
        | ((s["repeatIndex"] & 0x3) << 4)
        | ((s["volume"] & 0x1F) << 6)
        | ((s["brightness"] & 0x7) << 11)
    )
    return struct.pack("<H", word)


def render_simulation() -> None:
    repeat_name = REPEAT_MODES[state["repeatIndex"]]
    vol_bar = "#" * state["volume"] + "-" * (MAX_VOL - state["volume"])
    bri_bar = "#" * state["brightness"] + "-" * (MAX_BRI - state["brightness"])
    print(
        "\n=== SIMULATED DEVICE STATE ===\n"
        f"  PLAY         : {'ON' if state['isPlaying'] else 'OFF'}\n"
        f"  MUTE         : {'ON' if state['isMuted'] else 'OFF'}\n"
        f"  SHUFFLE      : {'ON' if state['isShuffleActive'] else 'OFF'}\n"
        f"  REPEAT       : {repeat_name.upper()} ({state['repeatIndex']})\n"
        f"  MACRO_AUTO   : {'ON' if state['isMacroAutomaticActive'] else 'OFF'}\n"
        f"  VOLUME       : {state['volume']:02d}/{MAX_VOL} [{vol_bar}]\n"
        f"  BRIGHTNESS   : {state['brightness']}/{MAX_BRI} [{bri_bar}]\n"
        "==============================",
        flush=True,
    )


def publish_state(client: mqtt.Client) -> None:
    global _state_published_once
    client.publish(TOPIC_STATE, pack_state(state), qos=0, retain=True)
    _state_published_once = True
    render_simulation()


def publish_event(client: mqtt.Client, code: int, label: str) -> None:
    client.publish(TOPIC_CMD, bytes([code]), qos=0, retain=False)
    print(f"[EVENT->h/c] 0x{code:02X} ({label})", flush=True)


def on_connect(client: mqtt.Client, userdata, flags, reason_code, properties=None):
    print(f"[MQTT] Connected: {reason_code}", flush=True)
    client.subscribe(TOPIC_CMD, qos=0)
    if not _state_published_once:
        publish_state(client)


def on_message(client: mqtt.Client, userdata, msg: mqtt.MQTTMessage):
    if msg.topic != TOPIC_CMD or not msg.payload:
        return

    code = msg.payload[0]
    if code >= 0x80:
        return  # Bỏ qua event phản hồi của chính thiết bị

    cmd = CMD_MAP.get(code)
    if not cmd:
        return

    print(f"[CMD RECV] 0x{code:02X} ({cmd})", flush=True)
    changed = False

    if cmd == "play_toggle":
        state["isPlaying"] = not state["isPlaying"]
        changed = True
    elif cmd == "mute_toggle":
        state["isMuted"] = not state["isMuted"]
        changed = True
    elif cmd == "shuffle_toggle":
        state["isShuffleActive"] = not state["isShuffleActive"]
        changed = True
    elif cmd == "macro_auto_toggle":
        state["isMacroAutomaticActive"] = not state["isMacroAutomaticActive"]
        changed = True
    elif cmd == "repeat_cycle":
        state["repeatIndex"] = (state["repeatIndex"] + 1) % len(REPEAT_MODES)
        changed = True
    elif cmd in {"vol_up", "vol_down"}:
        delta = 1 if cmd == "vol_up" else -1
        next_vol = max(MIN_VOL, min(MAX_VOL, state["volume"] + delta))
        if next_vol != state["volume"] or state["isMuted"]:
            state["volume"] = next_vol
            state["isMuted"] = False
            changed = True
    elif cmd in {"bri_up", "bri_down"}:
        delta = 1 if cmd == "bri_up" else -1
        next_bri = max(MIN_BRI, min(MAX_BRI, state["brightness"] + delta))
        if next_bri != state["brightness"]:
            state["brightness"] = next_bri
            changed = True
    elif cmd == "macro_manual":
        if state["isMacroAutomaticActive"]:
            print("[MACRO MANUAL] Executed", flush=True)
    elif cmd in EVT_TRANSPORT:
        publish_event(client, EVT_TRANSPORT[cmd], f"transport:{cmd}")
        if cmd in {"prev", "next"} and not state["isPlaying"]:
            state["isPlaying"] = True
            changed = True
    if changed:
        publish_state(client)


def main():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="py-remote-bridge")
    client.username_pw_set(USERNAME, PASSWORD)
    client.tls_set()
    client.on_connect = on_connect
    client.on_message = on_message

    client.reconnect_delay_set(min_delay=2, max_delay=30)
    client.connect(BROKER, PORT, keepalive=180)
    client.loop_forever()


if __name__ == "__main__":
    main()
