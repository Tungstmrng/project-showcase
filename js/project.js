async function loadProjects() {
  const currentPage = window.location.pathname.split("/").pop();

  // Special layout for the Top Projects page
  if (currentPage === "top_project.html") {
    await loadLevelLeaderboards();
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
      competition_months (
        status
      )
    `,
    )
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

async function loadLevelLeaderboards() {
  const status = document.getElementById("projectStatus");

  const levels = [
    { name: "SD Beginner", container: "sdBeginnerProjects" },
    { name: "SD Advanced", container: "sdAdvancedProjects" },
    { name: "SMP", container: "smpProjects" },
    { name: "SMA", container: "smaProjects" },
  ];

  const { data: projects, error } = await supabaseClient.from("projects")
    .select(`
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
      competition_months (
        status
      )
    `);

  if (error) {
    console.error("Leaderboard loading error:", error);

    if (status) {
      status.textContent = "Failed to load leaderboards.";
    }

    return;
  }

  if (status) status.textContent = "";

  if (!projects || projects.length === 0) {
    if (status) status.textContent = "No projects available.";
    return;
  }

  const projectIds = projects.map((project) => project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  // Add like counts to each project
  projects.forEach((project) => {
    project.likeCount = counts[project.id] || 0;
  });

  // Generate each level leaderboard
  levels.forEach((level) => {
    const container = document.getElementById(level.container);

    if (!container) return;

    const levelProjects = projects
      .filter((project) => project.level === level.name)
      .sort((a, b) => b.likeCount - a.likeCount)
      .slice(0, 3);

    if (levelProjects.length === 0) {
      container.innerHTML = "<p>No projects available for this level.</p>";
      return;
    }

    levelProjects.forEach((project, index) => {
      const card = createProjectCard(project, counts, user, likedProjects);

      // Add ranking number
      const ranking = document.createElement("div");
      ranking.className = "project-ranking";
      ranking.textContent = `#${index + 1}`;

      card.prepend(ranking);

      container.appendChild(card);
    });
  });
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
