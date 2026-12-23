import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, focused, props, theme } from "herdr";

const compact = (text, max = 118) => {
  const one = String(text ?? "").replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};

const lineCount = (text) => String(text ?? "").split("\n").filter((line, index, lines) => index < lines.length - 1 || line).length;

export default class CopyPick extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    this.copied = null;
    this.loading = true;
    if (checking()) {
      this.loading = false;
      this.data = { ok: true, session: { title: "Copy agent output", id: "check" }, commands: [], texts: [] };
      return;
    }
    this.load(cx);
  }

  load(cx) {
    const terminal = props()?.terminal ?? focused()?.terminal;
    this.loading = true;
    this.error = null;
    if (!terminal) {
      this.loading = false;
      this.error = "no focused terminal";
      cx.notify();
      return;
    }
    cx.notify();
    cx.spawn(async (taskCx) => {
      const script = `${appHome()}/scripts/copy_commands.py`;
      const result = await exec("python3", [script, terminal])
        .catch((error) => ({ code: 1, stdout: "", stderr: String(error) }));
      try {
        this.data = JSON.parse(result.stdout || "{}");
        if (result.code !== 0 && !this.data.error) this.data = { error: result.stderr || "copy helper failed" };
        this.error = this.data.error ?? null;
      } catch (error) {
        this.data = null;
        this.error = `copy helper returned invalid data: ${error}`;
      }
      this.loading = false;
      taskCx.notify();
    });
  }

  copy(cx, text, key) {
    if (!text) return;
    cx.write_to_clipboard(text);
    this.copied = key;
    cx.notify();
    cx.timer.after(1400, (timerCx) => {
      if (this.copied !== key) return;
      this.copied = null;
      timerCx.notify();
    });
  }

  smallButton(t, id, label, onClick, primary = false) {
    return div()
      .id(id)
      .px(7)
      .py(3)
      .rounded(5)
      .flex_none()
      .text_size(10)
      .text_color(primary ? t.accent : t.muted)
      .bg(primary ? `${t.accent}22` : t.hover)
      .border(1)
      .border_color(primary ? t.accent : t.border)
      .cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click((event, cx) => {
        cx.stop_propagation();
        onClick(event, cx);
      })
      .child(label);
  }

  statusColor(t, status) {
    if (status === "completed") return t.done;
    if (status === "failed" || status === "error") return t.blocked;
    if (status === "in_progress" || status === "running") return t.working;
    return t.dim;
  }

  commandRow(t, item, index) {
    const commandKey = `${item.id}:command`;
    const outputKey = `${item.id}:output`;
    const bothKey = `${item.id}:both`;
    const hasOutput = Boolean(item.output);
    const lines = lineCount(item.command);
    return h_flex()
      .id(`copy-cmd-${item.id}`)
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
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.copy(cx, item.command, commandKey))
      .child(div().size(7).flex_none().rounded_full().bg(this.statusColor(t, item.status)))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(11.5).text_color(t.foreground).child(compact(item.command)))
        .child(div().truncate().text_size(9.5).text_color(t.dim).child(`${item.status} · ${lines} line${lines === 1 ? "" : "s"}${hasOutput ? " · output available" : ""}${item.output_clipped ? " · output clipped" : ""}`)))
      .child(this.smallButton(t, `copy-command-${index}`, this.copied === commandKey ? "Copied" : "Cmd", (_e, cx) => this.copy(cx, item.command, commandKey), true))
      .when(hasOutput, (el) => el
        .child(this.smallButton(t, `copy-output-${index}`, this.copied === outputKey ? "Copied" : "Out", (_e, cx) => this.copy(cx, item.output, outputKey)))
        .child(this.smallButton(t, `copy-both-${index}`, this.copied === bothKey ? "Copied" : "Both", (_e, cx) => this.copy(cx, `${item.command}\n\n${item.output}`, bothKey))));
  }

  textRow(t, item, index) {
    const key = `${item.id}:text`;
    return h_flex()
      .id(`copy-text-${item.id}`)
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
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.copy(cx, item.text, key))
      .child(div().size(7).flex_none().rounded_full().bg(t.accent))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(11.5).text_color(t.foreground).child(compact(item.text)))
        .child(div().text_size(9.5).text_color(t.dim).child(item.text_clipped ? "agent text · clipped" : "agent text")))
      .child(this.smallButton(t, `copy-agent-text-${index}`, this.copied === key ? "Copied" : "Copy", (_e, cx) => this.copy(cx, item.text, key), true));
  }

  section(t, label, count) {
    return h_flex().h(22).px(2).mt(4).flex_none().items_center().gap(6)
      .text_size(10.5).font_medium().text_color(t.dim)
      .child(label)
      .child(div().text_color(t.dim).child(String(count)));
  }

  render(cx) {
    const t = theme();
    const data = this.data;
    const commands = data?.commands ?? [];
    const texts = data?.texts ?? [];
    const rows = [];

    if (this.loading) {
      rows.push(div().p(10).text_size(12).text_color(t.muted).child("Reading this agent's session…"));
    } else if (this.error) {
      rows.push(v_flex().m(10).p(10).gap(6).rounded(8).bg(t.surface).border(1).border_color(t.border)
        .child(div().text_size(12.5).font_medium().text_color(t.foreground).child("No copyable Devin session found"))
        .child(div().text_size(11.5).text_color(t.muted).child(this.error))
        .child(div().text_size(10.5).text_color(t.dim).child("This picker currently works for live Devin terminals on this computer.")));
    } else {
      if (commands.length) {
        rows.push(this.section(t, "Commands", commands.length));
        rows.push(...commands.map((item, index) => this.commandRow(t, item, index)));
      }
      if (texts.length) {
        rows.push(this.section(t, "Agent text", texts.length));
        rows.push(...texts.map((item, index) => this.textRow(t, item, index)));
      }
      if (!commands.length && !texts.length) {
        rows.push(div().p(10).text_size(12).text_color(t.muted).child("No copyable commands or agent text yet."));
      }
    }

    const title = data?.session?.title ?? "Copy agent output";
    const session = data?.session?.id;
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.popover)
      .text_size(12.5)
      .child(h_flex().h(42).px(10).flex_none().items_center().gap(8)
        .child(v_flex().flex_1().min_w(0).gap(1)
          .child(div().truncate().text_size(12.5).font_semibold().text_color(t.foreground).child(title))
          .child(div().truncate().text_size(9.5).text_color(t.dim).child(session ? `${session} · click a row to copy its command` : "click a row to copy")))
        .child(this.smallButton(t, "copy-pick-refresh", "Refresh", (_e, cx) => this.load(cx)))
        .child(this.smallButton(t, "copy-pick-close", "Close", () => closeOverlay(props()?.overlay))))
      .child(div().h(1).flex_none().bg(t.border))
      .child(v_flex().flex_1().min_h(0).p(6).overflow_y_scrollbar().children(rows));
  }
}
