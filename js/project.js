async function loadProjects() {
    const container =
        document.getElementById("projectList") ||
        document.getElementById("gallery");

    const status = document.getElementById("projectStatus");

    if (!container) return;

    const { data: projects, error } = await supabaseClient
        .from("projects")
        .select("id, title, author_name, category, description, technologies, image_url, project_url, created_at")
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

    projects.forEach(project => {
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
        title.textContent = project.title;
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

        info.appendChild(bottom);
        card.appendChild(info);
        container.appendChild(card);
    });
}

loadProjects();