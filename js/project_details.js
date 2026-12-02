async function loadProjectDetails() {
  const container = document.getElementById("projectDetails");

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");

  if (!projectId) {
    container.innerHTML = "<p>Project not found.</p>";
    return;
  }

  const { data: project, error } = await supabaseClient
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
    .eq("id", projectId)
    .single();

  if (error || !project) {
    console.error("Project details error:", error);
    container.innerHTML = "<p>Unable to load project details.</p>";
    return;
  }

  container.innerHTML = "";

  const content = document.createElement("div");
  content.className = "project-details-card";

  if (project.image_url) {
    const image = document.createElement("img");
    image.src = project.image_url;
    image.alt = project.title;
    image.className = "project-details-image";
    content.appendChild(image);
  }

  const info = document.createElement("div");
  info.className = "project-details-info";

  const title = document.createElement("h1");
  title.textContent = project.title;

  const author = document.createElement("p");
  author.className = "project-author";
  author.textContent = `By ${project.author_name || "Unknown author"}`;

  const category = document.createElement("p");
  category.textContent = project.category || "Uncategorized";

  const descriptionTitle = document.createElement("h3");
  descriptionTitle.textContent = "About This Project";

  const description = document.createElement("p");
  description.textContent = project.description || "No description available.";

  const technologiesTitle = document.createElement("h3");
  technologiesTitle.textContent = "Technologies Used";

  const technologies = document.createElement("p");
  technologies.textContent = Array.isArray(project.technologies)
    ? project.technologies.join(", ")
    : "Not specified";

  info.append(
    title,
    author,
    category,
    descriptionTitle,
    description,
    technologiesTitle,
    technologies,
  );

  if (project.project_url) {
    const link = document.createElement("a");
    link.href = project.project_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "link-button";
    link.textContent = "Visit Project";

    info.appendChild(link);
  }

  content.appendChild(info);
  container.appendChild(content);
}

loadProjectDetails();
