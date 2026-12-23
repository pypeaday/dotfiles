"""Read-only helpers for local Devin sessions running under herdr-core."""

import json
import re
import sqlite3
import subprocess
from pathlib import Path

ACTIVE_TODO_STATUSES = {"pending", "in_progress"}
KNOWN_TODO_STATUSES = ACTIVE_TODO_STATUSES | {"completed"}
CONTINUATION_PREFIX = "You are continuing work from a previous conversation thread"


def load_json(path):
    try:
        return json.loads(Path(path).read_text())
    except Exception:
        return None


def process_table():
    try:
        out = subprocess.check_output(["ps", "-eo", "pid=,ppid=,args="], text=True)
    except Exception:
        return {}
    table = {}
    for line in out.splitlines():
        parts = line.strip().split(None, 2)
        if len(parts) < 3:
            continue
        try:
            table[int(parts[0])] = (int(parts[1]), parts[2])
        except ValueError:
            continue
    return table


def is_devin_acp(args):
    return "devin" in args and "acp" in args


def herdr_terminal_records(home):
    state = load_json(home / ".local/state/herdr-core/default/terminals.json")
    return (state or {}).get("terminals", {})


def map_live_sessions(home):
    """Map local herdr terminal addresses to live Devin session lock evidence."""
    records = herdr_terminal_records(home)
    by_pid = {}
    for record in records.values():
        try:
            by_pid[int(record.get("pid"))] = record
        except Exception:
            continue

    processes = process_table()
    locks_dir = home / ".local/share/devin/cli/session_locks"
    matches = {}
    for lock in locks_dir.glob("*.lock"):
        try:
            lock_pid = int(lock.read_text().strip())
        except Exception:
            continue
        process = processes.get(lock_pid)
        if not process or not is_devin_acp(process[1]):
            continue

        current = lock_pid
        seen = set()
        while current in processes and current not in seen:
            seen.add(current)
            record = by_pid.get(current)
            if record:
                address = record.get("address")
                if address:
                    matches.setdefault(address, []).append({
                        "session": lock.stem,
                        "lock_pid": lock_pid,
                    })
                break
            current = processes[current][0]

    resolved = {}
    for address, items in matches.items():
        items.sort(key=lambda item: item["lock_pid"], reverse=True)
        chosen = dict(items[0])
        chosen["match_count"] = len(items)
        resolved[address] = chosen
    return resolved


def resolve_terminal(terminal, home):
    if "/" in terminal:
        return None, {"error": "remote terminals are not supported yet", "terminal": terminal}

    records = herdr_terminal_records(home)
    record = next((item for item in records.values() if item.get("address") == terminal), None)
    if not record:
        return None, {"error": f"terminal {terminal} is not in herdr-core", "terminal": terminal}
    try:
        root_pid = int(record.get("pid"))
    except Exception:
        return None, {"error": f"terminal {terminal} has no live root process", "terminal": terminal}

    match = map_live_sessions(home).get(terminal)
    if not match:
        return None, {"error": "no live Devin session is running in this terminal", "terminal": terminal}
    return match["session"], {
        "terminal": terminal,
        "root_pid": root_pid,
        "match_count": match.get("match_count", 1),
    }


def connect_sessions_db(home):
    db_path = home / ".local/share/devin/cli/sessions.db"
    return sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=1)


def parse_summary_todos(content):
    if not isinstance(content, str) or "<last_todo_list>" not in content:
        return None
    tail = content.split("<last_todo_list>", 1)[1]
    todos = []
    for line in tail.splitlines():
        match = re.match(
            r"\s*\d+\.\s+\[([ x~])\]\s+(.*?)(?:\s+\[(completed|in_progress|pending)\])?\s*$",
            line,
        )
        if match:
            mark, text, explicit = match.groups()
            status = explicit or {"x": "completed", "~": "in_progress", " ": "pending"}[mark]
            todos.append({"content": text, "status": status})
        elif todos and not line.strip():
            break
    return todos or None


def classify_todos(todos, source, rowid=None, node_id=None):
    unknown = [
        item for item in todos
        if not isinstance(item, dict) or item.get("status") not in KNOWN_TODO_STATUSES
    ]
    active = [
        item for item in todos
        if isinstance(item, dict) and item.get("status") in ACTIVE_TODO_STATUSES
    ]
    return {
        "state": "unknown" if unknown else ("active" if active else "complete"),
        "source": source,
        "active_count": len(active),
        "total": len(todos),
        "rowid": rowid,
        "node_id": node_id,
        "active": [str(item.get("content", ""))[:160] for item in active[:5]],
    }


def tool_arguments(tool_call):
    arguments = tool_call.get("arguments")
    if isinstance(arguments, str):
        try:
            return json.loads(arguments)
        except Exception:
            return {}
    return arguments if isinstance(arguments, dict) else {}


def current_chain_nodes(con, session_id):
    """Node ids on the session's current visible chain, newest first."""
    row = con.execute(
        "select main_chain_id from sessions where id = ?",
        (session_id,),
    ).fetchone()
    if not row or row[0] is None:
        return None
    parents = dict(con.execute(
        "select node_id, parent_node_id from message_nodes where session_id = ?",
        (session_id,),
    ).fetchall())
    chain = []
    current = row[0]
    seen = set()
    while current is not None and current not in seen:
        seen.add(current)
        chain.append(current)
        current = parents.get(current)
    if current in seen:
        return None
    return chain


def chain_messages(con, session_id, nodes):
    for offset in range(0, len(nodes), 200):
        part = nodes[offset:offset + 200]
        placeholders = ",".join("?" for _ in part)
        rows = {
            node_id: (rowid, text)
            for node_id, rowid, text in con.execute(
                f"select node_id, rowid, chat_message from message_nodes "
                f"where session_id = ? and node_id in ({placeholders})",
                (session_id, *part),
            ).fetchall()
        }
        for node_id in part:
            row = rows.get(node_id)
            if row:
                yield node_id, row[0], row[1]


def unknown_todo_state(source, rowid=None, node_id=None):
    return {
        "state": "unknown",
        "source": source,
        "active_count": None,
        "total": None,
        "rowid": rowid,
        "node_id": node_id,
        "active": [],
    }


def latest_todo_state(con, session_id):
    """Return the newest todo evidence on a session's current visible chain.

    message_nodes is a versioned/tree-shaped history, not a flat transcript.
    Abandoned branches and superseded assistant-message versions remain in the
    table, so scanning by rowid can prove the wrong thing. sessions.main_chain_id
    is the visible head; following parent links restricts evidence to what the
    live session would actually continue from. Compactions do not preserve the
    pre-compaction tool call as the latest structured row, but the continuation
    system message carries the last todo list forward.
    """
    nodes = current_chain_nodes(con, session_id)
    if nodes is None:
        return unknown_todo_state("no current main chain")

    for node_id, rowid, text in chain_messages(con, session_id, nodes):
        if "todo_write" not in text and "last_todo_list" not in text:
            continue
        try:
            message = json.loads(text)
        except Exception:
            continue

        if message.get("role") == "assistant":
            for tool_call in message.get("tool_calls") or []:
                if tool_call.get("name") != "todo_write":
                    continue
                todos = tool_arguments(tool_call).get("todos")
                if isinstance(todos, list):
                    return classify_todos(todos, "todo_write", rowid, node_id)

        content = message.get("content")
        if (
            message.get("role") == "system"
            and isinstance(content, str)
            and content.startswith(CONTINUATION_PREFIX)
            and "<last_todo_list>" in content
        ):
            todos = parse_summary_todos(content)
            if todos is None:
                return unknown_todo_state("summary-unparseable", rowid, node_id)
            return classify_todos(todos, "summary", rowid, node_id)

    return {
        "state": "none",
        "source": "none",
        "active_count": 0,
        "total": 0,
        "rowid": None,
        "node_id": None,
        "active": [],
    }
