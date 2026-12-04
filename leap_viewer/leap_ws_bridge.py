#!/usr/bin/env python3
"""
Puente WebSocket (ws://localhost:6437) + servidor HTTP demo (http://localhost:8080)
para conectar el Leap Motion (via ./leap_viewer --json) con cualquier app web.
Sin dependencias externas (solo biblioteca estandar de Python).
"""
import argparse
import base64
import hashlib
import http.server
import json
import math
import os
import socket
import struct
import subprocess
import threading
import time

WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
clients_lock = threading.Lock()
ws_clients = []


def ws_encode_text(text: str) -> bytes:
    payload = text.encode("utf-8")
    length = len(payload)
    if length < 126:
        header = struct.pack("!BB", 0x81, length)
    elif length < 65536:
        header = struct.pack("!BBH", 0x81, 126, length)
    else:
        header = struct.pack("!BBQ", 0x81, 127, length)
    return header + payload


def broadcast(message: str):
    frame = ws_encode_text(message)
    dead = []
    with clients_lock:
        for conn in ws_clients:
            try:
                conn.sendall(frame)
            except OSError:
                dead.append(conn)
        for conn in dead:
            ws_clients.remove(conn)
            try:
                conn.close()
            except OSError:
                pass


def handle_ws_client(conn: socket.socket):
    try:
        data = conn.recv(4096).decode("utf-8", errors="ignore")
        key = None
        for line in data.split("\r\n"):
            if line.lower().startswith("sec-websocket-key:"):
                key = line.split(":", 1)[1].strip()
                break
        if not key:
            conn.close()
            return

        accept = base64.b64encode(
            hashlib.sha1((key + WS_MAGIC).encode("utf-8")).digest()
        ).decode("ascii")
        resp = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        conn.sendall(resp.encode("ascii"))

        with clients_lock:
            ws_clients.append(conn)

        while True:
            chunk = conn.recv(1024)
            if not chunk:
                break
            # Cerrar si llega opcode close (0x8)
            if (chunk[0] & 0x0F) == 0x8:
                break
    except OSError:
        pass
    finally:
        with clients_lock:
            if conn in ws_clients:
                ws_clients.remove(conn)
        try:
            conn.close()
        except OSError:
            pass


def start_ws_server(port: int):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", port))
    srv.listen(16)
    print(f"[WS] Escuchando en ws://localhost:{port}")
    while True:
        conn, _ = srv.accept()
        threading.Thread(target=handle_ws_client, args=(conn,), daemon=True).start()


def stream_from_leap_viewer(bin_path: str):
    proc = subprocess.Popen(
        [bin_path, "--json"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    for line in proc.stdout:
        line = line.strip()
        if line.startswith("{"):
            broadcast(line)


def stream_demo():
    frame_id = 0
    while True:
        t = time.time()
        frame_id += 1
        x = 120.0 * math.sin(t * 1.1)
        y = 200.0 + 40.0 * math.cos(t * 1.4)
        pinch = max(0.0, math.sin(t * 2.0))
        grab = 1.0 if math.sin(t * 0.7) > 0.7 else 0.1
        vx = 120.0 * 1.1 * math.cos(t * 1.1)
        payload = {
            "event": "tracking",
            "frame": frame_id,
            "fps": 30.0,
            "hands": [
                {
                    "id": 1,
                    "type": "right",
                    "pinch": round(pinch, 3),
                    "pinchDist": round(80.0 * (1.0 - pinch), 1),
                    "grab": round(grab, 3),
                    "palm": {
                        "pos": [round(x, 2), round(y, 2), 0.0],
                        "vel": [round(vx, 2), 0.0, 0.0],
                        "normal": [0.0, -1.0, 0.0],
                    },
                    "fingers": {
                        "thumb": {"ext": pinch < 0.6, "tip": [x - 20, y, -20]},
                        "index": {"ext": pinch < 0.6, "tip": [x, y, -40]},
                        "middle": {"ext": grab < 0.5, "tip": [x + 15, y, -45]},
                        "ring": {"ext": grab < 0.5, "tip": [x + 30, y, -40]},
                        "pinky": {"ext": grab < 0.5, "tip": [x + 45, y, -30]},
                    },
                }
            ],
        }
        broadcast(json.dumps(payload))
        time.sleep(1.0 / 30.0)


def main():
    parser = argparse.ArgumentParser(description="Puente WebSocket para Leap Motion")
    parser.add_argument("--ws-port", type=int, default=6437)
    parser.add_argument("--http-port", type=int, default=8080)
    parser.add_argument("--demo", action="store_true", help="Simula una mano por WebSocket")
    args = parser.parse_args()

    base_dir = os.path.dirname(os.path.abspath(__file__))
    web_dir = os.path.join(base_dir, "web_demo")
    leap_bin = os.path.join(base_dir, "leap_viewer")

    threading.Thread(target=start_ws_server, args=(args.ws_port,), daemon=True).start()

    if args.demo:
        print("[DEMO] Enviando mano simulada por WebSocket...")
        threading.Thread(target=stream_demo, daemon=True).start()
    else:
        print(f"[LEAP] Leyendo datos reales desde {leap_bin} --json")
        threading.Thread(target=stream_from_leap_viewer, args=(leap_bin,), daemon=True).start()

    os.chdir(web_dir)
    httpd = http.server.ThreadingHTTPServer(
        ("0.0.0.0", args.http_port), http.server.SimpleHTTPRequestHandler
    )
    print(f"[HTTP] Abre la demo web en: http://localhost:{args.http_port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nCerrando puente...")


if __name__ == "__main__":
    main()
