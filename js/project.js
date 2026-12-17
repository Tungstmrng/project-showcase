async function loadProjects() {
  const currentPage = window.location.pathname.split("/").pop();

  // Special layout for the Top Projects page
  if (currentPage === "top_project.html") {
    await loadPeriodRecaps();
    return;
  }

  // Existing project grid for other pages
  const container =
    document.getElementById("projectList") ||
    document.getElementById("gallery");

  const status = document.getElementById("projectStatus");

  if (!container) return;

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
      id,
      title,
      author_name,
      category,
      description,
      technologies,
      image_url,
      project_url,
      created_at,
      is_top,
      competition_month_id,
      competition_months!projects_competition_month_id_fkey (
        status
      )
    `,
    )
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load projects error:", error);
    if (status) status.textContent = "Failed to load projects.";
    return;
  }

  if (!projects || projects.length === 0) {
    if (status) status.textContent = "No projects available.";
    return;
  }

  if (status) status.textContent = "";

  const projectIds = projects.map((project) => project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  projects.forEach((project) => {
    const card = createProjectCard(project, counts, user, likedProjects);

    container.appendChild(card);
  });
}

async function loadPeriodRecaps() {
  const status = document.getElementById("projectStatus");
  const recapList = document.getElementById("periodRecapList");

  const levelFilter = document.getElementById("levelFilter");
  const selectedLevel = levelFilter?.value || "SD Beginner";

  // Reload the recap whenever the selected level changes.
  if (levelFilter) {
    levelFilter.onchange = () => {
      loadPeriodRecaps();
    };
  }

  if (!recapList) return;

  recapList.innerHTML = "";

  if (status) {
    status.textContent = "Loading period recaps...";
  }

  // Retrieve saved Top 3 winners from period_project_winners.
  const { data: recapRows, error } = await supabaseClient
    .from("period_project_winners")
    .select(
      `
      competition_month_id,
      level,
      rank_position,
      likes_at_close,
      competition_months:competition_months!period_project_winners_competition_month_id_fkey!inner (
        id,
        competition_id,
        month_number,
        status,
        competitions (
          name,
          duration_months,
          status
        )
      ),
      winner_project:projects!period_project_winners_project_id_fkey!inner (
        id,
        title,
        user_id,
        author_name,
        category,
        description,
        technologies,
        image_url,
        project_url,
        created_at,
        level,
        is_archived
      )
    `,
    )
    .eq("competition_months.status", "closed")
    .eq("winner_project.is_archived", false);

  if (error) {
    console.error("Period recap loading error:", error);

    if (status) {
      status.textContent = "Failed to load period recaps.";
    }

    return;
  }
  console.log("Period recap data:", recapRows);
  console.log("Period recap count:", recapRows?.length);

  console.log(
    "Program relationship check:",
    (recapRows || []).map((row) => ({
      competition_id: row.competition_months?.competition_id,
      competition_data: row.competition_months?.competitions,
    })),
  );

  const filteredRecapRows = (recapRows || []).filter(
    (row) => row.level === selectedLevel,
  );

  if (filteredRecapRows.length === 0) {
    if (status) {
      status.textContent = `No completed period recaps are available for ${selectedLevel}.`;
    }
    return;
  }

  // Sort by program, period, and ranking.
  filteredRecapRows.sort((a, b) => {
    const nameA = a.competition_months.competitions?.name || "";
    const nameB = b.competition_months.competitions?.name || "";

    return (
      nameA.localeCompare(nameB) ||
      a.competition_months.month_number - b.competition_months.month_number ||
      a.rank_position - b.rank_position
    );
  });

  // Retrieve participant counts for each program.
  const { data: participantRows, error: participantError } =
    await supabaseClient.rpc("get_program_participant_counts");

  if (participantError) {
    console.error("Participant count error:", participantError);
  }

  const participantCounts = {};

  (participantRows || []).forEach((row) => {
    participantCounts[row.program_id] = Number(row.total_students);
  });

  // Get project IDs for like button information.
  const projectIds = [
    ...new Set(filteredRecapRows.map((row) => row.winner_project.id)),
  ];

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  // Group winners by program.
  const groupedPrograms = {};

  filteredRecapRows.forEach((row) => {
    const period = row.competition_months;
    const programId = period.competition_id;
    const programName = period.competitions?.name || "Unnamed Program";

    if (!groupedPrograms[programId]) {
      groupedPrograms[programId] = {
        name: programName,
        duration: period.competitions?.duration_months || 0,
        status: period.competitions?.status || "unknown",
        participants: participantCounts[programId] || 0,
        periods: {},
      };
    }

    if (!groupedPrograms[programId].periods[period.id]) {
      groupedPrograms[programId].periods[period.id] = {
        monthNumber: period.month_number,
        status: period.status,
        winners: [],
      };
    }

    groupedPrograms[programId].periods[period.id].winners.push(row);
  });

  // Render each program.
  Object.values(groupedPrograms).forEach((program) => {
    const programSection = document.createElement("section");
    programSection.className = "leaderboard-section period-program-section";

    const heading = document.createElement("h2");
    heading.textContent = program.name;

    const description = document.createElement("p");
    description.textContent = "Top projects from completed submission periods.";

    const periodContainer = document.createElement("div");
    periodContainer.className = "period-recap-list";

    // Program information card
    const programInfo = document.createElement("div");
    programInfo.className = "program-info-card";

    const participantInfo = document.createElement("div");
    participantInfo.className = "program-info-item";
    participantInfo.innerHTML = `
    <span class="program-info-label">Participating Students</span>
    <strong>${program.participants}</strong>
`;

    const durationInfo = document.createElement("div");
    durationInfo.className = "program-info-item";
    durationInfo.innerHTML = `
    <span class="program-info-label">Program Duration</span>
    <strong>${program.duration} Months</strong>
`;

    const programStatus = document.createElement("div");
    programStatus.className = "program-status";

    programStatus.textContent =
      program.status.charAt(0).toUpperCase() + program.status.slice(1);

    programInfo.append(participantInfo, durationInfo, programStatus);

    programSection.append(heading, description, programInfo, periodContainer);

    // Render each period.
    Object.values(program.periods).forEach((period) => {
      const monthSection = document.createElement("section");
      monthSection.className = "period-recap-section";

      const monthHeading = document.createElement("h3");
      monthHeading.textContent = `Month ${period.monthNumber} Top Projects`;

      const winnerGrid = document.createElement("div");
      winnerGrid.className = "period-winner-grid";

      monthSection.append(monthHeading, winnerGrid);

      // Render each saved winner.
      period.winners.forEach((row) => {
        const winner = row.winner_project;

        // Use the historical like count saved when the period closed.
        counts[winner.id] = row.likes_at_close ?? 0;

        // Supply period information required by createProjectCard().
        winner.competition_month_id = row.competition_month_id;
        winner.competition_months = {
          status: period.status,
        };

        const card = createProjectCard(winner, counts, user, likedProjects);

        card.classList.add("period-winner-card");
        card.classList.add(`rank-${row.rank_position}`);

        // Show the saved ranking.
        const rankLabel = document.createElement("p");
        rankLabel.className = "period-winner-rank";
        rankLabel.textContent = `Rank #${row.rank_position}`;

        card.prepend(rankLabel);

        winnerGrid.appendChild(card);
      });

      periodContainer.appendChild(monthSection);
    });

    recapList.appendChild(programSection);
  });

  if (status) {
    status.textContent = "";
  }
}

// ========================================
// REUSABLE PROJECT CARD
// ========================================

function createProjectCard(project, counts, user, likedProjects) {
  const card = document.createElement("div");
  card.className = "project-card";

  if (project.image_url) {
    const img = document.createElement("img");
    img.src = project.image_url;
    img.alt = project.title;
    card.appendChild(img);
  }

  const info = document.createElement("div");
  info.className = "project-info";

  const title = document.createElement("h3");

  const titleLink = document.createElement("a");

  const currentPage = window.location.pathname.split("/").pop();

  titleLink.href =
    currentPage === "index.html"
      ? `./html/project_details.html?id=${project.id}`
      : `project_details.html?id=${project.id}`;

  titleLink.textContent = project.title;
  titleLink.className = "project-title-link";

  title.appendChild(titleLink);
  info.appendChild(title);

  const author = document.createElement("p");
  author.className = "project-author";
  author.textContent = `By ${project.author_name || "Unknown author"}`;
  info.appendChild(author);

  const category = document.createElement("p");
  category.textContent = project.category;
  info.appendChild(category);

  const description = document.createElement("p");
  description.textContent = project.description;
  info.appendChild(description);

  const bottom = document.createElement("div");
  bottom.className = "project-bottom";

  const tech = document.createElement("p");
  tech.className = "project-tech";

  tech.textContent = Array.isArray(project.technologies)
    ? project.technologies.join(", ")
    : "";

  bottom.appendChild(tech);

  if (project.project_url) {
    const link = document.createElement("a");
    link.href = project.project_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "link-button";
    link.textContent = "Visit Project";

    bottom.appendChild(link);
  }

  const likeButton = createProjectLikeButton(
    project.id,
    counts[project.id] || 0,
    user,
    likedProjects,
    project.competition_month_id,
    project.competition_months?.status,
  );

  info.appendChild(bottom);
  info.appendChild(likeButton);

  card.appendChild(info);

  return card;
}

loadProjects();
