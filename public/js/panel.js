// The menu, pause and result box that covers the playing area in the arcade games.
const $ = (id) => document.getElementById(id);

/**
 * actions: [label, function] pairs; the first is the main button.
 * cup: { teams, round } to show progress. levels: whether to offer quick matches.
 */
export function showPanel(title, text, actions, { cup = null, levels = false } = {}) {
  $("title").textContent = title;
  $("text").textContent = text;
  $("rounds").hidden = !cup;
  if (cup)
    $("rounds").replaceChildren(...cup.teams.map((team, i) => {
      const dot = document.createElement("li");
      dot.className = i < cup.round ? "won" : i === cup.round ? "now" : "";
      dot.setAttribute("aria-label", `${team.name}${i < cup.round ? ", beaten" : i === cup.round ? ", next" : ""}`);
      return dot;
    }));
  $("actions").replaceChildren(...actions.map(([label, action], i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = i ? "plain" : "";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  }));
  $("levels").hidden = !levels;
  $("panel").hidden = false;
  $("pause").disabled = true;
}

export function hidePanel() {
  $("panel").hidden = true;
  $("pause").disabled = false;
  document.activeElement?.blur();
}
