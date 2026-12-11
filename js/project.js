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

  if (!recapList) return;

  recapList.innerHTML = "";

  if (status) {
    status.textContent = "Loading period recaps...";
  }

  // Get completed periods that have a saved winner.
  const { data: periods, error } = await supabaseClient
    .from("competition_months")
    .select(
      `
      id,
      competition_id,
      month_number,
      status,
      winner_project_id,
      winner_likes_count,
      competitions (
        name
      ),
      winner_project:projects!competition_months_winner_project_id_fkey (
        id,
        title,
        author_name,
        category,
        description,
        technologies,
        image_url,
        project_url,
        created_at,
        level,
        competition_month_id,
        is_archived
      )
    `,
    )
    .eq("status", "closed")
    .not("winner_project_id", "is", null)
    .eq("winner_project.is_archived", false)
    .order("month_number", { ascending: true });

  if (error) {
    console.error("Period recap loading error:", error);

    if (status) {
      status.textContent = "Failed to load period recaps.";
    }

    return;
  }

  const visiblePeriods = (periods || []).filter(
    (period) =>
      period.winner_project && period.winner_project.is_archived === false,
  );

  if (visiblePeriods.length === 0) {
    if (status) {
      status.textContent = "No completed period recaps are available yet.";
    }

    return;
  }

  // Get project IDs for like button information.
  const projectIds = visiblePeriods.map((period) => period.winner_project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  // Group periods by submission program.
  const groupedPeriods = {};

  visiblePeriods.forEach((period) => {
    const programName = period.competitions?.name || "Unnamed Program";

    if (!groupedPeriods[period.competition_id]) {
      groupedPeriods[period.competition_id] = {
        name: programName,
        periods: [],
      };
    }

    groupedPeriods[period.competition_id].periods.push(period);
  });

  // Render each program.
  Object.values(groupedPeriods).forEach((program) => {
    const programSection = document.createElement("section");
    programSection.className = "leaderboard-section period-program-section";

    const heading = document.createElement("h2");
    heading.textContent = program.name;

    const description = document.createElement("p");
    description.textContent = "Highlights from completed submission periods.";

    const periodContainer = document.createElement("div");
    periodContainer.className = "period-recap-list";

    programSection.append(heading, description, periodContainer);

    program.periods.forEach((period) => {
      const monthSection = document.createElement("section");
      monthSection.className = "period-recap-section";

      const monthHeading = document.createElement("h3");
      monthHeading.textContent = `Month ${period.month_number} Winner`;

      const winner = period.winner_project;

      // Use the saved like count from when the period closed.
      counts[winner.id] = period.winner_likes_count || 0;

      // Supply the period information required by createProjectCard().
      winner.competition_month_id = period.id;
      winner.competition_months = {
        status: period.status,
      };

      const card = createProjectCard(winner, counts, user, likedProjects);

      card.classList.add("period-winner-card");

      monthSection.append(monthHeading, card);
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
