const projectList = document.getElementById("myProjectList");
const projectStatus = document.getElementById("projectStatus");
const logoutButton = document.getElementById("logoutButton");

let currentUser = null;

// ========================================
// CHECK LOGGED-IN USER
// ========================================

async function checkUser() {
  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error || !user) {
    window.location.href = "login.html";
    return false;
  }

  currentUser = user;

  return true;
}

// ========================================
// LOAD USER PROJECTS
// ========================================

async function loadMyProjects() {
  projectStatus.textContent = "Loading your projects...";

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
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load projects error:", error);
    projectStatus.textContent = "Failed to load your projects.";
    return;
  }

  if (!projects || projects.length === 0) {
    projectStatus.textContent = "You haven't uploaded any projects yet.";
    return;
  }

  projectStatus.textContent = "";

  displayProjects(projects);
}

// ========================================
// DISPLAY PROJECTS
// ========================================

function displayProjects(projects) {
  projectList.innerHTML = "";

  projects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "project-card";

    // Project image
    if (project.image_url) {
      const img = document.createElement("img");

      img.src = project.image_url;
      img.alt = project.title;

      card.appendChild(img);
    }

    // Project title
    const title = document.createElement("h3");

    title.textContent = project.title;

    card.appendChild(title);

    // Project information
    const info = document.createElement("div");

    info.className = "project-info";

    // Author
    const author = document.createElement("p");

    author.className = "project-author";
    author.textContent = "Author: " + (project.author_name || "Unknown author");

    info.appendChild(author);

    // Category
    const category = document.createElement("p");

    category.textContent = project.category;

    info.appendChild(category);

    // Description
    const description = document.createElement("p");

    description.textContent = project.description;

    info.appendChild(description);

    // Technologies
    const bottom = document.createElement("div");

    bottom.className = "project-bottom";

    const tech = document.createElement("p");

    tech.className = "project-tech";

    tech.textContent = Array.isArray(project.technologies)
      ? project.technologies.join(", ")
      : "";

    bottom.appendChild(tech);

    // Project link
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

    projectList.appendChild(card);
  });
}

// ========================================
// LOGOUT
// ========================================

if (logoutButton) {
  logoutButton.addEventListener("click", async (event) => {
    event.preventDefault();

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      console.error(error);
      alert("Failed to log out.");
      return;
    }

    window.location.href = "login.html";
  });
}

// ========================================
// INITIALIZE
// ========================================

async function initializeMyProjects() {
  const loggedIn = await checkUser();

  if (loggedIn) {
    await loadMyProjects();
  }
}

initializeMyProjects();
