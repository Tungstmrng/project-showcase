// ==========================================
// ADMIN PROJECT SUBMISSION MANAGEMENT
// ==========================================

// DOM ELEMENTS

const competitionForm = document.getElementById("competitionForm");
const competitionName = document.getElementById("competitionName");
const competitionDuration = document.getElementById("competitionDuration");
const competitionMessage = document.getElementById("competitionMessage");
const competitionList = document.getElementById("competitionList");

const createCompetitionButton = document.getElementById(
  "createCompetitionButton",
);

const refreshCompetitionsButton = document.getElementById(
  "refreshCompetitionsButton",
);

// ADMIN INFORMATION

// STAFF INFORMATION

let currentUser = null;
let currentRole = null;
let isAdminVerified = false;

// ===============================
// CHECK STAFF ACCESS
// ===============================

async function checkStaffAccess() {
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    window.location.href = "login.html";
    return false;
  }

  currentUser = user;

  const { data: staff, error } = await supabaseClient
    .from("admin_users")
    .select("user_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Staff verification error:", error);
    competitionMessage.textContent = "Unable to verify staff access.";
    return false;
  }

  if (!staff || !["admin", "teacher"].includes(staff.role)) {
    competitionMessage.textContent = "Access denied. Staff only.";
    competitionList.innerHTML = "";
    return false;
  }

  currentRole = staff.role;
  isAdminVerified = true;

  return true;
}

function applyRolePermissions() {
  if (currentRole !== "admin") {
    // Hide the Create Submission Program section.
    document.querySelectorAll('[data-role="admin"]').forEach((element) => {
      element.style.display = "none";
    });
  }
}

// ==========================================
// CHECK ADMIN AUTHORIZATION
// ==========================================

async function checkCompetitionAdmin() {
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    window.location.href = "login.html";
    return false;
  }

  currentUser = user;

  const { data: admin, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Admin verification error:", error);
    competitionMessage.textContent = "Unable to verify administrator access.";
    return false;
  }

  if (!admin) {
    competitionMessage.textContent = "Access denied. Admins only.";
    competitionForm.querySelector("button").disabled = true;
    competitionList.textContent = "";
    return false;
  }

  isAdminVerified = true;
  return true;
}

// ==========================================
// LOG ADMIN ACTIVITY
// ==========================================

async function logAdminActivity(action, details) {
  if (!currentUser || !isAdminVerified) return;

  const { error } = await supabaseClient.from("admin_activity_logs").insert({
    user_id: currentUser.id,
    action: action,
    details: details,
  });

  if (error) {
    console.error("Failed to save admin activity:", error);
  }
}

// ==========================================
// LOAD SUBMISSION PROGRAMS
// ==========================================

async function loadCompetitions() {
  competitionList.textContent = "Loading competitions...";

  const { data: competitions, error } = await supabaseClient
    .from("competitions")
    .select(
      `
      id,
      name,
      duration_months,
      status,
      created_at,
      competition_months (
        id,
        month_number,
        status,
        started_at,
        closed_at
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load competitions error:", error);

    competitionList.textContent =
      "Failed to load competitions: " + error.message;

    return;
  }

  displayCompetitions(competitions || []);
}

// ==========================================
// DISPLAY SUBMISSION PROGRAMS
// ==========================================

function displayCompetitions(competitions) {
  competitionList.innerHTML = "";

  if (competitions.length === 0) {
    competitionList.textContent = "No submission programs created yet.";
    return;
  }

  competitions.forEach((competition) => {
    const card = document.createElement("div");
    card.className = "competition-card";

    // CARD HEADER

    const header = document.createElement("div");
    header.className = "competition-card-header";

    const title = document.createElement("h3");
    title.textContent = competition.name;

    const status = document.createElement("span");
    status.className = "competition-status";
    status.dataset.status = competition.status || "unknown";
    status.textContent = (competition.status || "Unknown").toUpperCase();

    header.append(title, status);

    // PROGRAM INFORMATION

    const information = document.createElement("div");
    information.className = "competition-information";

    const duration = document.createElement("div");
    duration.className = "competition-info-item";

    duration.innerHTML = `
      <span>Duration</span>
      <strong>${competition.duration_months} Months</strong>
    `;

    const totalPeriods = document.createElement("div");
    totalPeriods.className = "competition-info-item";

    totalPeriods.innerHTML = `
      <span>Total Periods</span>
      <strong>${competition.duration_months} Periods</strong>
    `;

    information.append(duration, totalPeriods);

    // SUBMISSION PERIODS

    const periodsSection = document.createElement("div");
    periodsSection.className = "competition-periods";

    const periodsHeader = document.createElement("h4");
    periodsHeader.textContent = "Submission Periods";

    const monthsContainer = document.createElement("div");
    monthsContainer.className = "competition-months";

    const months = [...(competition.competition_months || [])].sort(
      (a, b) => a.month_number - b.month_number,
    );

    months.forEach((month, index) => {
      const monthItem = document.createElement("div");
      monthItem.className = "competition-month-item";

      const monthInfo = document.createElement("div");
      monthInfo.className = "competition-month-info";

      const monthName = document.createElement("strong");
      monthName.textContent = `Period ${month.month_number}`;

      const monthStatus = document.createElement("span");
      monthStatus.className = "period-status";
      monthStatus.dataset.status = month.status || "unknown";
      monthStatus.textContent = (month.status || "Unknown").toUpperCase();

      monthInfo.append(monthName, monthStatus);

      const actions = document.createElement("div");
      actions.className = "competition-month-actions";

      const previousMonthClosed =
        index === 0 || months[index - 1].status === "closed";

      // OPEN PERIOD BUTTON

      if (
        currentRole === "admin" &&
        month.status === "locked" &&
        previousMonthClosed
      ) {
        const startButton = document.createElement("button");

        startButton.textContent = "Open Period";
        startButton.className = "start-month-button";

        startButton.addEventListener("click", async () => {
          await manageCompetitionMonth(
            "start_competition_month",
            month.id,
            "start",
            competition.name,
            month.month_number,
          );
        });

        actions.appendChild(startButton);
      }

      // CLOSE PERIOD BUTTON

      if (currentRole === "admin" && month.status === "active") {
        const closeButton = document.createElement("button");

        closeButton.textContent = "Close Period";
        closeButton.className = "close-month-button";

        closeButton.addEventListener("click", async () => {
          await manageCompetitionMonth(
            "close_competition_month",
            month.id,
            "close",
            competition.name,
            month.month_number,
          );
        });

        actions.appendChild(closeButton);
      }

      // PERIOD TOP 3 PROJECTS

      const leaderboardSection = document.createElement("div");
      leaderboardSection.className = "period-leaderboard";

      const leaderboardButton = document.createElement("button");
      leaderboardButton.className = "view-period-leaderboard-button";
      leaderboardButton.textContent = "View Top 3";

      const leaderboardContainer = document.createElement("div");
      leaderboardContainer.className = "period-leaderboard-content";
      leaderboardContainer.style.display = "none";

      leaderboardButton.addEventListener("click", async () => {
        const isHidden = leaderboardContainer.style.display === "none";

        if (isHidden) {
          leaderboardContainer.style.display = "block";
          leaderboardButton.textContent = "Hide Top 3";

          if (month.status === "locked") {
            leaderboardContainer.textContent = "Period not started yet.";
          } else {
            await loadPeriodTopProjects(month.id, leaderboardContainer);
          }
        } else {
          leaderboardContainer.style.display = "none";
          leaderboardButton.textContent = "View Top 3";
        }
      });

      leaderboardSection.append(leaderboardButton, leaderboardContainer);

      monthItem.append(monthInfo, actions, leaderboardSection);

      monthsContainer.appendChild(monthItem);
    });

    periodsSection.append(periodsHeader, monthsContainer);

    card.append(header, information, periodsSection);

    competitionList.appendChild(card);
  });
}

async function loadPeriodTopProjects(monthId, container) {
  container.textContent = "Loading top projects...";

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
      id,
      title,
      author_name,
      created_at,
      project_likes (
        id
      )
    `,
    )
    .eq("competition_month_id", monthId)
    .eq("is_archived", false);

  if (error) {
    console.error("Period leaderboard error:", error);
    container.textContent = "Failed to load top projects.";
    return;
  }

  const rankedProjects = (projects || [])
    .map((project) => ({
      ...project,
      totalLikes: project.project_likes?.length || 0,
    }))
    .sort(
      (a, b) =>
        b.totalLikes - a.totalLikes ||
        new Date(a.created_at) - new Date(b.created_at),
    )
    .slice(0, 3);

  if (rankedProjects.length === 0) {
    container.textContent = "No approved projects in this period yet.";
    return;
  }

  const table = document.createElement("table");
  table.className = "period-top-projects-table";

  const header = document.createElement("thead");
  header.innerHTML = `
    <tr>
      <th>Rank</th>
      <th>Student</th>
      <th>Project</th>
      <th>Likes</th>
    </tr>
  `;

  const body = document.createElement("tbody");

  rankedProjects.forEach((project, index) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>#${index + 1}</td>
      <td></td>
      <td></td>
      <td>${project.totalLikes}</td>
    `;

    row.children[1].textContent = project.author_name || "Unknown";
    row.children[2].textContent = project.title || "Untitled Project";

    body.appendChild(row);
  });

  table.append(header, body);

  container.innerHTML = "";
  container.appendChild(table);
}

// ==========================================
// MANAGE SUBMISSION PERIOD
// ==========================================

async function manageCompetitionMonth(
  functionName,
  monthId,
  action,
  programName,
  monthNumber,
) {
  if (!isAdminVerified) return;

  const confirmed = confirm(
    `Are you sure you want to ${action} Period ${monthNumber} of "${programName}"?`,
  );

  if (!confirmed) return;

  const { error } = await supabaseClient.rpc(functionName, {
    p_month_id: monthId,
  });

  if (error) {
    console.error("Competition month error:", error);

    alert("Failed to " + action + " month: " + error.message);
    return;
  }

  const activityAction =
    action === "close"
      ? "competition_period_closed"
      : "competition_period_opened";

  const activityDetails = `Admin ${action === "close" ? "closed" : "opened"} Period ${monthNumber} of "${programName}".`;

  await logAdminActivity(activityAction, activityDetails);

  alert(`Competition Period ${monthNumber} successfully ${action}ed!`);

  await loadCompetitions();
}

// ==========================================
// CREATE SUBMISSION PROGRAM
// ==========================================

competitionForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isAdminVerified || currentRole !== "admin") return;

  const name = competitionName.value.trim();
  const duration = Number(competitionDuration.value);

  if (!name) {
    competitionMessage.textContent = "Please enter a program name.";
    return;
  }

  if (!Number.isInteger(duration) || duration < 1) {
    competitionMessage.textContent =
      "Duration must be a whole number of at least 1 month.";
    return;
  }

  createCompetitionButton.disabled = true;
  competitionMessage.textContent = "Creating program...";

  const { data, error } = await supabaseClient.rpc("create_competition", {
    p_name: name,
    p_duration_months: duration,
  });

  if (error) {
    console.error("Create competition error:", error);

    competitionMessage.textContent =
      "Failed to create program: " + error.message;

    createCompetitionButton.disabled = false;
    return;
  }

  competitionMessage.textContent = "Program created successfully!";

  console.log("New competition ID:", data);

  await logAdminActivity(
    "competition_created",
    `Admin created submission program "${name}" with ${duration} periods.`,
  );

  competitionForm.reset();

  await loadCompetitions();

  createCompetitionButton.disabled = false;
});

// ==========================================
// REFRESH SUBMISSION PROGRAMS
// ==========================================

refreshCompetitionsButton.addEventListener("click", async () => {
  await loadCompetitions();
});

// ==========================================
// INITIALIZE PAGE
// ==========================================

async function initializeCompetitionManagement() {
  const hasAccess = await checkStaffAccess();

  if (!hasAccess) return;

  applyRolePermissions();

  await loadCompetitions();
}

initializeCompetitionManagement();
