#!/usr/bin/env python3
"""
Puente ligero sin dependencias externas:
Traduce los frames nativos de Ultraleap Gemini v5 (libLeapC.so.5)
al WebSocket ws://127.0.0.1:6437/v6.json que consume js/leapController.js.
"""

import asyncio
import base64
import ctypes
import hashlib
import json
import os
import signal
import struct
import threading
import time

LEAPC_PATH = "/usr/lib/ultraleap-hand-tracking-service/libLeapC.so.5"
WS_HOST = "127.0.0.1"
WS_PORT = 6437
WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

E_LEAP_EVENT_TRACKING = 0x100
E_LEAP_RS_SUCCESS = 0x00000000
E_LEAP_RS_TIMEOUT = 0xE2010004


# =============================================================================
# Estructuras LeapC (#pragma pack(1))
# =============================================================================
class LeapVector(ctypes.Structure):
    _pack_ = 1
    _fields_ = [("x", ctypes.c_float), ("y", ctypes.c_float), ("z", ctypes.c_float)]

    def to_list(self):
        return [round(self.x, 2), round(self.y, 2), round(self.z, 2)]


class LeapQuaternion(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("x", ctypes.c_float),
        ("y", ctypes.c_float),
        ("z", ctypes.c_float),
        ("w", ctypes.c_float),
    ]


class LeapBone(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("prev_joint", LeapVector),
        ("next_joint", LeapVector),
        ("width", ctypes.c_float),
        ("rotation", LeapQuaternion),
    ]


class LeapDigit(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("finger_id", ctypes.c_int32),
        ("bones", LeapBone * 4),
        ("is_extended", ctypes.c_uint32),
    ]


class LeapPalm(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("position", LeapVector),
        ("stabilized_position", LeapVector),
        ("velocity", LeapVector),
        ("normal", LeapVector),
        ("width", ctypes.c_float),
        ("direction", LeapVector),
        ("orientation", LeapQuaternion),
    ]


class LeapHand(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("id", ctypes.c_uint32),
        ("flags", ctypes.c_uint32),
        ("type", ctypes.c_uint32),
        ("confidence", ctypes.c_float),
        ("visible_time", ctypes.c_uint64),
        ("pinch_distance", ctypes.c_float),
        ("grab_angle", ctypes.c_float),
        ("pinch_strength", ctypes.c_float),
        ("grab_strength", ctypes.c_float),
        ("palm", LeapPalm),
        ("digits", LeapDigit * 5),
        ("arm", LeapBone),
    ]


class LeapFrameHeader(ctypes.Structure):
    _pack_ = 1
    _fields_ = [("frame_id", ctypes.c_int64), ("timestamp", ctypes.c_int64)]


class LeapTrackingEvent(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("info", LeapFrameHeader),
        ("tracking_frame_id", ctypes.c_int64),
        ("nHands", ctypes.c_uint32),
        ("pHands", ctypes.POINTER(LeapHand)),
        ("framerate", ctypes.c_float),
    ]


class LeapConnectionMessage(ctypes.Structure):
    _pack_ = 1
    _fields_ = [
        ("size", ctypes.c_uint32),
        ("type", ctypes.c_uint32),
        ("pointer", ctypes.c_void_p),
        ("device_id", ctypes.c_uint32),
    ]


def tracking_event_to_v6_json(ev: LeapTrackingEvent) -> str:
    hands_out = []
    pointables_out = []

    for i in range(ev.nHands):
        h = ev.pHands[i]
        hand_id = int(h.id)
        hands_out.append(
            {
                "id": hand_id,
                "type": "left" if h.type == 0 else "right",
                "confidence": round(float(h.confidence), 3),
                "palmPosition": h.palm.position.to_list(),
                "stabilizedPalmPosition": h.palm.stabilized_position.to_list(),
                "palmVelocity": h.palm.velocity.to_list(),
                "palmNormal": h.palm.normal.to_list(),
                "palmWidth": round(float(h.palm.width), 2),
                "pinchStrength": round(float(h.pinch_strength), 3),
                "grabStrength": round(float(h.grab_strength), 3),
                "sphereRadius": round(max(25.0, 75.0 - float(h.grab_strength) * 45.0), 1),
            }
        )

        for digit_type in range(5):
            d = h.digits[digit_type]
            tip = d.bones[3].next_joint.to_list()
            pointables_out.append(
                {
                    "id": hand_id * 10 + digit_type,
                    "handId": hand_id,
                    "type": digit_type,
                    "extended": bool(d.is_extended),
                    "tipPosition": tip,
                    "stabilizedTipPosition": tip,
                }
            )

    payload = {
        "id": int(ev.info.frame_id),
        "timestamp": int(ev.info.timestamp),
        "currentFrameRate": round(float(ev.framerate), 1),
        "hands": hands_out,
        "pointables": pointables_out,
        "gestures": [],
    }
    return json.dumps(payload, separators=(",", ":"))


# =============================================================================
# Servidor WebSocket RFC 6455 ligero
# =============================================================================
clients: set[asyncio.StreamWriter] = set()
stop_event = threading.Event()


def build_ws_text_frame(text: str) -> bytes:
    data = text.encode("utf-8")
    n = len(data)
    if n < 126:
        header = bytes([0x81, n])
    elif n < 65536:
        header = struct.pack("!BBH", 0x81, 126, n)
    else:
        header = struct.pack("!BBQ", 0x81, 127, n)
    return header + data


async def broadcast_json(text: str):
    if not clients:
        return
    frame = build_ws_text_frame(text)
    dead = []
    for writer in list(clients):
        try:
            writer.write(frame)
            await writer.drain()
        except Exception:
            dead.append(writer)
    for w in dead:
        clients.discard(w)
        try:
            w.close()
        except Exception:
            pass


async def handle_ws_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    try:
        raw_req = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=5)
        headers = raw_req.decode("utf-8", errors="ignore").split("\r\n")
        ws_key = None
        for line in headers:
            if line.lower().startswith("sec-websocket-key:"):
                ws_key = line.split(":", 1)[1].strip()
                break
        if not ws_key:
            writer.close()
            return

        accept = base64.b64encode(hashlib.sha1((ws_key + WS_MAGIC).encode()).digest()).decode()
        resp = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        writer.write(resp.encode("ascii"))
        await writer.drain()
        clients.add(writer)

        # Enviar saludo inicial estilo v6.json
        await broadcast_json('{"serviceVersion":"5.17.1-bridge","version":6}')

        # Mantener lectura abierta para detectar desconexión/ping
        while not stop_event.is_set():
            hdr = await reader.read(2)
            if not hdr or len(hdr) < 2:
                break
            opcode = hdr[0] & 0x0F
            masked = (hdr[1] & 0x80) != 0
            length = hdr[1] & 0x7F
            if length == 126:
                length = struct.unpack("!H", await reader.readexactly(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", await reader.readexactly(8))[0]
            if masked:
                await reader.readexactly(4)
            if length:
                await reader.readexactly(length)
            if opcode == 0x8:  # Close
                break
    except Exception:
        pass
    finally:
        clients.discard(writer)
        try:
            writer.close()
        except Exception:
            pass


def leap_poll_loop(loop: asyncio.AbstractEventLoop):
    if not os.path.exists(LEAPC_PATH):
        print(f"[LeapBridge] No se encontró {LEAPC_PATH}")
        return

    lib = ctypes.CDLL(LEAPC_PATH)
    lib.LeapCreateConnection.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]
    lib.LeapCreateConnection.restype = ctypes.c_uint32
    lib.LeapOpenConnection.argtypes = [ctypes.c_void_p]
    lib.LeapOpenConnection.restype = ctypes.c_uint32
    lib.LeapPollConnection.argtypes = [
        ctypes.c_void_p,
        ctypes.c_uint32,
        ctypes.POINTER(LeapConnectionMessage),
    ]
    lib.LeapPollConnection.restype = ctypes.c_uint32
    lib.LeapCloseConnection.argtypes = [ctypes.c_void_p]
    lib.LeapDestroyConnection.argtypes = [ctypes.c_void_p]

    conn = ctypes.c_void_p()
    rs = lib.LeapCreateConnection(None, ctypes.byref(conn))
    if rs != E_LEAP_RS_SUCCESS:
        print(f"[LeapBridge] Error LeapCreateConnection: 0x{rs:08x}")
        return

    rs = lib.LeapOpenConnection(conn)
    if rs != E_LEAP_RS_SUCCESS:
        print(f"[LeapBridge] Error LeapOpenConnection: 0x{rs:08x}")
        lib.LeapDestroyConnection(conn)
        return

    print("[LeapBridge] Conectado a libLeapC.so.5. Esperando frames del sensor...")
    msg = LeapConnectionMessage()
    last_sent = 0.0

    try:
        while not stop_event.is_set():
            res = lib.LeapPollConnection(conn, 100, ctypes.byref(msg))
            if res == E_LEAP_RS_TIMEOUT:
                continue
            if res != E_LEAP_RS_SUCCESS:
                time.sleep(0.1)
                continue
            if msg.type == E_LEAP_EVENT_TRACKING and msg.pointer:
                now = time.monotonic()
                if now - last_sent < 1.0 / 60.0:
                    continue
                last_sent = now
                ev = ctypes.cast(msg.pointer, ctypes.POINTER(LeapTrackingEvent)).contents
                json_text = tracking_event_to_v6_json(ev)
                asyncio.run_coroutine_threadsafe(broadcast_json(json_text), loop)
    finally:
        lib.LeapCloseConnection(conn)
        lib.LeapDestroyConnection(conn)


async def main():
    loop = asyncio.get_running_loop()
    server = await asyncio.start_server(handle_ws_client, WS_HOST, WS_PORT)
    print(f"[LeapBridge] WebSocket activo en ws://{WS_HOST}:{WS_PORT}/v6.json")

    t = threading.Thread(target=leap_poll_loop, args=(loop,), daemon=True)
    t.start()

    try:
        async with server:
            await server.serve_forever()
    except asyncio.CancelledError:
        pass
    finally:
        stop_event.set()


if __name__ == "__main__":
    signal.signal(signal.SIGINT, lambda *_: stop_event.set() or exit(0))
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        stop_event.set()
