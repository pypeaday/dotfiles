#!/usr/bin/env python3
import json
import os
import socket
import sys
import time


def rpc(socket_path, method, params):
    request = {
        "id": f"devin-resume:{os.getpid()}:{time.time_ns()}",
        "method": method,
        "params": params,
    }
    try:
        client = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        client.settimeout(0.75)
        client.connect(socket_path)
        client.sendall((json.dumps(request) + "\n").encode())
        data = b""
        while b"\n" not in data and len(data) < 1024 * 1024:
            chunk = client.recv(65536)
            if not chunk:
                break
            data += chunk
        client.close()
        response = json.loads(data.splitlines()[0])
        return response.get("result")
    except Exception:
        return None


def main():
    if os.environ.get("HERDR_ENV") != "1":
        return 0
    pane_id = os.environ.get("HERDR_PANE_ID")
    socket_path = os.environ.get("HERDR_SOCKET_PATH")
    if not pane_id or not socket_path:
        return 0

    try:
        payload = json.load(sys.stdin)
    except Exception:
        payload = {}
    session_id = payload.get("session_id") or payload.get("sessionId")
    if not isinstance(session_id, str) or not session_id or any(ord(ch) < 32 for ch in session_id):
        return 0

    result = rpc(socket_path, "pane.get", {"pane_id": pane_id})
    if not isinstance(result, dict) or not isinstance(result.get("pane"), dict):
        return 0
    pane = result["pane"]

    stored_session = pane.get("agent_session") or {}
    stored_id = None
    if (
        stored_session.get("source") == "herdr:devin"
        and stored_session.get("agent") == "devin"
        and stored_session.get("kind") == "id"
        and isinstance(stored_session.get("value"), str)
    ):
        stored_id = stored_session["value"]

    report_id = stored_id or session_id
    rpc(
        socket_path,
        "pane.report_agent_session",
        {
            "pane_id": pane_id,
            "source": "herdr:devin",
            "agent": "devin",
            "agent_session_id": report_id,
            "seq": time.time_ns(),
            "resume_argv": ["devin", "--resume", session_id],
        },
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
