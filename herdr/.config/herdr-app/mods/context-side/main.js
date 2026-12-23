import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, props, run, setAgentOrder, spaces, terminals, theme } from "herdr";

const DEFAULT_DH_SPACES = ["dh-company", "websites"];
const SECTIONS = [
  { key: "blocked", label: "Needs you" },
  { key: "done", label: "Done" },
  { key: "working", label: "Working" },
  { key: "idle", label: "Idle" },
];
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

const clean = (s) => String(s ?? "")
  .replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "")
  .trim();

const alpha = (color, suffix) => typeof color === "string" && color.startsWith("#") ? color + suffix : color;

export default class ContextSide extends View {
  init(_props, cx) {
    this.idleOpen = false;
    this.hovered = null;
    try {
      this.idleOpen = localStorage.getItem(`context-side.${this.lens()}.idle-open`) === "true";
    } catch {}
    if (!checking()) {
      cx.timer.after(150, (timerCx) => {
        this.ensureLens();
        timerCx.notify();
      });
    }
  }

  lens() {
    return props()?.lens === "dh" ? "dh" : "home";
  }

  title() {
    return props()?.title ?? (this.lens() === "dh" ? "Digital Harbor" : "Home");
  }

  configuredDhSpaces() {
    const configured = props()?.dh_spaces ?? DEFAULT_DH_SPACES;
    return new Set(Array.isArray(configured) ? configured : DEFAULT_DH_SPACES);
  }

  model() {
    const allSpaces = spaces();
    const allAgents = agents();
    const terminalByAddress = new Map(terminals().map((terminal) => [terminal.address, terminal]));
    const configured = this.configuredDhSpaces();
    const dhIds = new Set();

    for (const space of allSpaces) {
      const explicitlyDh = configured.has(space.id) || configured.has(space.name);
      const hasDhEmployee = allAgents.some((agent) => (
        agent.space === space.id
        && terminalByAddress.get(agent.address)?.labels?.["dh.company"] === "true"
      ));
      if (explicitlyDh || hasDhEmployee) dhIds.add(space.id);
    }

    const inLens = (space) => this.lens() === "dh" ? dhIds.has(space.id) : !dhIds.has(space.id);
    const orderList = props()?.space_order ?? [];
    const rank = (space) => {
      const indexes = [orderList.indexOf(space.name), orderList.indexOf(space.id)].filter((index) => index >= 0);
      return indexes.length ? Math.min(...indexes) : orderList.length;
    };
    const settledTabs = new Set(allSpaces.flatMap((space) => (space.tabs ?? []).filter((tab) => tab.settled).map((tab) => tab.id)));
    const visibleSpaces = allSpaces.filter(inLens).sort((a, b) => rank(a) - rank(b));
    const visibleIds = new Set(visibleSpaces.map((space) => space.id));
    const visibleAgents = allAgents.filter((agent) => visibleIds.has(agent.space) && !settledTabs.has(agent.tab));
    const active = allSpaces.find((space) => space.active) ?? null;
    return { allSpaces, allAgents, visibleSpaces, visibleIds, visibleAgents, active };
  }

  ensureLens() {
    const model = this.model();
    if (!model.visibleSpaces.length) return;
    if (!model.active || !model.visibleIds.has(model.active.id)) {
      run("space.select", { id: model.visibleSpaces[0].id });
    }
  }

  button(t, id, label, action, primary = false) {
    return h_flex()
      .id(id)
      .px(7)
      .py(3)
      .rounded(5)
      .flex_none()
      .items_center()
      .bg(primary ? alpha(t.accent, "26") : t.hover)
      .border(1)
      .border_color(primary ? t.accent : t.border)
      .text_size(10)
      .text_color(primary ? t.accent : t.muted)
      .cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click(action)
      .child(label);
  }

  statusMark(t, status) {
    if (status === "idle") {
      return div().size(7).mx(3).flex_none().rounded_full().border(1.5).border_color(t.idle ?? t.dim);
    }
    return div().size(7).mx(3).flex_none().rounded_full().bg(t[status] ?? t.dim);
  }

  spaceRow(t, space) {
    const statusColor = space.status ? (t[space.status] ?? t.dim) : t.dim;
    return h_flex()
      .id(`context-space-${space.id}`)
      .h(28)
      .px(8)
      .rounded(7)
      .gap(8)
      .flex_none()
      .items_center()
      .when(space.active, (el) => el.bg(t.selected))
      .when(!space.active, (el) => el.hover((s) => s.bg(t.hover)))
      .cursor_pointer()
      .on_click(() => run("space.select", { id: space.id }))
      .child(div().size(7).flex_none().rounded_full().bg(statusColor))
      .child(div().flex_1().min_w(0).truncate().text_color(space.active ? t.foreground : t.muted).child(space.name))
      .child(div().flex_none().text_size(10).text_color(t.dim).child(String((space.tabs ?? []).filter((tab) => !tab.settled || tab.active).length)));
  }

  agentTitle(agent) {
    const tab = clean(agent.tab_name);
    if (tab && !/^\d+$/.test(tab)) return tab;
    return clean(agent.title) || agent.program?.name || agent.address;
  }

  pinButton(t, agent) {
    return div()
      .id(`context-pin-${agent.address}`)
      .p(2)
      .rounded(4)
      .flex_none()
      .text_color(agent.pinned ? t.accent : t.dim)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(agent.pinned ? "Unpin" : "Pin to the top")
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run("terminal.pin", { terminal: agent.address, pinned: !agent.pinned });
        this.hovered = null;
        cx.notify();
      })
      .child(svg(`mods/workspace-chrome/${agent.pinned ? "pin-off" : "pin"}.svg`).size(12));
  }

  agentRow(t, agent) {
    const machine = agent.address.includes("/") ? agent.address.split("/")[0] : null;
    return h_flex()
      .id(`context-agent-${agent.address}`)
      .h(30)
      .px(7)
      .rounded(7)
      .gap(7)
      .flex_none()
      .items_center()
      .when(agent.focused, (el) => el.bg(t.selected))
      .when(!agent.focused, (el) => el.hover((s) => s.bg(t.hover)))
      .cursor_pointer()
      .on_hover((over, cx) => {
        if (over) this.hovered = agent.address;
        else if (this.hovered === agent.address) this.hovered = null;
        cx.notify();
      })
      .on_click(() => run("pane.focus", { pane: agent.pane }))
      .child(this.statusMark(t, agent.status))
      .child(v_flex().flex_1().min_w(0).gap(1)
        .child(div().truncate().text_size(11.5).text_color(agent.status === "idle" ? t.muted : t.foreground).child(this.agentTitle(agent)))
        .child(div().truncate().text_size(9.5).text_color(t.dim).child(`${agent.space_name} · ${agent.tab_name}`)))
      .when(Boolean(machine), (el) => el.child(div().flex_none().text_size(9).text_color(t.dim).child(machine)))
      .when(agent.pinned || this.hovered === agent.address, (el) => el.child(this.pinButton(t, agent)));
  }

  sectionHeader(t, label, count, status) {
    return h_flex()
      .h(24)
      .px(7)
      .mt(3)
      .flex_none()
      .items_center()
      .gap(6)
      .text_size(10.5)
      .font_medium()
      .text_color(t[status] ?? t.dim)
      .child(label)
      .child(div().text_color(t.dim).child(String(count)));
  }

  idleToggle(t, count) {
    return h_flex()
      .id(`context-idle-toggle-${this.lens()}`)
      .h(28)
      .px(7)
      .mt(3)
      .rounded(7)
      .flex_none()
      .items_center()
      .gap(7)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        this.idleOpen = !this.idleOpen;
        try { localStorage.setItem(`context-side.${this.lens()}.idle-open`, String(this.idleOpen)); } catch {}
        cx.notify();
      })
      .child(this.statusMark(t, "idle"))
      .child(div().flex_1().text_size(11).text_color(t.muted).child(`Idle ${count}`))
      .child(div().text_size(10).text_color(t.dim).child(this.idleOpen ? "hide" : "show"));
  }

  render() {
    const t = theme();
    const model = this.model();
    const orderedAgents = [...model.visibleAgents].sort((a, b) => (
      Number(b.pinned) - Number(a.pinned)
      || (RANK[b.status] ?? 0) - (RANK[a.status] ?? 0)
      || b.seq - a.seq
    ));
    setAgentOrder(orderedAgents.map((agent) => agent.address));

    const otherLayout = props()?.other_layout;
    const otherLabel = props()?.other_label ?? otherLayout;
    const outside = model.active && !model.visibleIds.has(model.active.id);
    const collapseIdle = props()?.collapse_idle !== false;

    const pinnedAgents = orderedAgents.filter((agent) => agent.pinned);
    const unpinnedAgents = orderedAgents.filter((agent) => !agent.pinned);
    const sections = SECTIONS.map((section) => ({
      ...section,
      members: unpinnedAgents.filter((agent) => agent.status === section.key),
    })).filter((section) => section.members.length > 0);

    const agentRows = [];
    if (pinnedAgents.length) {
      agentRows.push(this.sectionHeader(t, "Pinned", pinnedAgents.length, "accent"));
      agentRows.push(...pinnedAgents.map((agent) => this.agentRow(t, agent)));
    }
    for (const section of sections) {
      if (section.key === "idle" && collapseIdle && !this.idleOpen) {
        agentRows.push(this.idleToggle(t, section.members.length));
        continue;
      }
      agentRows.push(this.sectionHeader(t, section.key === "idle" && collapseIdle ? `Idle · ${section.members.length}` : section.label, section.members.length, section.key));
      agentRows.push(...section.members.map((agent) => this.agentRow(t, agent)));
    }
    if (agentRows.length === 0) {
      agentRows.push(div().px(8).py(8).text_size(11).text_color(t.dim).child("No agents in this lens"));
    }

    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .text_size(12.5)
      .child(h_flex().h(36).px(8).flex_none().items_center().gap(7)
        .child(div().text_size(11.5).font_semibold().text_color(t.dim).child(this.title()))
        .child(div().text_size(10).text_color(t.dim).child(`${model.visibleSpaces.length} spaces · ${model.visibleAgents.length} agents`))
        .child(div().flex_1())
        .when(Boolean(otherLayout), (el) => el.child(this.button(t, `context-switch-${this.lens()}`, otherLabel, () => run("layout.switch", { name: otherLayout }), true))))
      .when(Boolean(outside), (el) => el.child(h_flex().mx(8).mb(4).px(7).py(5).rounded(6).flex_none().items_center().gap(6)
        .bg(alpha(t.blocked ?? t.accent, "1f"))
        .border(1)
        .border_color(t.blocked ?? t.accent)
        .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(t.foreground).child(`Showing ${model.active?.name ?? "another space"}`))
        .child(this.button(t, `context-back-${this.lens()}`, "Back", () => this.ensureLens(), true))))
      .child(div().h(24).px(8).flex_none().text_size(10.5).font_medium().text_color(t.dim).child("Spaces"))
      .child(v_flex().px(4).pb(3).flex_none().children(model.visibleSpaces.map((space) => this.spaceRow(t, space))))
      .child(div().h(1).mx(8).my(3).flex_none().bg(t.border))
      .child(div().h(24).px(8).flex_none().text_size(10.5).font_medium().text_color(t.dim).child("Agents"))
      .child(v_flex().flex_1().min_h(0).px(4).pb(8).overflow_y_scrollbar().children(agentRows));
  }
}
