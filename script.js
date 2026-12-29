"use strict";
const KEY = "habitGarden";

// ---------- Dates and streaks ----------
// "2026-12-29" in the user's own time zone
function dateKey(date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function daysAgo(n, from = new Date()) {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() - n, 12);
}

// Count back day by day. A streak stays alive until today is over.
function currentStreak(done, now = new Date()) {
  const days = new Set(done);
  let i = days.has(dateKey(now)) ? 0 : 1;
  let streak = 0;
  while (days.has(dateKey(daysAgo(i, now)))) { streak++; i++; }
  return streak;
}

function bestStreak(done) {
  const days = new Set(done);
  let best = 0;
  for (const day of days) {
    const [y, m, d] = day.split("-").map(Number);
    best = Math.max(best, currentStreak(done, new Date(y, m - 1, d, 12)));
  }
  return best;
}

function plantFor(streak) {
  if (streak >= 30) return { icon: "🌳", name: "Tree", next: null };
  if (streak >= 7) return { icon: "🌸", name: "Flower", next: 30 };
  if (streak >= 4) return { icon: "🪴", name: "Plant", next: 7 };
  if (streak >= 2) return { icon: "🌱", name: "Sprout", next: 4 };
  return { icon: "🌰", name: "Seed", next: 2 };
}

function isValid(data) {
  return Array.isArray(data) && data.every(h =>
    h && typeof h.id === "string" && typeof h.name === "string" &&
    Array.isArray(h.done) && h.done.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d)));
}

// ---------- App ----------
function startApp() {
  const $ = id => document.getElementById(id);
  let habits = load();

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return isValid(data) ? data : [];
    } catch {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(habits));
    } catch {
      say("Could not save. Check your browser's storage settings.");
    }
  }

  // Creates an element. textContent keeps user text safe from code injection.
  function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  function say(text, undo) {
    $("message").textContent = text;
    if (!undo) return;
    const button = el("button", "Undo", "quiet");
    button.onclick = undo;
    $("message").append(button);
  }

  function card(habit, grownId) {
    const today = dateKey(new Date());
    const isDone = habit.done.includes(today);
    const streak = currentStreak(habit.done);
    const plant = plantFor(streak);

    const item = el("li", "", "habit");
    const icon = el("div", plant.icon, habit.id === grownId ? "plant grow" : "plant");
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", plant.name);

    const next = plant.next ? `${plant.next - streak} more to grow` : "Fully grown";

    const week = el("div", "", "week");
    for (let i = 6; i >= 0; i--) {
      const date = daysAgo(i);
      const ticked = habit.done.includes(dateKey(date));
      const day = el("span", date.toLocaleDateString("en", { weekday: "narrow" }), ticked ? "done" : "");
      day.title = `${dateKey(date)}: ${ticked ? "done" : "not done"}`;
      week.append(day);
    }

    const doneButton = el("button", isDone ? "✓ Done" : "Done today");
    doneButton.disabled = isDone;
    doneButton.onclick = () => {
      // Read the date again in case midnight has passed
      const now = dateKey(new Date());
      if (!habit.done.includes(now)) habit.done.push(now);
      save();
      say(`${habit.name}: watered for today.`);
      render(habit.id);
    };

    const remove = el("button", "Delete", "quiet");
    remove.onclick = () => {
      const index = habits.indexOf(habit);
      habits.splice(index, 1);
      save();
      render();
      say(`Deleted "${habit.name}".`, () => {
        habits.splice(index, 0, habit);
        save();
        render();
        say("Habit restored.");
      });
    };

    const actions = el("div", "", "actions");
    actions.append(doneButton, remove);
    item.append(icon, el("h2", habit.name),
      el("p", `🔥 ${streak} day streak`),
      el("p", next, "info"), week, actions);
    return item;
  }

  function render(grownId) {
    const today = dateKey(new Date());
    $("list").replaceChildren(...habits.map(h => card(h, grownId)));
    $("empty").hidden = habits.length > 0;
    $("today").textContent = `${habits.filter(h => h.done.includes(today)).length}/${habits.length}`;
    $("best").textContent = Math.max(0, ...habits.map(h => bestStreak(h.done)));
    $("total").textContent = habits.reduce((sum, h) => sum + h.done.length, 0);
  }

  $("form").onsubmit = event => {
    event.preventDefault();
    const name = $("name").value.trim();
    if (!name) return say("Type a habit name first.");
    if (habits.some(h => h.name.toLowerCase() === name.toLowerCase())) {
      return say("That habit is already in your garden.");
    }
    habits.push({ id: `${Date.now()}-${Math.random()}`, name, done: [] });
    save();
    $("form").reset();
    say(`Planted "${name}".`);
    render();
  };

  $("export").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(habits)], { type: "application/json" }));
    link.download = "habit-garden-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  $("import").onclick = () => $("file").click();
  $("file").onchange = async () => {
    try {
      const data = JSON.parse(await $("file").files[0].text());
      if (!isValid(data)) throw new Error("Wrong format");
      const old = habits;
      habits = data;
      save();
      render();
      say("Backup imported.", () => { habits = old; save(); render(); say("Import undone."); });
    } catch {
      say("That file is not a Habit Garden backup.");
    }
    $("file").value = "";
  };

  // Refresh when you come back to the tab, for example the next morning
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  render();
}

if (typeof document !== "undefined") startApp();
if (typeof module !== "undefined") module.exports = { dateKey, currentStreak, bestStreak, plantFor, isValid };
