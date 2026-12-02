async function loadProjects() {
  const container =
    document.getElementById("projectList") ||
    document.getElementById("gallery");

  const status = document.getElementById("projectStatus");

  if (!container) return;

  let query = supabaseClient.from("projects").select(`
        id,
        title,
        author_name,
        category,
        description,
        technologies,
        image_url,
        project_url,
        created_at,
        is_top
    `);

  // Only filter the Top Project page
  const currentPage = window.location.pathname.split("/").pop();

  if (currentPage === "top_project.html") {
    query = query.eq("is_top", true);
  }

  const { data: projects, error } = await query.order("created_at", {
    ascending: false,
  });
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

  // Load likes for all displayed projects
  const projectIds = projects.map((project) => project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);
  projects.forEach((project) => {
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
    titleLink.href = `./html/project_details.html?id=${project.id}`;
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

    // Technologies and button share one container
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
    );

    info.appendChild(bottom);
    info.appendChild(likeButton);

    card.appendChild(info);
    container.appendChild(card);
  });
}

loadProjects();
