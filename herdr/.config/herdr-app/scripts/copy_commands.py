#!/usr/bin/env python3
"""Extract copyable commands and agent text for the Devin session in one Herdr terminal."""

import json
import os
import sys
from pathlib import Path

from devin_sessions import connect_sessions_db, resolve_terminal

MAX_TEXT = 80_000


def clip_text(text):
    if text is None:
        return "", False
    text = str(text)
    if len(text) <= MAX_TEXT:
        return text, False
    return text[:MAX_TEXT], True


def content_text(content):
    texts = []
    for item in content or []:
        if item.get("type") != "content":
            continue
        inner = item.get("content") or {}
        if inner.get("type") == "text" and inner.get("text"):
            texts.append(inner["text"])
    return "\n".join(texts)


def extract_session(session, home):
    try:
        con = connect_sessions_db(home)
    except Exception as exc:
        return {"error": f"could not open Devin sessions.db: {exc}"}

    try:
        row = con.execute(
            "select title, working_directory, last_activity_at from sessions where id = ?",
            (session,),
        ).fetchone()
        session_info = {
            "id": session,
            "title": row[0] if row else session,
            "working_directory": row[1] if row else None,
            "last_activity_at": row[2] if row else None,
        }

        commands = []
        rows = con.execute(
            "select rowid, tool_call_id, tool_call_json, tool_call_update_json "
            "from tool_call_state where session_id = ? order by rowid desc limit 160",
            (session,),
        ).fetchall()
        for rowid, tool_call_id, init_text, update_text in rows:
            try:
                init = json.loads(init_text) if init_text else {}
            except Exception:
                continue
            raw = init.get("rawInput") or {}
            command = raw.get("command")
            if not command:
                continue
            try:
                update = json.loads(update_text) if update_text else {}
            except Exception:
                update = {}
            output, output_clipped = clip_text(content_text(update.get("content")))
            commands.append({
                "id": f"cmd-{rowid}",
                "rowid": rowid,
                "tool_call_id": tool_call_id,
                "title": init.get("title") or "shell command",
                "status": update.get("status") or "unknown",
                "command": command,
                "workdir": raw.get("workdir"),
                "output": output,
                "output_clipped": output_clipped,
            })
            if len(commands) >= 16:
                break

        texts = []
        seen_texts = set()
        rows = con.execute(
            "select rowid, chat_message, created_at from message_nodes "
            "where session_id = ? order by rowid desc limit 180",
            (session,),
        ).fetchall()
        for rowid, chat_message, created_at in rows:
            try:
                message = json.loads(chat_message)
            except Exception:
                continue
            if message.get("role") != "assistant":
                continue
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                continue
            content_key = content.strip()
            if content_key in seen_texts:
                continue
            seen_texts.add(content_key)
            text, clipped = clip_text(content_key)
            texts.append({
                "id": f"text-{rowid}",
                "rowid": rowid,
                "created_at": created_at,
                "text": text,
                "text_clipped": clipped,
            })
            if len(texts) >= 5:
                break

        return {
            "ok": True,
            "session": session_info,
            "commands": commands,
            "texts": texts,
        }
    except Exception as exc:
        return {"error": f"could not read Devin session data: {exc}"}
    finally:
        con.close()


def main():
    terminal = sys.argv[1] if len(sys.argv) > 1 else ""
    if not terminal:
        print(json.dumps({"error": "usage: copy_commands.py <terminal>"}))
        return 2
    home = Path(os.environ.get("HOME") or str(Path.home()))
    session, meta = resolve_terminal(terminal, home)
    if not session:
        print(json.dumps(meta))
        return 0
    result = extract_session(session, home)
    result.update(meta)
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
