document.documentElement.classList.add("js");

const API = "/api/v1";
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" });
const state = {
  view: "today",
  selectedDate: startOfDay(new Date()),
  visibleMonth: startOfMonth(new Date()),
  calendarSelectedDate: startOfDay(new Date()),
  todayItems: [],
  calendarRows: [],
  routineRows: [],
  tasks: [],
  editingTaskID: null,
  pendingDeleteTask: null,
  routinesDay: WEEKDAYS[new Date().getDay()],
  pomodoro: {
    mode: "focus",
    remaining: 25 * 60,
    endAt: null,
    running: false,
    completed: 0,
    taskId: "",
  },
};

const elements = {
  menuToggle: document.querySelector("#menu-toggle"),
  menuPanel: document.querySelector("#menu-panel"),
  dayName: document.querySelector("#day-name"),
  dayDate: document.querySelector("#day-date"),
  todayButton: document.querySelector("#today-button"),
  todayView: document.querySelector("#today-view"),
  calendarView: document.querySelector("#calendar-view"),
  routinesView: document.querySelector("#routines-view"),
  tasksView: document.querySelector("#tasks-view"),
  pomodoroView: document.querySelector("#pomodoro-view"),
  pomodoroDisplay: document.querySelector("#pomodoro-display"),
  pomodoroModeLabel: document.querySelector("#pomodoro-mode-label"),
  pomodoroProgress: document.querySelector("#pomodoro-progress"),
  pomodoroRing: document.querySelector("#pomodoro-ring"),
  pomodoroStart: document.querySelector("#pomodoro-start"),
  pomodoroReset: document.querySelector("#pomodoro-reset"),
  pomodoroSkip: document.querySelector("#pomodoro-skip"),
  pomodoroStatus: document.querySelector("#pomodoro-status"),
  pomodoroSessions: document.querySelector("#pomodoro-sessions"),
  pomodoroTask: document.querySelector("#pomodoro-task"),
  taskLibrary: document.querySelector("#task-library"),
  tasksEmpty: document.querySelector("#tasks-empty"),
  tasksNotice: document.querySelector("#tasks-notice"),
  deleteTaskDialog: document.querySelector("#delete-task-dialog"),
  deleteTaskTitle: document.querySelector("#delete-task-title"),
  deleteTaskError: document.querySelector("#delete-task-error"),
  confirmDeleteTask: document.querySelector("#confirm-delete-task"),
  cancelDeleteTask: document.querySelector("#cancel-delete-task"),
  todayTasks: document.querySelector("#today-tasks"),
  todayEmpty: document.querySelector("#today-empty"),
  todayProgress: document.querySelector("#today-progress"),
  todayProgressBar: document.querySelector("#today-progress-bar"),
  todayNotice: document.querySelector("#today-notice"),
  monthTitle: document.querySelector("#month-title"),
  calendarGrid: document.querySelector("#calendar-grid"),
  calendarTasks: document.querySelector("#calendar-tasks"),
  calendarEmpty: document.querySelector("#calendar-empty"),
  selectedDayTitle: document.querySelector("#selected-day-title"),
  selectedDayCount: document.querySelector("#selected-day-count"),
  routineForm: document.querySelector("#routine-form"),
  routineDays: document.querySelector("#routine-days"),
  routineListDay: document.querySelector("#routine-list-day"),
  routineList: document.querySelector("#routine-list"),
  routineEmpty: document.querySelector("#routines-empty"),
  routineCount: document.querySelector("#routine-count"),
  globalNotice: document.querySelector("#global-notice"),
};

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
    ? parsed
    : null;
}

function field(row, ...names) {
  for (const name of names) {
    if (row && Object.prototype.hasOwnProperty.call(row, name)) return row[name];
  }
  return undefined;
}

function unwrapPgValue(value) {
  if (!value || typeof value !== "object" || !("Valid" in value)) return value;
  if (!value.Valid) return null;
  return value.Int64 ?? value.Int32 ?? value.String ?? value.Time ?? value.Bool ?? null;
}

function normalizeDate(value) {
  const unwrapped = unwrapPgValue(value);
  if (typeof unwrapped === "string") return unwrapped.slice(0, 10);
  if (unwrapped && typeof unwrapped === "object" && "Time" in unwrapped) {
    return String(unwrapped.Time).slice(0, 10);
  }
  return "";
}

function normalizedTask(row) {
  return {
    id: Number(field(row, "ScheduledTaskID", "scheduled_task_id", "scheduledTaskID")),
    taskId: Number(field(row, "TaskID", "task_id", "taskID")),
    name: String(field(row, "Name", "name", "TaskName", "task_name") ?? "Activity"),
    weekday: String(field(row, "Weekday", "weekday") ?? ""),
    hours: Number(field(row, "Hours", "hours") ?? 0),
    minute: Number(field(row, "Minute", "minute") ?? 0),
    completed: Boolean(field(row, "Completed", "completed") ?? false),
    completionId: unwrapPgValue(field(row, "ID", "id", "TaskCompletionID", "task_completion_id")) ?? null,
    scheduledDate: normalizeDate(field(row, "ScheduledDate", "scheduled_date")),
  };
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    throw new Error(body?.error || `Request failed (${response.status})`);
  }
  return body;
}

function jsonBody(value) {
  return { method: "POST", body: JSON.stringify(value) };
}

function pushRoute(hash) {
  if (window.location.hash !== hash) history.pushState(null, "", hash);
}

function currentRouteHash() {
  if (state.view === "calendar") {
    return `#calendar/${dateKey(state.visibleMonth).slice(0, 7)}/${dateKey(state.calendarSelectedDate)}`;
  }
  if (state.view === "routines") return "#routines";
  if (state.view === "tasks") return "#tasks";
  if (state.view === "pomodoro") return "#pomodoro";
  return `#today/${dateKey(state.selectedDate)}`;
}

function closeMenu() {
  elements.menuPanel.hidden = true;
  elements.menuToggle.setAttribute("aria-expanded", "false");
  elements.menuToggle.setAttribute("aria-label", "Open navigation");
}

function setView(view, { updateURL = true } = {}) {
  state.view = view;
  elements.todayView.hidden = view !== "today";
  elements.calendarView.hidden = view !== "calendar";
  elements.routinesView.hidden = view !== "routines";
  elements.tasksView.hidden = view !== "tasks";
  elements.pomodoroView.hidden = view !== "pomodoro";
  elements.menuPanel.querySelectorAll("[data-view]").forEach((button) => {
    if (button.dataset.view === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  elements.todayButton.hidden = view !== "today" || dateKey(state.selectedDate) === dateKey(new Date());
  document.querySelectorAll("#day-switcher").forEach((item) => {
    item.hidden = view !== "today";
  });
  if (updateURL) pushRoute(currentRouteHash());
  closeMenu();

  if (view === "today") loadToday();
  if (view === "calendar") loadCalendar();
  if (view === "routines") loadRoutines();
  if (view === "tasks") loadTasks();
  if (view === "pomodoro") loadPomodoroTasks();
}

function applyRouteFromHash() {
  const parts = window.location.hash.slice(1).split("/");
  const view = parts[0];
  if (view === "calendar") {
    const month = parts[1];
    const selected = parts[2];
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [year, monthNumber] = month.split("-").map(Number);
      state.visibleMonth = new Date(year, monthNumber - 1, 1);
    }
    state.calendarSelectedDate = selected && parseLocalDate(selected)
      ? parseLocalDate(selected)
      : new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth(), 1);
    setView("calendar", { updateURL: false });
    return;
  }
  if (view === "routines") {
    setView("routines", { updateURL: false });
    return;
  }
  if (view === "tasks") {
    setView("tasks", { updateURL: false });
    return;
  }
  if (view === "pomodoro") {
    setView("pomodoro", { updateURL: false });
    return;
  }
  if (view === "today" && parts[1]) {
    const parsed = parseLocalDate(parts[1]);
    if (parsed) state.selectedDate = parsed;
  }
  setView("today", { updateURL: false });
}

function showNotice(container, message, retry) {
  container.replaceChildren();
  container.hidden = false;
  const text = document.createElement("span");
  text.textContent = message;
  container.append(text);
  if (retry) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "retry-button";
    button.textContent = "Try again";
    button.addEventListener("click", retry, { once: true });
    container.append(button);
  }
}

function clearNotice(container) {
  container.hidden = true;
  container.replaceChildren();
}

function showGlobalNotice(message, retry) {
  elements.globalNotice.replaceChildren();
  const text = document.createElement("span");
  text.textContent = message;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "retry-button";
  button.textContent = "Try again";
  button.addEventListener("click", async () => {
    elements.globalNotice.hidden = true;
    await retry();
  }, { once: true });
  elements.globalNotice.append(text, button);
  elements.globalNotice.hidden = false;
}

function setDayHeader() {
  elements.dayName.textContent = WEEKDAY_LABELS[state.selectedDate.getDay()];
  elements.dayDate.dateTime = dateKey(state.selectedDate);
  elements.dayDate.textContent = DATE_FORMAT.format(state.selectedDate);
  elements.todayButton.hidden = dateKey(state.selectedDate) === dateKey(new Date());
}

function renderProgress(items) {
  const completed = items.filter((item) => item.completed).length;
  const total = items.length;
  elements.todayProgress.textContent = total === 0
    ? "No activities yet"
    : `${completed} of ${total} complete`;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  elements.todayProgressBar.setAttribute("aria-valuenow", String(percentage));
  elements.todayProgressBar.setAttribute("aria-valuetext", `${completed} of ${total} activities complete`);
  elements.todayProgressBar.querySelector(".progress-fill").style.transform = `scaleX(${percentage / 100})`;
  document.querySelector("#empty-title").textContent = total > 0 && completed === total
    ? "A good day, done"
    : "Your day is open";
  document.querySelector("#empty-copy").textContent = total > 0 && completed === total
    ? "You’ve checked off everything on your list."
    : "There are no activities scheduled for this day.";
}

function formatTime(hours, minute) {
  return `${String(hours).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function makeCheckIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("check-mark");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m5 12.5 4.2 4.2L19 7");
  svg.append(path);
  return svg;
}

function renderTaskList(container, items, date, { showEmpty = false, onChange = null } = {}) {
  container.replaceChildren();
  items.forEach((item) => {
    const row = document.createElement("li");
    row.className = `task-row${item.completed ? " is-complete" : ""}${item.saving ? " is-saving" : ""}`;

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = `check-button${item.completed ? " is-complete" : ""}`;
    toggle.setAttribute("aria-pressed", String(item.completed));
    toggle.setAttribute("aria-label", item.completed ? `Mark ${item.name} not done` : `Mark ${item.name} done`);
    toggle.disabled = Boolean(item.saving);
    toggle.append(makeCheckIcon());
    toggle.addEventListener("click", () => toggleTask(item, container, items, date, onChange));

    const copy = document.createElement("div");
    copy.className = "task-copy";
    const main = document.createElement("div");
    main.className = "task-main";
    const name = document.createElement("p");
    name.className = "task-name";
    name.textContent = item.name;
    const time = document.createElement("time");
    time.className = "task-time";
    time.textContent = formatTime(item.hours, item.minute);
    main.append(name, time);
    const subtitle = document.createElement("p");
    subtitle.className = "task-subtitle";
    subtitle.textContent = item.completed ? "Complete for this day" : "Scheduled for this day";
    copy.append(main, subtitle);

    const status = document.createElement("span");
    status.className = "task-status";
    status.textContent = item.completed ? "Done" : "";
    row.append(toggle, copy, status);
    container.append(row);
  });
  if (showEmpty) showEmpty.hidden = items.length !== 0;
  if (onChange) onChange(items);
}

async function toggleTask(item, container, items, date, onChange) {
  if (item.saving) return;
  const previousCompleted = item.completed;
  const previousCompletionID = item.completionId;
  item.completed = !previousCompleted;
  item.saving = true;
  renderTaskList(container, items, date, { showEmpty: container === elements.todayTasks ? elements.todayEmpty : elements.calendarEmpty, onChange });

  try {
    let result;
    if (item.completionId) {
      result = await api(`/task-completions/${item.completionId}/toggle`, { method: "PATCH" });
    } else {
      result = await api("/task-completions", jsonBody({
        scheduled_task_id: item.id,
        scheduled_date: date,
        completed: true,
      }));
    }
    item.completed = Boolean(field(result, "Completed", "completed"));
    item.completionId = Number(field(result, "ID", "id")) || item.completionId;
    item.saving = false;
    clearNotice(elements.globalNotice);
    renderTaskList(container, items, date, { showEmpty: container === elements.todayTasks ? elements.todayEmpty : elements.calendarEmpty, onChange });
    if (container === elements.todayTasks) renderProgress(items);
    if (container === elements.calendarTasks) renderCalendarGrid();
  } catch (error) {
    item.completed = previousCompleted;
    item.completionId = previousCompletionID;
    item.saving = false;
    renderTaskList(container, items, date, { showEmpty: container === elements.todayTasks ? elements.todayEmpty : elements.calendarEmpty, onChange });
    if (container === elements.todayTasks) renderProgress(items);
    showGlobalNotice(error.message || "Could not save the completion.", async () => toggleTask(item, container, items, date, onChange));
  }
}

async function loadToday() {
  setDayHeader();
  clearNotice(elements.todayNotice);
  elements.todayTasks.replaceChildren(...Array.from({ length: 3 }, () => {
    const skeleton = document.createElement("li");
    skeleton.className = "skeleton-row";
    skeleton.setAttribute("aria-hidden", "true");
    return skeleton;
  }));
  elements.todayEmpty.hidden = true;
  elements.todayProgress.textContent = "Loading your day";

  const date = dateKey(state.selectedDate);
  const weekday = WEEKDAYS[state.selectedDate.getDay()];
  try {
    const [taskRows, completionRows] = await Promise.all([
      api(`/tasks/day/${weekday}`),
      api(`/task-completions/date/${date}`),
    ]);
    const completions = new Map(completionRows.map((row) => [
      Number(field(row, "ScheduledTaskID", "scheduled_task_id")),
      row,
    ]));
    state.todayItems = taskRows.map((row) => {
      const item = normalizedTask(row);
      const completion = completions.get(item.id);
      if (completion) {
        item.completed = Boolean(field(completion, "Completed", "completed"));
        item.completionId = field(completion, "ID", "id") ?? null;
      }
      return item;
    });
    renderTaskList(elements.todayTasks, state.todayItems, date, {
      showEmpty: elements.todayEmpty,
      onChange: renderProgress,
    });
    renderProgress(state.todayItems);
  } catch (error) {
    elements.todayTasks.replaceChildren();
    showNotice(elements.todayNotice, error.message || "Could not load this day.", loadToday);
    elements.todayProgress.textContent = "Couldn’t load your day";
  }
}

function updateSelectedDay(date, updateURL = true) {
  state.calendarSelectedDate = startOfDay(date);
  if (updateURL) pushRoute(currentRouteHash());
  renderCalendarGrid();
  renderCalendarTasks();
}

function renderCalendarGrid() {
  const year = state.visibleMonth.getFullYear();
  const month = state.visibleMonth.getMonth();
  const first = new Date(year, month, 1);
  const dayCount = new Date(year, month + 1, 0).getDate();
  const leading = (first.getDay() + 6) % 7;
  elements.monthTitle.textContent = MONTH_FORMAT.format(state.visibleMonth);
  elements.calendarGrid.replaceChildren();

  for (let index = 0; index < leading; index += 1) {
    const blank = document.createElement("span");
    blank.className = "calendar-blank";
    blank.setAttribute("aria-hidden", "true");
    elements.calendarGrid.append(blank);
  }

  const counts = new Map();
  state.calendarRows.forEach((row) => {
    counts.set(row.scheduledDate, (counts.get(row.scheduledDate) || 0) + 1);
  });
  for (let day = 1; day <= dayCount; day += 1) {
    const date = new Date(year, month, day);
    const key = dateKey(date);
    const count = counts.get(key) || 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `calendar-day${key === dateKey(state.calendarSelectedDate) ? " is-selected" : ""}${key === dateKey(new Date()) ? " is-today" : ""}`;
    button.setAttribute("aria-pressed", String(key === dateKey(state.calendarSelectedDate)));
    button.setAttribute("aria-label", `${WEEKDAY_LABELS[date.getDay()]}, ${DATE_FORMAT.format(date)}, ${count} ${count === 1 ? "activity" : "activities"}`);
    const number = document.createElement("span");
    number.className = "calendar-number";
    number.textContent = String(day);
    const countLabel = document.createElement("span");
    countLabel.className = "calendar-count";
    countLabel.textContent = count ? `${count} ${count === 1 ? "activity" : "activities"}` : "";
    button.append(number, countLabel);
    button.addEventListener("click", () => updateSelectedDay(date));
    elements.calendarGrid.append(button);
  }
}

function renderCalendarTasks() {
  const selectedKey = dateKey(state.calendarSelectedDate);
  const items = state.calendarRows.filter((row) => row.scheduledDate === selectedKey);
  elements.selectedDayTitle.textContent = DATE_FORMAT.format(state.calendarSelectedDate);
  elements.selectedDayCount.textContent = items.length ? `${items.length} ${items.length === 1 ? "activity" : "activities"}` : "";
  renderTaskList(elements.calendarTasks, items, selectedKey, { showEmpty: elements.calendarEmpty });
  elements.calendarEmpty.hidden = items.length !== 0;
}

async function loadCalendar() {
  const month = dateKey(state.visibleMonth).slice(0, 7);
  clearNotice(document.querySelector("#calendar-notice"));
  elements.calendarGrid.replaceChildren();
  elements.calendarTasks.replaceChildren();
  elements.calendarEmpty.hidden = true;
  try {
    const rows = await api(`/calendar/${month}`);
    state.calendarRows = rows.map((row) => {
      const task = normalizedTask(row);
      task.name = String(field(row, "TaskName", "task_name", "Name", "name") ?? "Activity");
      task.scheduledDate = normalizeDate(field(row, "ScheduledDate", "scheduled_date"));
      task.completionId = unwrapPgValue(field(row, "TaskCompletionID", "task_completion_id"));
      return task;
    });
    renderCalendarGrid();
    renderCalendarTasks();
  } catch (error) {
    showNotice(document.querySelector("#calendar-notice"), error.message || "Could not load this month.", loadCalendar);
  }
}

function changeMonth(offset) {
  state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() + offset, 1);
  state.calendarSelectedDate = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth(), 1);
  pushRoute(currentRouteHash());
  loadCalendar();
}

async function loadTasks() {
  clearNotice(elements.tasksNotice);
  elements.tasksEmpty.hidden = true;
  elements.taskLibrary.replaceChildren(...Array.from({ length: 3 }, () => {
    const skeleton = document.createElement("li");
    skeleton.className = "skeleton-row";
    skeleton.setAttribute("aria-hidden", "true");
    return skeleton;
  }));
  try {
    const rows = await api("/tasks");
    state.tasks = rows.map((row) => ({
      id: Number(field(row, "ID", "id")),
      name: String(field(row, "Name", "name") ?? "Activity"),
    }));
    renderTaskLibrary();
  } catch (error) {
    elements.taskLibrary.replaceChildren();
    showNotice(elements.tasksNotice, error.message || "Could not load tasks.", loadTasks);
  }
}

function renderTaskLibrary() {
  elements.taskLibrary.replaceChildren();
  elements.tasksEmpty.hidden = state.tasks.length !== 0;

  state.tasks.forEach((task) => {
    const row = document.createElement("li");
    row.className = "task-library-row";

    if (state.editingTaskID === task.id) {
      const form = document.createElement("form");
      form.className = "task-edit-form";
      const label = document.createElement("label");
      label.className = "task-edit-field";
      const labelText = document.createElement("span");
      labelText.textContent = "Activity name";
      const input = document.createElement("input");
      input.type = "text";
      input.name = "name";
      input.value = task.name;
      input.maxLength = 100;
      input.required = true;
      label.append(labelText, input);

      const save = document.createElement("button");
      save.type = "submit";
      save.className = "primary-button";
      save.textContent = "Save";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "quiet-button";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () => {
        state.editingTaskID = null;
        renderTaskLibrary();
      });
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const name = input.value.trim();
        save.disabled = true;
        save.textContent = "Saving…";
        clearNotice(elements.tasksNotice);
        try {
          const updated = await api(`/tasks/${task.id}`, {
            method: "PUT",
            body: JSON.stringify({ name }),
            headers: { "Content-Type": "application/json" },
          });
          const updatedName = String(field(updated, "Name", "name") ?? name);
          state.tasks = state.tasks.map((item) => item.id === task.id ? { ...item, name: updatedName } : item);
          state.editingTaskID = null;
          renderTaskLibrary();
        } catch (error) {
          save.disabled = false;
          save.textContent = "Save";
          showNotice(elements.tasksNotice, error.message || "Could not update this task.");
        }
      });
      form.append(label, save, cancel);
      row.append(form);
    } else {
      const name = document.createElement("span");
      name.className = "task-library-name";
      name.textContent = task.name;

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "quiet-button task-action";
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", `Edit ${task.name}`);
      edit.addEventListener("click", () => {
        state.editingTaskID = task.id;
        renderTaskLibrary();
        elements.taskLibrary.querySelector("input[name='name']")?.focus();
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-button task-action";
      remove.textContent = "Delete";
      remove.setAttribute("aria-label", `Delete ${task.name}`);
      remove.addEventListener("click", () => openTaskDeleteDialog(task));
      row.append(name, edit, remove);
    }
    elements.taskLibrary.append(row);
  });
}

function openTaskDeleteDialog(task) {
  state.pendingDeleteTask = task;
  elements.deleteTaskTitle.textContent = `Delete “${task.name}”?`;
  elements.deleteTaskError.hidden = true;
  elements.deleteTaskError.textContent = "";
  elements.deleteTaskDialog.showModal();
}

async function confirmTaskDelete() {
  const task = state.pendingDeleteTask;
  if (!task) return;
  elements.confirmDeleteTask.disabled = true;
  elements.cancelDeleteTask.disabled = true;
  elements.confirmDeleteTask.textContent = "Deleting…";
  elements.deleteTaskError.hidden = true;
  try {
    await api(`/tasks/${task.id}`, { method: "DELETE" });
    state.tasks = state.tasks.filter((item) => item.id !== task.id);
    state.editingTaskID = null;
    state.pendingDeleteTask = null;
    elements.deleteTaskDialog.close();
    renderTaskLibrary();
  } catch (error) {
    elements.deleteTaskError.textContent = error.message || "Could not delete this task.";
    elements.deleteTaskError.hidden = false;
  } finally {
    elements.confirmDeleteTask.disabled = false;
    elements.cancelDeleteTask.disabled = false;
    elements.confirmDeleteTask.textContent = "Delete task";
  }
}

function renderRoutineRows() {
  elements.routineList.replaceChildren();
  elements.routineCount.textContent = `${state.routineRows.length} ${state.routineRows.length === 1 ? "routine" : "routines"}`;
  elements.routineEmpty.hidden = state.routineRows.length !== 0;
  state.routineRows.forEach((item) => {
    const row = document.createElement("li");
    row.className = "routine-row";
    const name = document.createElement("span");
    name.className = "routine-name";
    name.textContent = item.name;
    const time = document.createElement("time");
    time.className = "routine-time";
    time.textContent = formatTime(item.hours, item.minute);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${item.name}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await api(`/scheduled-tasks/${item.id}`, { method: "DELETE" });
        await loadRoutines();
      } catch (error) {
        remove.disabled = false;
        showNotice(document.querySelector("#routines-notice"), error.message || "Could not remove this routine.", loadRoutines);
      }
    });
    row.append(name, time, remove);
    elements.routineList.append(row);
  });
}

async function loadRoutines() {
  const day = elements.routineListDay.value || state.routinesDay;
  state.routinesDay = day;
  clearNotice(document.querySelector("#routines-notice"));
  elements.routineList.replaceChildren();
  try {
    const rows = await api(`/scheduled-tasks/day/${day}`);
    state.routineRows = rows.map(normalizedTask);
    renderRoutineRows();
  } catch (error) {
    showNotice(document.querySelector("#routines-notice"), error.message || "Could not load routines.", loadRoutines);
  }
}

async function submitRoutine(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const name = String(data.get("name")).trim();
  const weekdays = data.getAll("weekdays").map(String);
  const hours = Number(data.get("hours"));
  const minute = Number(data.get("minute"));
  const submit = document.querySelector("#add-routine-button");
  if (weekdays.length === 0) {
    showNotice(document.querySelector("#routines-notice"), "Choose at least one day for this activity.");
    elements.routineDays.querySelector("input").focus();
    return;
  }
  submit.disabled = true;
  submit.textContent = "Adding…";
  clearNotice(document.querySelector("#routines-notice"));

  let createdTaskID = null;
  try {
    const task = await api("/tasks", jsonBody({ name }));
    createdTaskID = Number(field(task, "ID", "id"));
    if (!createdTaskID) throw new Error("The task was created, but its ID was missing.");
    const schedules = await Promise.allSettled(weekdays.map((weekday) =>
      api("/scheduled-tasks", jsonBody({ task_id: createdTaskID, weekday, hours, minute })),
    ));
    const failedSchedule = schedules.find((result) => result.status === "rejected");
    if (failedSchedule) throw failedSchedule.reason;
    form.reset();
    elements.routineListDay.value = weekdays[0];
    state.routinesDay = weekdays[0];
    await loadRoutines();
  } catch (error) {
    if (createdTaskID) {
      try {
        await api(`/tasks/${createdTaskID}`, { method: "DELETE" });
      } catch (_) {
        // Keep the original API error visible if rollback is unavailable.
      }
    }
    showNotice(document.querySelector("#routines-notice"), error.message || "Could not add this routine.", loadRoutines);
  } finally {
    submit.disabled = false;
    submit.textContent = "Add routine";
  }
}

const POMODORO_MODES = {
  focus: { label: "Focus", seconds: 25 * 60 },
  shortBreak: { label: "Short break", seconds: 5 * 60 },
  longBreak: { label: "Long break", seconds: 15 * 60 },
};
const POMODORO_STORAGE_KEY = "routine-pomodoro-v1";
const TIMER_CIRCUMFERENCE = 2 * Math.PI * 86;


function persistPomodoro() {
  try {
    localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(state.pomodoro));
  } catch (_) {
    // The timer remains usable when storage is unavailable.
  }
}

function restorePomodoro() {
  try {
    const saved = JSON.parse(localStorage.getItem(POMODORO_STORAGE_KEY) || "null");
    if (!saved || !POMODORO_MODES[saved.mode]) return;
    state.pomodoro.mode = saved.mode;
    state.pomodoro.completed = Math.max(0, Number(saved.completed) || 0);
    state.pomodoro.taskId = String(saved.taskId || "");
    state.pomodoro.running = Boolean(saved.running && Number.isFinite(saved.endAt));
    state.pomodoro.endAt = state.pomodoro.running ? Number(saved.endAt) : null;
    state.pomodoro.remaining = Math.max(0, Math.min(POMODORO_MODES[saved.mode].seconds, Number(saved.remaining) || 0));
    if (state.pomodoro.running) {
      state.pomodoro.remaining = Math.max(0, Math.ceil((state.pomodoro.endAt - Date.now()) / 1000));
    }
  } catch (_) {
    // Ignore invalid or unavailable saved timer data.
  }
}

function loadPomodoroTasks() {
  api("/tasks").then((rows) => {
    const selected = state.pomodoro.taskId;
    elements.pomodoroTask.replaceChildren(new Option("No task selected", ""));
    rows.forEach((row) => {
      const id = String(field(row, "ID", "id"));
      const name = String(field(row, "Name", "name") ?? "Activity");
      elements.pomodoroTask.add(new Option(name, id));
    });
    if ([...elements.pomodoroTask.options].some((option) => option.value === selected)) {
      elements.pomodoroTask.value = selected;
    } else {
      state.pomodoro.taskId = "";
      persistPomodoro();
    }
  }).catch(() => {
    elements.pomodoroStatus.textContent = "Tasks could not be loaded. You can still use the timer.";
  });
}

function setPomodoroMode(mode, status = "") {
  if (!POMODORO_MODES[mode]) return;
  state.pomodoro.mode = mode;
  state.pomodoro.running = false;
  state.pomodoro.endAt = null;
  state.pomodoro.remaining = POMODORO_MODES[mode].seconds;
  document.querySelectorAll("[data-pomodoro-mode]").forEach((button) => {
    const active = button.dataset.pomodoroMode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (status) elements.pomodoroStatus.textContent = status;
  persistPomodoro();
  renderPomodoro();
}

function renderPomodoro() {
  const timer = state.pomodoro;
  const mode = POMODORO_MODES[timer.mode];
  const remaining = Math.max(0, Math.ceil(timer.remaining));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const elapsedRatio = 1 - remaining / mode.seconds;
  elements.pomodoroDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  elements.pomodoroDisplay.dateTime = `PT${remaining}S`;
  elements.pomodoroModeLabel.textContent = mode.label;
  elements.pomodoroProgress.setAttribute("aria-label", `${mode.label} timer`);
  elements.pomodoroProgress.setAttribute("aria-valuemax", String(mode.seconds));
  elements.pomodoroProgress.setAttribute("aria-valuenow", String(remaining));
  elements.pomodoroProgress.setAttribute("aria-valuetext", `${mode.label}, ${minutes} minutes ${seconds} seconds remaining`);
  elements.pomodoroRing.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
  elements.pomodoroRing.style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * elapsedRatio);
  elements.pomodoroStart.textContent = timer.running ? "Pause" : `Start ${mode.label.toLowerCase()}`;
  elements.pomodoroSessions.textContent = `${timer.completed} focus ${timer.completed === 1 ? "session" : "sessions"} completed`;
  document.title = timer.running ? `${elements.pomodoroDisplay.textContent} · ${mode.label} · routine` : "Routine, your day at a glance";
}

function completePomodoro() {
  const finishedMode = state.pomodoro.mode;
  state.pomodoro.running = false;
  state.pomodoro.endAt = null;
  state.pomodoro.remaining = 0;
  if (finishedMode === "focus") {
    state.pomodoro.completed += 1;
    const nextMode = state.pomodoro.completed % 4 === 0 ? "longBreak" : "shortBreak";
    setPomodoroMode(nextMode, `Focus session complete. Time for a ${POMODORO_MODES[nextMode].label.toLowerCase()}.`);
  } else {
    setPomodoroMode("focus", `${POMODORO_MODES[finishedMode].label} complete. Ready to focus again?`);
  }
}

function tickPomodoro() {
  if (!state.pomodoro.running) return;
  state.pomodoro.remaining = Math.max(0, Math.ceil((state.pomodoro.endAt - Date.now()) / 1000));
  if (state.pomodoro.remaining === 0) {
    completePomodoro();
  } else {
    renderPomodoro();
    persistPomodoro();
  }
}

function togglePomodoro() {
  if (state.pomodoro.running) {
    state.pomodoro.remaining = Math.max(0, Math.ceil((state.pomodoro.endAt - Date.now()) / 1000));
    state.pomodoro.running = false;
    state.pomodoro.endAt = null;
    elements.pomodoroStatus.textContent = "Timer paused. Pick up whenever you’re ready.";
  } else {
    if (state.pomodoro.remaining <= 0) state.pomodoro.remaining = POMODORO_MODES[state.pomodoro.mode].seconds;
    state.pomodoro.running = true;
    state.pomodoro.endAt = Date.now() + state.pomodoro.remaining * 1000;
    elements.pomodoroStatus.textContent = state.pomodoro.mode === "focus"
      ? "You’ve got this. Stay with one thing."
      : "Take a breath. This time is yours.";
  }
  persistPomodoro();
  renderPomodoro();
}

function skipPomodoro() {
  if (state.pomodoro.mode === "focus") {
    const nextMode = state.pomodoro.completed > 0 && state.pomodoro.completed % 4 === 0 ? "longBreak" : "shortBreak";
    setPomodoroMode(nextMode, `Skipped ahead. Take a ${POMODORO_MODES[nextMode].label.toLowerCase()}.`);
  } else {
    setPomodoroMode("focus", "Break skipped. Ready to focus again?");
  }
}

function moveDay(offset) {
  state.selectedDate = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), state.selectedDate.getDate() + offset);
  setDayHeader();
  pushRoute(currentRouteHash());
  loadToday();
}

elements.menuToggle.addEventListener("click", () => {
  const isOpen = elements.menuToggle.getAttribute("aria-expanded") === "true";
  elements.menuPanel.hidden = isOpen;
  elements.menuToggle.setAttribute("aria-expanded", String(!isOpen));
  elements.menuToggle.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
});

document.addEventListener("click", (event) => {
  if (!elements.menuPanel.hidden && !elements.menuPanel.contains(event.target) && !elements.menuToggle.contains(event.target)) {
    closeMenu();
  }
  const nav = event.target.closest("[data-view]");
  if (nav) setView(nav.dataset.view);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

document.querySelector("#previous-day").addEventListener("click", () => moveDay(-1));
document.querySelector("#next-day").addEventListener("click", () => moveDay(1));
elements.todayButton.addEventListener("click", () => {
  state.selectedDate = startOfDay(new Date());
  setView("today");
});
document.querySelector("#previous-month").addEventListener("click", () => changeMonth(-1));
document.querySelector("#next-month").addEventListener("click", () => changeMonth(1));
elements.routineForm.addEventListener("submit", submitRoutine);
elements.routineListDay.addEventListener("change", loadRoutines);
elements.confirmDeleteTask.addEventListener("click", confirmTaskDelete);
elements.deleteTaskDialog.addEventListener("close", () => {
  state.pendingDeleteTask = null;
  elements.deleteTaskError.hidden = true;
});
window.addEventListener("popstate", applyRouteFromHash);
elements.pomodoroStart.addEventListener("click", togglePomodoro);
elements.pomodoroReset.addEventListener("click", () => setPomodoroMode(state.pomodoro.mode, "Timer reset."));
elements.pomodoroSkip.addEventListener("click", skipPomodoro);
elements.pomodoroTask.addEventListener("change", () => {
  state.pomodoro.taskId = elements.pomodoroTask.value;
  persistPomodoro();
});
document.querySelectorAll("[data-pomodoro-mode]").forEach((button) => {
  button.addEventListener("click", () => setPomodoroMode(button.dataset.pomodoroMode, `${POMODORO_MODES[button.dataset.pomodoroMode].label} selected.`));
});
restorePomodoro();
renderPomodoro();
window.setInterval(tickPomodoro, 250);

if (!window.location.hash) pushRoute(currentRouteHash());
applyRouteFromHash();
