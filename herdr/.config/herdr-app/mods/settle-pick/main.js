import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, props, run, theme } from "herdr";

const compact = (text, max = 112) => {
  const one = String(text ?? "").replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};

const ageLabel = (minutes) => {
  if (minutes === null || minutes === undefined) return "age unknown";
  const mins = Math.max(0, Math.round(minutes));
  if (mins < 60) return `${mins}m old`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h old`;
  return `${Math.floor(hours / 24)}d old`;
};

export default class SettlePick extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    this.loading = true;
    this.scanning = false;
    this.notice = null;
    this.showProtected = false;
    this.showSettled = false;
    if (checking()) {
      this.loading = false;
      this.data = {
        ok: true,
        min_age_minutes: 30,
        counts: { safe: 1, review: 0, protected: 0, settled: 0 },
        tabs: [{
          space: "example", space_id: "space", tab: "finished-worker", tab_id: "tab", tier: "safe",
          age_minutes: 120, hard_reasons: [], review_reasons: [], active_todo_count: 0,
          todo_states: ["complete"], terminals: [{ terminal: "t1", name: "finished-worker", status: "done", app: "devin", session: "example-session", todo: { state: "complete", active_count: 0, total: 3 } }],
        }],
      };
      return;
    }
    this.load(cx);
  }

  async scan() {
    const script = `${appHome()}/scripts/settle_candidates.py`;
    const result = await exec("python3", [script], { timeout: 15000 })
      .catch((error) => ({ code: 1, stdout: "", stderr: String(error) }));
    try {
      const data = JSON.parse(result.stdout || "{}");
      if (!data.ok && !data.error) data.error = result.stderr || "settle scan failed";
      return data;
    } catch (error) {
      return { ok: false, error: `settle scan returned invalid data: ${error}` };
    }
  }

  load(cx, after) {
    if (this.scanning) return;
    this.scanning = true;
    this.loading = true;
    this.error = null;
    cx.notify();
    cx.spawn(async (taskCx) => {
      const data = await this.scan();
      this.data = data;
      this.error = data.ok === false ? data.error ?? "settle scan failed" : null;
      this.scanning = false;
      this.loading = false;
      taskCx.notify();
      if (after) after(data, taskCx);
    });
  }

  canSettle(item) {
    return item && !item.settled && !item.current && (item.tier === "safe" || item.tier === "review") && !(item.hard_reasons ?? []).length;
  }

  settleOne(item, cx) {
    if (!item || this.scanning) return;
    this.notice = null;
    this.load(cx, (data, taskCx) => {
      const fresh = (data.tabs ?? []).find((tab) => tab.tab_id === item.tab_id);
      if (!fresh) {
        this.notice = `${item.tab} is no longer visible.`;
      } else if (!this.canSettle(fresh)) {
        this.notice = `Not settled: ${(fresh.hard_reasons ?? [])[0] ?? "it is no longer settle-safe"}.`;
      } else {
        run("tab.settle", { id: fresh.tab_id });
        fresh.tier = "settled";
        fresh.settled = true;
        this.notice = `Settled ${fresh.tab}. It is still running.`;
      }
      taskCx.notify();
    });
  }

  settleAllSafe(cx) {
    if (this.scanning) return;
    this.notice = null;
    this.load(cx, (data, taskCx) => {
      const targets = (data.tabs ?? []).filter((item) => item.tier === "safe" && this.canSettle(item));
      if (!targets.length) {
        this.notice = "No currently safe tabs to settle.";
      } else {
        for (const item of targets) {
          run("tab.settle", { id: item.tab_id });
          item.tier = "settled";
          item.settled = true;
        }
        this.notice = `Settled ${targets.length} safe tab${targets.length === 1 ? "" : "s"}. They are still running.`;
      }
      taskCx.notify();
    });
  }

  bringBack(item, cx) {
    if (!item) return;
    run("tab.unsettle", { id: item.tab_id });
    this.notice = `Brought ${item.tab} back.`;
    this.load(cx);
  }

  openItem(item) {
    if (!item) return;
    if (item.space_id) run("space.select", { id: item.space_id });
    run("tab.select", { id: item.tab_id });
    closeOverlay(props()?.overlay);
  }

  smallButton(t, id, label, onClick, primary = false, disabled = false) {
    return div()
      .id(id)
      .px(7)
      .py(3)
      .rounded(5)
      .flex_none()
      .text_size(10)
      .text_color(disabled ? t.dim : primary ? t.accent : t.muted)
      .bg(disabled ? t.surface : primary ? `${t.accent}22` : t.hover)
      .border(1)
      .border_color(disabled ? t.border : primary ? t.accent : t.border)
      .when(!disabled, (el) => el.cursor_pointer().hover((s) => s.text_color(t.foreground)).on_click((event, cx) => {
        cx.stop_propagation();
        onClick(event, cx);
      }))
      .child(label);
  }

  section(t, id, label, count, open, toggle) {
    return h_flex().id(id).h(22).px(2).mt(4).flex_none().items_center().gap(6)
      .text_size(10.5).font_medium().text_color(t.dim)
      .when(toggle, (el) => el.cursor_pointer().hover((s) => s.text_color(t.foreground)).on_click(toggle))
      .child(toggle ? (open ? "▾" : "▸") : "")
      .child(label)
      .child(div().text_color(t.dim).child(String(count)));
  }

  todoSummary(item) {
    if (item.active_todo_count) return `${item.active_todo_count} active todo${item.active_todo_count === 1 ? "" : "s"}`;
    const states = item.todo_states ?? [];
    if (states.includes("complete")) return "todos complete";
    if (states.includes("none")) return "no todo list";
    if (states.includes("unknown")) return "todo state unknown";
    return "no todo evidence";
  }

  row(t, item, index) {
    const first = (item.terminals ?? []).find((terminal) => terminal.app === "devin") ?? (item.terminals ?? [])[0] ?? {};
    const reasons = [...(item.hard_reasons ?? []), ...(item.review_reasons ?? [])];
    const activeTodo = (first.todo?.active ?? [])[0];
    const can = this.canSettle(item);
    const statusColor = first.status === "working" ? t.working : first.status === "blocked" ? t.blocked : first.status === "done" ? t.done : t.dim;
    return h_flex()
      .id(`settle-row-${item.tab_id}-${index}`)
      .px(8)
      .py(6)
      .mb(4)
      .rounded(7)
      .gap(7)
      .flex_none()
      .items_center()
      .bg(t.surface)
      .border(1)
      .border_color(t.border)
      .child(div().size(7).flex_none().rounded_full().bg(statusColor))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(11.5).text_color(t.foreground).child(item.tab ?? first.name ?? "agent tab"))
        .child(div().truncate().text_size(9.5).text_color(t.dim).child(`${item.space ?? "space"} · ${first.status ?? "no status"} · ${ageLabel(item.age_minutes)} · ${this.todoSummary(item)}${first.session ? ` · ${first.session}` : ""}`))
        .when(reasons.length > 0, (el) => el.child(div().truncate().text_size(9.5).text_color((item.hard_reasons ?? []).length ? t.blocked : t.working).child(compact(reasons.join(" · "), 150))))
        .when(Boolean(activeTodo), (el) => el.child(div().truncate().text_size(9.5).text_color(t.blocked).child(`active todo: ${compact(activeTodo, 130)}`))))
      .child(this.smallButton(t, `open-${index}`, "Open", () => this.openItem(item)))
      .when(item.tier === "settled", (el) => el.child(this.smallButton(t, `bring-back-${index}`, "Bring back", (_e, cx) => this.bringBack(item, cx), true)))
      .when(item.tier !== "settled", (el) => el.child(this.smallButton(t, `settle-${index}`, "Settle", (_e, cx) => this.settleOne(item, cx), item.tier === "safe", !can)));
  }

  render(cx) {
    const t = theme();
    const data = this.data;
    const tabs = data?.tabs ?? [];
    const safe = tabs.filter((item) => item.tier === "safe");
    const review = tabs.filter((item) => item.tier === "review");
    const protectedTabs = tabs.filter((item) => item.tier === "protected");
    const settled = tabs.filter((item) => item.tier === "settled");
    const rows = [];

    if (this.loading && !data) {
      rows.push(div().p(10).text_size(12).text_color(t.muted).child("Checking finished agents and their todo state…"));
    } else if (this.error) {
      rows.push(v_flex().m(10).p(10).gap(6).rounded(8).bg(t.surface).border(1).border_color(t.border)
        .child(div().text_size(12.5).font_medium().text_color(t.foreground).child("Could not inspect agent sessions"))
        .child(div().text_size(11.5).text_color(t.muted).child(this.error)));
    } else {
      rows.push(div().px(2).pb(5).text_size(10).text_color(t.dim)
        .child(`Safe means unpinned, not standing, finished at least ${data?.min_age_minutes ?? 30}m, exactly mapped to a live local Devin session, and with no pending or in-progress todos. Every click re-scans first.`));
      if (safe.length) {
        rows.push(this.section(t, "safe-heading", "Safe to settle", safe.length));
        rows.push(...safe.map((item, index) => this.row(t, item, index)));
      }
      if (review.length) {
        rows.push(this.section(t, "review-heading", "Needs review", review.length));
        rows.push(...review.map((item, index) => this.row(t, item, `r${index}`)));
      }
      if (protectedTabs.length) {
        rows.push(this.section(t, "protected-heading", "Protected", protectedTabs.length, this.showProtected, () => { this.showProtected = !this.showProtected; cx.notify(); }));
        if (this.showProtected) rows.push(...protectedTabs.map((item, index) => this.row(t, item, `p${index}`)));
      }
      if (settled.length) {
        rows.push(this.section(t, "settled-heading", "Settled", settled.length, this.showSettled, () => { this.showSettled = !this.showSettled; cx.notify(); }));
        if (this.showSettled) rows.push(...settled.map((item, index) => this.row(t, item, `s${index}`)));
      }
      if (!safe.length && !review.length && !protectedTabs.length && !settled.length) {
        rows.push(div().p(10).text_size(12).text_color(t.muted).child("No Devin agent tabs found."));
      }
    }

    const counts = { safe: safe.length, review: review.length, protected: protectedTabs.length, settled: settled.length };
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.popover)
      .text_size(12.5)
      .child(h_flex().h(42).px(10).flex_none().items_center().gap(8)
        .child(v_flex().flex_1().min_w(0).gap(1)
          .child(div().truncate().text_size(12.5).font_semibold().text_color(t.foreground).child("Settle finished agents"))
          .child(div().truncate().text_size(9.5).text_color(t.dim).child(`${counts.safe ?? 0} safe · ${counts.review ?? 0} review · ${counts.protected ?? 0} protected · ${counts.settled ?? 0} settled${this.scanning ? " · scanning…" : ""}`)))
        .child(this.smallButton(t, "settle-all-safe", `Settle ${safe.length} safe`, (_e, cx) => this.settleAllSafe(cx), true, !safe.length || this.scanning))
        .child(this.smallButton(t, "settle-pick-refresh", "Refresh", (_e, cx) => this.load(cx), false, this.scanning))
        .child(this.smallButton(t, "settle-pick-close", "Close", () => closeOverlay(props()?.overlay))))
      .when(Boolean(this.notice), (el) => el.child(div().px(10).py(5).flex_none().text_size(10.5).text_color(t.accent).child(this.notice)))
      .child(div().h(1).flex_none().bg(t.border))
      .child(v_flex().flex_1().min_h(0).p(6).overflow_y_scrollbar().children(rows));
  }
}
