#!/usr/bin/env python3
"""Classify visible Herdr tabs as safe, reviewable, or protected for tab.settle.

This script is deliberately read-only. It never settles, closes, parks, kills,
or removes anything; the caller decides what to do with the classification.
"""

import json
import os
import subprocess
import sys
import time
from pathlib import Path

from devin_sessions import connect_sessions_db, herdr_terminal_records, latest_todo_state, map_live_sessions

MIN_AGE_MS = 30 * 60 * 1000


def unique(items):
    result = []
    for item in items:
        if item and item not in result:
            result.append(item)
    return result


def core_status_age_ms(core, now_ms):
    try:
        status_ms = float(core.get("status_ms") or 0)
    except Exception:
        status_ms = 0
    if status_ms <= 0:
        return None
    return max(0, now_ms - status_ms)


def load_app_model():
    return json.loads(subprocess.check_output(["herdr-app", "ls"], text=True, stderr=subprocess.DEVNULL))


def terminal_label(core, terminal, fallback):
    return terminal.get("name") or core.get("name") or fallback


def classify_tab(space, tab, core_by_address, session_map, todo_cache, con, now_ms):
    terminals = tab.get("terminals") or []
    hard = []
    review = []
    details = []
    devin_count = 0
    nondevin_count = 0
    ages = []
    active_todo_count = 0
    todo_states = []

    for terminal in terminals:
        address = terminal.get("terminal") or ""
        core = core_by_address.get(address) or {}
        labels = core.get("labels") or {}
        pinned = bool(labels.get("herdr.pinned"))
        match = session_map.get(address) or {}
        session = match.get("session")
        name = terminal_label(core, terminal, address or "terminal")
        status = terminal.get("status")
        app = terminal.get("app")
        sub_agents = terminal.get("sub_agents") or []
        dh_ring = labels.get("dh.ring")
        dh_role = labels.get("dh.role")
        age_ms = core_status_age_ms(core, now_ms)
        todo = None

        if age_ms is not None:
            ages.append(age_ms)

        if app == "devin":
            devin_count += 1
            if pinned:
                hard.append(f"{name}: pinned")
            if labels.get("dh.company") == "true" and dh_ring and dh_ring != "worker":
                hard.append(f"{name}: standing DH {dh_role or dh_ring}")
            if sub_agents:
                hard.append(f"{name}: has sub-agents")
            if status in ("working", "blocked"):
                hard.append(f"{name}: {status}")
            elif status not in ("done", "idle"):
                hard.append(f"{name}: no finished agent status")

            if not session:
                hard.append(f"{name}: cannot prove its live Devin session")
                todo = {
                    "state": "unknown",
                    "source": "no live session proof",
                    "active_count": None,
                    "total": None,
                    "active": [],
                }
            elif match.get("match_count", 1) != 1:
                hard.append(f"{name}: ambiguous live Devin session mapping")
                todo = {
                    "state": "unknown",
                    "source": "ambiguous live session proof",
                    "active_count": None,
                    "total": None,
                    "active": [],
                }
            else:
                if session not in todo_cache:
                    try:
                        todo_cache[session] = latest_todo_state(con, session)
                    except Exception as exc:
                        todo_cache[session] = {
                            "state": "unknown",
                            "source": f"todo scan failed: {exc}",
                            "active_count": None,
                            "total": None,
                            "active": [],
                        }
                todo = todo_cache[session]
                todo_states.append(todo.get("state"))
                if todo.get("state") == "active":
                    count = todo.get("active_count") or 0
                    active_todo_count += count
                    hard.append(f"{name}: {count} active todo{'s' if count != 1 else ''}")
                elif todo.get("state") == "unknown":
                    hard.append(f"{name}: todo state unknown")

            if age_ms is None:
                review.append(f"{name}: finish age unknown")
            elif age_ms < MIN_AGE_MS:
                review.append(f"{name}: finished only {int(age_ms // 60000)}m ago")
        else:
            nondevin_count += 1

        details.append({
            "terminal": address,
            "name": name,
            "status": status,
            "app": app,
            "session": session,
            "session_match_count": match.get("match_count"),
            "pinned": pinned,
            "dh_ring": dh_ring,
            "dh_role": dh_role,
            "sub_agent_count": len(sub_agents),
            "age_minutes": None if age_ms is None else round(age_ms / 60000, 1),
            "todo": todo,
        })

    if not terminals:
        tier = "ignored"
        hard.append("empty tab")
    elif devin_count == 0:
        tier = "ignored"
    elif tab.get("settled"):
        tier = "settled"
    else:
        if space.get("machine"):
            hard.append("remote machine cannot be inspected locally")
        if space.get("active") and tab.get("active"):
            hard.append("current tab")
        if hard:
            tier = "protected"
        else:
            if len(terminals) > 1:
                review.append("multi-pane tab")
            if nondevin_count:
                review.append("contains a non-agent pane")
            tier = "review" if review else "safe"

    hard = unique(hard)
    review = unique(review)
    min_age_ms = min(ages) if ages else None
    first_devin = next((item for item in details if item.get("app") == "devin"), details[0] if details else {})
    return {
        "space": space.get("name"),
        "space_id": space.get("id"),
        "machine": space.get("machine"),
        "tab": tab.get("name"),
        "tab_id": tab.get("id"),
        "tier": tier,
        "current": bool(space.get("active") and tab.get("active")),
        "settled": bool(tab.get("settled")),
        "active_in_space": bool(tab.get("active")),
        "age_minutes": None if min_age_ms is None else round(min_age_ms / 60000, 1),
        "hard_reasons": hard,
        "review_reasons": review,
        "active_todo_count": active_todo_count,
        "todo_states": sorted(set(todo_states)),
        "title": first_devin.get("name") or tab.get("name"),
        "terminals": details,
    }


def build_report(home):
    now_ms = time.time() * 1000
    app = load_app_model()
    records = herdr_terminal_records(home)
    core_by_address = {record.get("address"): record for record in records.values()}
    session_map = map_live_sessions(home)
    con = connect_sessions_db(home)
    todo_cache = {}
    tabs = []
    try:
        for space in app.get("spaces") or []:
            for tab in space.get("tabs") or []:
                tabs.append(classify_tab(space, tab, core_by_address, session_map, todo_cache, con, now_ms))
    finally:
        con.close()

    visible = [item for item in tabs if item["tier"] != "ignored"]
    counts = {"safe": 0, "review": 0, "protected": 0, "settled": 0, "ignored": 0}
    for item in tabs:
        counts[item["tier"]] = counts.get(item["tier"], 0) + 1

    tier_order = {"safe": 0, "review": 1, "protected": 2, "settled": 3}
    visible.sort(key=lambda item: (
        tier_order.get(item["tier"], 9),
        -(item.get("age_minutes") or 0),
        item.get("space") or "",
        item.get("tab") or "",
    ))
    return {
        "ok": True,
        "generated_at": int(time.time()),
        "min_age_minutes": MIN_AGE_MS // 60000,
        "counts": counts,
        "tabs": visible,
    }


def main():
    home = Path(os.environ.get("HOME") or str(Path.home()))
    try:
        print(json.dumps(build_report(home)))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": f"settle scan failed: {exc}"}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
