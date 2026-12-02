async function loadFeaturedProjects() {
  const container = document.getElementById("featuredProjectList");
  const status = document.getElementById("featuredProjectStatus");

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
      created_at
    `,
    )
    .eq("is_top", true)
    .order("created_at", { ascending: false })
    .limit(3);

  if (error) {
    console.error("Featured projects error:", error);
    status.textContent = "Failed to load featured projects.";
    return;
  }

  container.innerHTML = "";

  if (!projects || projects.length === 0) {
    status.textContent = "No featured projects available yet.";
    return;
  }

  status.textContent = "";

  const projectIds = projects.map((project) => project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  projects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "project-card";

    if (project.image_url) {
      const image = document.createElement("img");
      image.src = project.image_url;
      image.alt = project.title;
      card.appendChild(image);
    }

    const info = document.createElement("div");
    info.className = "project-info";

    const title = document.createElement("h3");

    const titleLink = document.createElement("a");
    titleLink.href = `./html/project_details.html?id=${project.id}`;
    titleLink.textContent = project.title;
    titleLink.className = "project-title-link";

    title.appendChild(titleLink);

    const author = document.createElement("p");
    author.className = "project-author";
    author.textContent = "By " + (project.author_name || "Unknown author");

    const category = document.createElement("p");
    category.textContent = project.category || "Uncategorized";

    const description = document.createElement("p");
    description.textContent = project.description || "";

    info.append(title, author, category, description);

    const bottom = document.createElement("div");
    bottom.className = "project-bottom";

    const technologies = document.createElement("p");
    technologies.className = "project-tech";
    technologies.textContent = Array.isArray(project.technologies)
      ? project.technologies.join(", ")
      : "";

    bottom.appendChild(technologies);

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

loadFeaturedProjects();
