const STORAGE_KEY = "morningdesk.v2";
const LEGACY_STORAGE_KEY = "morningdesk.v1";

const roles = [
  { id: "host", label: "Host", defaultTitle: "Run the session" },
  { id: "quote", label: "Quote of the Day", defaultTitle: "Share an inspiring quote" },
  { id: "selfIntro", label: "Self Intro", defaultTitle: "Introduce yourself" },
  { id: "topic", label: "Topic", defaultTitle: "Discuss a learning topic" },
  { id: "presentation", label: "Presentation", defaultTitle: "Present project progress" }
];

const state = loadState();
const supabaseConfig = window.MORNINGDESK_SUPABASE || {};
const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey && window.supabase);
const supabaseClient = isSupabaseConfigured
  ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey)
  : null;
let currentUser = null;

const elements = {
  todayLabel: document.querySelector("#todayLabel"),
  pageTitle: document.querySelector("#pageTitle"),
  authCard: document.querySelector("#authCard"),
  authForm: document.querySelector("#authForm"),
  authEmail: document.querySelector("#authEmail"),
  authPassword: document.querySelector("#authPassword"),
  authMessage: document.querySelector("#authMessage"),
  authStatus: document.querySelector("#authStatus"),
  teamCount: document.querySelector("#teamCount"),
  todayCount: document.querySelector("#todayCount"),
  weekCount: document.querySelector("#weekCount"),
  mailCount: document.querySelector("#mailCount"),
  dashboardDate: document.querySelector("#dashboardDate"),
  dashboardSubtitle: document.querySelector("#dashboardSubtitle"),
  todaySessions: document.querySelector("#todaySessions"),
  sessionTemplate: document.querySelector("#sessionTemplate"),
  teamForm: document.querySelector("#teamForm"),
  teamName: document.querySelector("#teamName"),
  teamLeader: document.querySelector("#teamLeader"),
  leaderEmail: document.querySelector("#leaderEmail"),
  teamFormPanel: document.querySelector("#teamFormPanel"),
  showTeamForm: document.querySelector("#showTeamForm"),
  cancelTeamForm: document.querySelector("#cancelTeamForm"),
  addMemberButton: document.querySelector("#addMemberButton"),
  memberFields: document.querySelector("#memberFields"),
  teamList: document.querySelector("#teamList"),
  assignmentForm: document.querySelector("#assignmentForm"),
  assignmentFormTitle: document.querySelector("#assignmentFormTitle"),
  editingAssignmentId: document.querySelector("#editingAssignmentId"),
  teamSearch: document.querySelector("#teamSearch"),
  assignmentTeam: document.querySelector("#assignmentTeam"),
  assignmentMember: document.querySelector("#assignmentMember"),
  assignmentRole: document.querySelector("#assignmentRole"),
  assignmentDate: document.querySelector("#assignmentDate"),
  assignmentNotes: document.querySelector("#assignmentNotes"),
  saveAssignmentButton: document.querySelector("#saveAssignmentButton"),
  showAssignForm: document.querySelector("#showAssignForm"),
  cancelAssignForm: document.querySelector("#cancelAssignForm"),
  scheduleFilter: document.querySelector("#scheduleFilter"),
  scheduleList: document.querySelector("#scheduleList"),
  mailList: document.querySelector("#mailList"),
  markAllSent: document.querySelector("#markAllSent")
};

init();

async function init() {
  const today = new Date();
  const todayValue = toDateInput(today);
  elements.todayLabel.textContent = formatLongDate(today);
  elements.dashboardDate.value = todayValue;
  elements.assignmentDate.value = todayValue;

  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });

  elements.dashboardDate.addEventListener("change", render);
  elements.showTeamForm.addEventListener("click", showTeamForm);
  elements.cancelTeamForm.addEventListener("click", hideTeamForm);
  elements.addMemberButton.addEventListener("click", () => addMemberField());
  elements.teamForm.addEventListener("submit", handleTeamSubmit);
  elements.memberFields.addEventListener("click", handleMemberFieldAction);
  elements.teamList.addEventListener("click", handleTeamAction);
  elements.showAssignForm.addEventListener("click", () => showAssignForm());
  elements.cancelAssignForm.addEventListener("click", hideAssignForm);
  elements.teamSearch.addEventListener("input", () => renderTeamOptions());
  elements.assignmentTeam.addEventListener("change", () => renderMemberOptions());
  elements.assignmentForm.addEventListener("submit", handleAssignmentSubmit);
  elements.scheduleFilter.addEventListener("change", render);
  elements.scheduleList.addEventListener("click", handleAssignmentAction);
  elements.markAllSent.addEventListener("click", markAllMailSent);
  elements.mailList.addEventListener("click", handleMailAction);
  elements.authForm.addEventListener("submit", handleAuthSubmit);
  elements.authStatus.addEventListener("click", handleAuthStatusClick);

  renderRoleOptions();
  renderTeamOptions();
  renderMemberOptions();
  addMemberField();
  await setupAuth();
  render();
}

function setView(view) {
  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  document.querySelectorAll(".view").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `${view}View`);
  });
  elements.pageTitle.textContent = {
    dashboard: "Dashboard",
    profiles: "Teams",
    assign: "Task Assign",
    mail: "Mail Queue"
  }[view];
}

async function setupAuth() {
  if (!isSupabaseConfigured) {
    renderAuth();
    return;
  }

  const { data } = await supabaseClient.auth.getSession();
  currentUser = data.session?.user || null;

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(async () => {
      currentUser = session?.user || null;
      if (currentUser) {
        await loadRemoteState();
      } else {
        state.teams = [];
        state.assignments = [];
        state.mail = [];
      }
      renderAuth();
      renderTeamOptions();
      renderMemberOptions();
      render();
    }, 0);
  });

  if (currentUser) {
    await loadRemoteState();
  }
  renderAuth();
}

function renderAuth() {
  if (!isSupabaseConfigured) {
    document.body.classList.remove("auth-locked");
    elements.authCard.classList.add("hidden");
    elements.authStatus.innerHTML = `<span class="pill">Local mode</span>`;
    return;
  }

  if (currentUser) {
    document.body.classList.remove("auth-locked");
    elements.authCard.classList.add("hidden");
    elements.authStatus.innerHTML = `
      <span class="pill">${escapeHtml(currentUser.email)}</span>
      <button class="ghost-button" type="button" data-action="signout">Sign Out</button>
    `;
    return;
  }

  document.body.classList.add("auth-locked");
  elements.authCard.classList.remove("hidden");
  elements.authStatus.innerHTML = `<span class="pill pending">Not signed in</span>`;
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (!isSupabaseConfigured) return;

  const action = event.submitter?.dataset.authAction || "signin";
  const email = elements.authEmail.value.trim();
  const password = elements.authPassword.value;
  elements.authMessage.textContent = "";

  const response = action === "signup"
    ? await supabaseClient.auth.signUp({ email, password })
    : await supabaseClient.auth.signInWithPassword({ email, password });

  if (response.error) {
    elements.authMessage.textContent = response.error.message;
    return;
  }

  const { data } = await supabaseClient.auth.getSession();
  currentUser = response.data.session?.user || data.session?.user || null;

  if (!currentUser) {
    elements.authMessage.textContent = action === "signup"
      ? "Account created. Check your email and confirm the account before signing in."
      : "Signed in request completed, but no active session was returned. Please confirm the email account in Supabase, then sign in again.";
    return;
  }

  await loadRemoteState();
  renderAuth();
  renderTeamOptions();
  renderMemberOptions();
  render();
  elements.authMessage.textContent = "Signed in.";
  elements.authForm.reset();
}

async function handleAuthStatusClick(event) {
  const button = event.target.closest("button[data-action='signout']");
  if (!button || !isSupabaseConfigured) return;
  button.disabled = true;
  button.textContent = "Signing Out...";

  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    alert(error.message);
    button.disabled = false;
    button.textContent = "Sign Out";
    return;
  }

  currentUser = null;
  state.teams = [];
  state.assignments = [];
  state.mail = [];
  renderAuth();
  renderTeamOptions();
  renderMemberOptions();
  render();
}

function showTeamForm() {
  elements.teamFormPanel.classList.remove("hidden");
  elements.teamName.focus();
}

function hideTeamForm() {
  elements.teamForm.reset();
  elements.memberFields.innerHTML = "";
  addMemberField();
  elements.teamFormPanel.classList.add("hidden");
}

function showAssignForm(assignment = null) {
  resetAssignmentForm();
  if (assignment) {
    fillAssignmentForm(assignment);
  }
  elements.assignmentForm.classList.remove("hidden");
  elements.teamSearch.focus();
}

function hideAssignForm() {
  elements.assignmentForm.classList.add("hidden");
  resetAssignmentForm();
}

function addMemberField(value = "") {
  const row = document.createElement("div");
  row.className = "member-row";
  row.innerHTML = `
    <input class="member-input" type="text" value="${escapeHtml(value)}" placeholder="Member name" required>
    <button class="small-button danger" type="button" data-action="remove-member">Remove</button>
  `;
  elements.memberFields.appendChild(row);
}

function handleMemberFieldAction(event) {
  const button = event.target.closest("button[data-action='remove-member']");
  if (!button) return;
  if (elements.memberFields.querySelectorAll(".member-row").length === 1) {
    button.closest(".member-row").querySelector(".member-input").value = "";
    return;
  }
  button.closest(".member-row").remove();
}

async function handleTeamSubmit(event) {
  event.preventDefault();

  const members = Array.from(elements.memberFields.querySelectorAll(".member-input"))
    .map((input) => input.value.trim())
    .filter(Boolean);

  if (!members.length) {
    alert("Add at least one team member.");
    return;
  }

  const team = {
    id: crypto.randomUUID(),
    name: elements.teamName.value.trim(),
    leaderName: elements.teamLeader.value.trim(),
    leaderEmail: elements.leaderEmail.value.trim().toLowerCase(),
    members,
    createdAt: new Date().toISOString()
  };

  const savedTeam = await saveTeamRecord(team);
  if (!savedTeam) return;
  state.teams.push(savedTeam);

  saveState();
  hideTeamForm();
  renderTeamOptions();
  renderMemberOptions();
  render();
}

async function handleTeamAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.closest("[data-id]").dataset.id;
  if (button.dataset.action === "delete-team") {
    const deleted = await deleteTeamRecord(id);
    if (!deleted) return;
    state.teams = state.teams.filter((team) => team.id !== id);
    state.assignments = state.assignments.filter((assignment) => assignment.teamId !== id);
    saveState();
    renderTeamOptions();
    renderMemberOptions();
    render();
  }
}

async function handleAssignmentSubmit(event) {
  event.preventDefault();
  if (!state.teams.length) {
    alert("Add at least one team before assigning a task.");
    return;
  }

  const team = getTeam(elements.assignmentTeam.value);
  if (!team) {
    alert("Select a team.");
    return;
  }

  if (!elements.assignmentMember.value) {
    alert("Select a member.");
    return;
  }

  const roleInfo = roles.find((item) => item.id === elements.assignmentRole.value);
  const editingId = elements.editingAssignmentId.value;
  const existing = state.assignments.find((item) => item.id === editingId);
  const assignment = {
    id: existing?.id || crypto.randomUUID(),
    date: elements.assignmentDate.value,
    role: elements.assignmentRole.value,
    teamId: team.id,
    memberName: elements.assignmentMember.value,
    title: roleInfo.defaultTitle,
    notes: elements.assignmentNotes.value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const savedAssignment = await saveAssignmentRecord(assignment, Boolean(existing));
  if (!savedAssignment) return;

  if (existing) {
    Object.assign(existing, savedAssignment);
  } else {
    state.assignments.push(savedAssignment);
  }

  await queueMail([savedAssignment]);
  saveState();
  hideAssignForm();
  render();
}

async function handleAssignmentAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.closest("[data-id]").dataset.id;
  if (button.dataset.action === "edit-assignment") {
    const assignment = state.assignments.find((item) => item.id === id);
    if (!assignment) return;
    showAssignForm(assignment);
    elements.assignmentForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (button.dataset.action === "delete-assignment") {
    const deleted = await deleteAssignmentRecord(id);
    if (!deleted) return;
    state.assignments = state.assignments.filter((assignment) => assignment.id !== id);
    saveState();
    render();
  }
}

async function handleMailAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.closest("[data-id]").dataset.id;
  const mail = state.mail.find((item) => item.id === id);
  if (!mail) return;

  if (button.dataset.action === "sent") {
    const updated = await updateMailRecord(id, { status: "sent" });
    if (!updated) return;
    mail.status = "sent";
  }
  if (button.dataset.action === "delete-mail") {
    const deleted = await deleteMailRecord(id);
    if (!deleted) return;
    state.mail = state.mail.filter((item) => item.id !== id);
  }
  saveState();
  render();
}

async function markAllMailSent() {
  const updated = await markAllMailSentRemote();
  if (!updated) return;
  state.mail.forEach((mail) => {
    mail.status = "sent";
  });
  saveState();
  render();
}

function render() {
  updateStats();
  renderDashboard();
  renderTeams();
  renderSchedule();
  renderMail();
}

function updateStats() {
  const today = toDateInput(new Date());
  const weekStart = startOfWeek(new Date());
  const weekEnd = addDays(weekStart, 6);

  elements.teamCount.textContent = state.teams.length;
  elements.todayCount.textContent = state.assignments.filter((item) => item.date === today).length;
  elements.weekCount.textContent = state.assignments.filter((item) => isBetween(item.date, weekStart, weekEnd)).length;
  elements.mailCount.textContent = state.mail.filter((item) => item.status === "pending").length;
}

function renderDashboard() {
  const date = elements.dashboardDate.value;
  const assignments = roles.map((role) => {
    return state.assignments.find((item) => item.date === date && item.role === role.id) || { role: role.id };
  });

  elements.dashboardSubtitle.textContent = formatLongDate(parseDate(date));
  elements.todaySessions.innerHTML = "";

  assignments.forEach((assignment) => {
    const roleInfo = roles.find((item) => item.id === assignment.role);
    const team = getTeam(assignment.teamId);
    const fragment = elements.sessionTemplate.content.cloneNode(true);

    fragment.querySelector(".role-badge").textContent = roleInfo.label;
    fragment.querySelector("h2").textContent = assignment.title || roleInfo.defaultTitle;
    fragment.querySelector(".intern-name").textContent = assignment.memberName || "Not assigned";
    fragment.querySelector(".session-meta").textContent = team
      ? `${team.name} | Leader: ${team.leaderName}`
      : "Assign this role from Task Assign.";
    fragment.querySelector(".session-notes").textContent = assignment.notes || "";

    elements.todaySessions.appendChild(fragment);
  });
}

function renderTeams() {
  elements.teamList.innerHTML = "";
  if (!state.teams.length) {
    elements.teamList.appendChild(emptyState("No teams added yet."));
    return;
  }

  state.teams
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((team) => {
      const item = document.createElement("article");
      item.className = "intern-item";
      item.dataset.id = team.id;
      item.innerHTML = `
        <div class="item-head">
          <div>
            <h2>${escapeHtml(team.name)}</h2>
            <p>${escapeHtml(team.leaderName)} | ${escapeHtml(team.leaderEmail)}</p>
          </div>
          <span class="pill">${team.members.length} members</span>
        </div>
        <p class="item-meta">${escapeHtml(team.members.join(", "))}</p>
        <div class="item-actions">
          <button class="small-button danger" type="button" data-action="delete-team">Delete</button>
        </div>
      `;
      elements.teamList.appendChild(item);
    });
}

function renderSchedule() {
  const weekStart = startOfWeek(new Date());
  const weekEnd = addDays(weekStart, 6);
  let assignments = state.assignments.slice();

  if (elements.scheduleFilter.value === "week") {
    assignments = assignments.filter((item) => isBetween(item.date, weekStart, weekEnd));
  }

  elements.scheduleList.innerHTML = "";
  if (!assignments.length) {
    elements.scheduleList.appendChild(emptyState("No assigned tasks in this view."));
    return;
  }

  assignments
    .slice()
    .sort((a, b) => `${a.date}-${roleIndex(a.role)}`.localeCompare(`${b.date}-${roleIndex(b.role)}`))
    .forEach((assignment) => {
      const team = getTeam(assignment.teamId);
      const roleInfo = roles.find((item) => item.id === assignment.role);
      const item = document.createElement("article");
      item.className = "schedule-item";
      item.dataset.id = assignment.id;
      item.innerHTML = `
        <div class="item-head">
          <div>
            <h2>${escapeHtml(roleInfo.label)}: ${escapeHtml(assignment.memberName || "Missing member")}</h2>
            <p>${formatLongDate(parseDate(assignment.date))} | ${escapeHtml(team?.name || "Missing team")}</p>
          </div>
          <span class="pill">${escapeHtml(team?.leaderName || "Missing leader")}</span>
        </div>
        <p class="item-meta">${escapeHtml(assignment.notes || `Leader email: ${team?.leaderEmail || "Missing email"}`)}</p>
        <div class="item-actions">
          <button class="small-button" type="button" data-action="edit-assignment">Edit</button>
          <button class="small-button danger" type="button" data-action="delete-assignment">Delete</button>
        </div>
      `;
      elements.scheduleList.appendChild(item);
    });
}

function renderRoleOptions() {
  elements.assignmentRole.innerHTML = roles
    .map((role) => `<option value="${role.id}">${escapeHtml(role.label)}</option>`)
    .join("");
}

function renderTeamOptions(selectedId = elements.assignmentTeam.value) {
  const query = elements.teamSearch.value.trim().toLowerCase();
  const teams = state.teams.filter((team) => {
    const searchable = `${team.name} ${team.leaderName} ${team.leaderEmail} ${team.members.join(" ")}`.toLowerCase();
    return searchable.includes(query);
  });

  elements.assignmentTeam.innerHTML = [
    `<option value="">Select team</option>`,
    ...teams.map((team) => `<option value="${team.id}" ${team.id === selectedId ? "selected" : ""}>${escapeHtml(team.name)} - ${escapeHtml(team.leaderName)}</option>`)
  ].join("");
  renderMemberOptions();
}

function renderMemberOptions(selectedMember = elements.assignmentMember.value) {
  const team = getTeam(elements.assignmentTeam.value);
  const members = team?.members || [];
  elements.assignmentMember.innerHTML = [
    `<option value="">Select member</option>`,
    ...members.map((member) => `<option value="${escapeHtml(member)}" ${member === selectedMember ? "selected" : ""}>${escapeHtml(member)}</option>`)
  ].join("");
}

function resetAssignmentForm() {
  elements.assignmentFormTitle.textContent = "Assign task";
  elements.saveAssignmentButton.textContent = "Save Assignment and Queue Mail";
  elements.editingAssignmentId.value = "";
  elements.teamSearch.value = "";
  elements.assignmentDate.value = toDateInput(new Date());
  elements.assignmentNotes.value = "";
  if (elements.assignmentRole.options.length) {
    elements.assignmentRole.selectedIndex = 0;
  }
  renderTeamOptions("");
  renderMemberOptions("");
}

function fillAssignmentForm(assignment) {
  const team = getTeam(assignment.teamId);
  elements.assignmentFormTitle.textContent = "Edit assigned task";
  elements.saveAssignmentButton.textContent = "Update Assignment and Queue Mail";
  elements.editingAssignmentId.value = assignment.id;
  elements.teamSearch.value = team?.name || "";
  renderTeamOptions(assignment.teamId);
  elements.assignmentTeam.value = assignment.teamId;
  renderMemberOptions(assignment.memberName);
  elements.assignmentMember.value = assignment.memberName;
  elements.assignmentRole.value = assignment.role;
  elements.assignmentDate.value = assignment.date;
  elements.assignmentNotes.value = assignment.notes || "";
}

function renderMail() {
  elements.mailList.innerHTML = "";
  if (!state.mail.length) {
    elements.mailList.appendChild(emptyState("No mail notifications queued."));
    return;
  }

  state.mail
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .forEach((mail) => {
      const href = mailtoHref(mail);
      const item = document.createElement("article");
      item.className = "mail-item";
      item.dataset.id = mail.id;
      item.innerHTML = `
        <div class="item-head">
          <div>
            <h2>${escapeHtml(mail.toName)}</h2>
            <p>${escapeHtml(mail.toEmail)}</p>
          </div>
          <span class="pill ${mail.status}">${mail.status}</span>
        </div>
        <p class="item-meta">${escapeHtml(mail.teamName || "Team not recorded")} | ${escapeHtml(mail.task || mail.subject)}</p>
        <div class="item-actions">
          <a class="small-button" href="${escapeHtml(href)}">Open Email</a>
          <button class="small-button" type="button" data-action="sent">Mark Sent</button>
          <button class="small-button danger" type="button" data-action="delete-mail">Delete</button>
        </div>
      `;
      elements.mailList.appendChild(item);
    });
}

async function queueMail(assignments) {
  for (const assignment of assignments) {
    const team = getTeam(assignment.teamId);
    const roleInfo = roles.find((item) => item.id === assignment.role);
    if (!team || !roleInfo) continue;

    const dateLabel = formatLongDate(parseDate(assignment.date));
    const body = `Hi ${team.leaderName},\n\nMorning session assignment details:\n\nTeam name: ${team.name}\nTeam leader: ${team.leaderName}\nLeader email: ${team.leaderEmail}\nMember: ${assignment.memberName}\nDate: ${dateLabel}\nAssigned task: ${roleInfo.label}${assignment.notes ? `\nNotes: ${assignment.notes}` : ""}\n\nPlease inform the member and ensure they are ready before the morning session starts.\n\nIf the assigned member is taking leave on the assigned date, you have to ensure that the task is taken over by someone else.\n\nThanks\nLebin Lenin\nAcademic Advisor\nBridgeon Solutions`;

    const mail = {
      id: crypto.randomUUID(),
      toName: team.leaderName,
      toEmail: team.leaderEmail,
      subject: `Morning session assignment - ${team.name}`,
      teamName: team.name,
      memberName: assignment.memberName,
      date: dateLabel,
      task: `${roleInfo.label} for ${assignment.memberName} on ${formatShortDate(assignment.date)}`,
      body,
      status: "pending",
      createdAt: new Date().toISOString()
    };
    const savedMail = await saveMailRecord(mail);
    if (savedMail) {
      state.mail.push(savedMail);
    }
  }
}

function getTeam(id) {
  return state.teams.find((team) => team.id === id);
}

async function loadRemoteState() {
  if (!isSupabaseConfigured || !currentUser) return;

  const [teamsResult, assignmentsResult, mailResult] = await Promise.all([
    supabaseClient.from("teams").select("*").order("created_at", { ascending: true }),
    supabaseClient.from("assignments").select("*").order("assignment_date", { ascending: true }),
    supabaseClient.from("mail_queue").select("*").order("created_at", { ascending: false })
  ]);

  const error = teamsResult.error || assignmentsResult.error || mailResult.error;
  if (error) {
    alert(error.message);
    return;
  }

  state.teams = teamsResult.data.map(fromDbTeam);
  state.assignments = assignmentsResult.data.map(fromDbAssignment);
  state.mail = mailResult.data.map(fromDbMail);
  saveState();
}

async function saveTeamRecord(team) {
  if (!isSupabaseConfigured || !currentUser) {
    saveState();
    return team;
  }

  const { data, error } = await supabaseClient
    .from("teams")
    .insert(toDbTeam(team))
    .select()
    .single();

  if (error) {
    alert(error.message);
    return null;
  }
  return fromDbTeam(data);
}

async function deleteTeamRecord(id) {
  if (!isSupabaseConfigured || !currentUser) return true;
  const { error } = await supabaseClient.from("teams").delete().eq("id", id);
  if (error) {
    alert(error.message);
    return false;
  }
  return true;
}

async function saveAssignmentRecord(assignment, isUpdate) {
  if (!isSupabaseConfigured || !currentUser) {
    saveState();
    return assignment;
  }

  const query = isUpdate
    ? supabaseClient.from("assignments").update(toDbAssignment(assignment)).eq("id", assignment.id)
    : supabaseClient.from("assignments").insert(toDbAssignment(assignment));
  const { data, error } = await query.select().single();

  if (error) {
    alert(error.message);
    return null;
  }
  return fromDbAssignment(data);
}

async function deleteAssignmentRecord(id) {
  if (!isSupabaseConfigured || !currentUser) return true;
  const { error } = await supabaseClient.from("assignments").delete().eq("id", id);
  if (error) {
    alert(error.message);
    return false;
  }
  return true;
}

async function saveMailRecord(mail) {
  if (!isSupabaseConfigured || !currentUser) {
    saveState();
    return mail;
  }

  const { data, error } = await supabaseClient
    .from("mail_queue")
    .insert(toDbMail(mail))
    .select()
    .single();

  if (error) {
    alert(error.message);
    return null;
  }
  return fromDbMail(data);
}

async function updateMailRecord(id, fields) {
  if (!isSupabaseConfigured || !currentUser) return true;
  const { error } = await supabaseClient.from("mail_queue").update(fields).eq("id", id);
  if (error) {
    alert(error.message);
    return false;
  }
  return true;
}

async function deleteMailRecord(id) {
  if (!isSupabaseConfigured || !currentUser) return true;
  const { error } = await supabaseClient.from("mail_queue").delete().eq("id", id);
  if (error) {
    alert(error.message);
    return false;
  }
  return true;
}

async function markAllMailSentRemote() {
  if (!isSupabaseConfigured || !currentUser) return true;
  const { error } = await supabaseClient
    .from("mail_queue")
    .update({ status: "sent" })
    .eq("status", "pending");
  if (error) {
    alert(error.message);
    return false;
  }
  return true;
}

function toDbTeam(team) {
  return {
    id: team.id,
    user_id: currentUser.id,
    name: team.name,
    leader_name: team.leaderName,
    leader_email: team.leaderEmail,
    members: team.members,
    created_at: team.createdAt
  };
}

function fromDbTeam(row) {
  return {
    id: row.id,
    name: row.name,
    leaderName: row.leader_name,
    leaderEmail: row.leader_email,
    members: Array.isArray(row.members) ? row.members : [],
    createdAt: row.created_at
  };
}

function toDbAssignment(assignment) {
  return {
    id: assignment.id,
    user_id: currentUser.id,
    team_id: assignment.teamId,
    member_name: assignment.memberName,
    role: assignment.role,
    title: assignment.title,
    assignment_date: assignment.date,
    notes: assignment.notes,
    created_at: assignment.createdAt,
    updated_at: assignment.updatedAt
  };
}

function fromDbAssignment(row) {
  return {
    id: row.id,
    date: row.assignment_date,
    role: row.role,
    teamId: row.team_id,
    memberName: row.member_name,
    title: row.title,
    notes: row.notes || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toDbMail(mail) {
  return {
    id: mail.id,
    user_id: currentUser.id,
    to_name: mail.toName,
    to_email: mail.toEmail,
    subject: mail.subject,
    team_name: mail.teamName,
    member_name: mail.memberName,
    assignment_date: mail.date,
    task: mail.task,
    body: mail.body,
    status: mail.status,
    created_at: mail.createdAt
  };
}

function fromDbMail(row) {
  return {
    id: row.id,
    toName: row.to_name,
    toEmail: row.to_email,
    subject: row.subject,
    teamName: row.team_name,
    memberName: row.member_name,
    date: row.assignment_date,
    task: row.task,
    body: row.body,
    status: row.status,
    createdAt: row.created_at
  };
}

function mailtoHref(mail) {
  return `mailto:${encodeURIComponent(mail.toEmail)}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
}

function emptyState(text) {
  const item = document.createElement("div");
  item.className = "empty-state";
  item.textContent = text;
  return item;
}

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored) {
      return {
        teams: stored.teams || [],
        assignments: stored.assignments || [],
        mail: stored.mail || []
      };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY));
    if (legacy?.mail?.length) {
      return { teams: [], assignments: [], mail: legacy.mail };
    }
  } catch {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  }

  return { teams: [], assignments: [], mail: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function roleIndex(role) {
  return roles.findIndex((item) => item.id === role);
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeek(date) {
  const copy = startOfDay(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  return copy;
}

function addDays(date, amount) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

function toDateInput(date) {
  const copy = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return copy.toISOString().slice(0, 10);
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isBetween(value, start, end) {
  const date = parseDate(value);
  return date >= startOfDay(start) && date <= startOfDay(end);
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

function formatShortDate(value) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric"
  }).format(parseDate(value));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
