let currentUser = null;

async function loadStudentProjects() {
  const studentProfile = document.getElementById("studentProfile");
  const studentStatus = document.getElementById("studentStatus");
  const projectStatus = document.getElementById("projectStatus");
  const projectList = document.getElementById("studentProjectList");

  // Get the currently logged-in user.
  const {
    data: { user },
  } = await supabaseClient.auth.getUser();

  currentUser = user;

  // Get student ID from URL, or use the logged-in user's ID.
  let studentId = new URLSearchParams(window.location.search).get("id");

  if (!studentId) {
    if (!currentUser) {
      studentStatus.textContent = "Please log in to view your projects.";
      projectStatus.textContent = "";
      return;
    }

    studentId = currentUser.id;
  }

  // Check whether this is the logged-in user's own profile.
  const isOwnProfile = currentUser && currentUser.id === studentId;
  const projectsHeading = document.getElementById("projectsHeading");
  const addProjectButton = document.getElementById("addProjectButton");

  if (isOwnProfile) {
    projectsHeading.textContent = "My Projects";
    addProjectButton.style.display = "inline-block";
  } else {
    projectsHeading.textContent = "Student Projects";
    addProjectButton.style.display = "none";
  }

  // Get student profile
  const { data: student, error: studentError } = await supabaseClient
    .from("profiles")
    .select("user_id, username, full_name, level, avatar_url")
    .eq("user_id", studentId)
    .single();

  if (studentError || !student) {
    console.error("Student profile error:", studentError);
    studentStatus.textContent = "Unable to load student profile.";
    projectStatus.textContent = "";
    return;
  }

  // Display student profile
  const displayName = student.full_name || student.username;

  // Get this student's approved projects
  let projectsQuery = supabaseClient
    .from("projects")
    .select(
      `
    id,
    user_id,
    title,
    author_name,
    category,
    description,
    technologies,
    image_url,
    project_url,
    competition_month_id,
    is_archived,
    competition_months:competition_months!projects_competition_month_id_fkey (
      status
    )
    `,
    )
    .eq("user_id", studentId)
    .order("created_at", { ascending: false });

  // Public visitors only see non-archived projects.
  if (!isOwnProfile) {
    projectsQuery = projectsQuery.eq("is_archived", false);
  }

  const { data: projects, error: projectsError } = await projectsQuery;

  if (projectsError) {
    console.error("Student projects error:", projectsError);
    projectStatus.textContent = "Unable to load projects.";
    return;
  }

  if (!projects || projects.length === 0) {
    projectStatus.textContent = "";

    projectList.innerHTML = `
    <div class="student-empty-state">
      <div class="student-empty-icon">🚀</div>
      <h3>No projects published yet</h3>
      <p>
        This student hasn't shared any projects yet.
        Check back later to see what they create!
      </p>
    </div>
  `;
  }

  // Get likes and current user's information
  const projectIds = projects ? projects.map((project) => project.id) : [];

  let loggedInUser = null;
  let counts = {};
  let likedProjects = {};

  if (projectIds.length > 0) {
    const likeData = await getProjectLikeData(projectIds);

    loggedInUser = likeData.user;
    counts = likeData.counts;
    likedProjects = likeData.likedProjects;
  }

  // Calculate total likes received by this student
  const totalLikes = projectIds.reduce((total, projectId) => {
    return total + (counts[projectId] || 0);
  }, 0);

  // Build student profile
  studentProfile.innerHTML = "";

  const avatar = document.createElement("div");
  avatar.className = "student-showcase-avatar";

  if (student.avatar_url) {
    const avatarImage = document.createElement("img");

    avatarImage.src = student.avatar_url;
    avatarImage.alt = `${displayName}'s profile picture`;

    avatarImage.onerror = () => {
      avatar.textContent = displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");
    };

    avatar.appendChild(avatarImage);
  } else {
    avatar.textContent = displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("");
  }

  const name = document.createElement("h1");
  name.textContent = displayName;

  const username = document.createElement("p");
  username.textContent = `@${student.username}`;

  const level = document.createElement("span");
  level.textContent = student.level || "Student";

  const stats = document.createElement("div");
  stats.className = "student-showcase-stats";

  const projectStat = document.createElement("div");
  projectStat.className = "student-stat";
  projectStat.innerHTML = `
  <strong>${projects.length}</strong>
  <span>Projects</span>
`;

  const likesStat = document.createElement("div");
  likesStat.className = "student-stat";
  likesStat.innerHTML = `
  <strong>${totalLikes}</strong>
  <span>Total Likes</span>
`;

  stats.appendChild(projectStat);
  stats.appendChild(likesStat);

  studentProfile.appendChild(avatar);
  studentProfile.appendChild(name);
  studentProfile.appendChild(username);
  studentProfile.appendChild(level);
  studentProfile.appendChild(stats);

  projectStatus.textContent = isOwnProfile
    ? `${projects.length} ${projects.length === 1 ? "project" : "projects"}`
    : `${projects.length} approved ${
        projects.length === 1 ? "project" : "projects"
      }`;

  // Display projects using existing project cards
  // Display projects using existing project cards
  projectList.innerHTML = "";

  projects.forEach((project) => {
    const card = createProjectCard(
      project,
      counts,
      loggedInUser,
      likedProjects,
    );

    // Add management buttons only on the owner's profile.
    if (isOwnProfile) {
      const actionButtons = document.createElement("div");
      actionButtons.className = "project-actions";

      // Edit button
      const editButton = document.createElement("button");
      editButton.className = "edit-project-button";
      editButton.textContent = "Edit Project";

      editButton.addEventListener("click", () => {
        openEditModal(project);
      });

      // Delete button
      const deleteButton = document.createElement("button");
      deleteButton.className = "delete-project-button";
      deleteButton.textContent = "Delete Project";

      deleteButton.addEventListener("click", () => {
        deleteProject(project, deleteButton);
      });

      actionButtons.append(editButton, deleteButton);

      card.querySelector(".project-info").appendChild(actionButtons);
    }

    projectList.appendChild(card);
  });
}

// Currently selected project
let selectedProject = null;

// Get modal elements
const editModal = document.getElementById("editProjectModal");
const editForm = document.getElementById("editProjectForm");
const editMessage = document.getElementById("editProjectMessage");

// Open Edit Project modal
function openEditModal(project) {
  selectedProject = project;

  document.getElementById("editTitle").value = project.title || "";
  document.getElementById("editAuthor").value = project.author_name || "";
  document.getElementById("editCategory").value = project.category || "";
  document.getElementById("editDescription").value = project.description || "";

  document.getElementById("editTechnologies").value = Array.isArray(
    project.technologies,
  )
    ? project.technologies.join(", ")
    : "";

  document.getElementById("editProjectUrl").value = project.project_url || "";
  document.getElementById("editImage").value = "";

  editMessage.textContent = "";
  editModal.classList.add("show");
}

// Close Edit Project modal
function closeEditModal() {
  editModal.classList.remove("show");
  selectedProject = null;
  editForm.reset();
  editMessage.textContent = "";
}

// Close button
document
  .getElementById("closeEditModal")
  .addEventListener("click", closeEditModal);

// Cancel button
document.getElementById("cancelEdit").addEventListener("click", closeEditModal);

// Close modal when clicking outside
editModal.addEventListener("click", (event) => {
  if (event.target === editModal) {
    closeEditModal();
  }
});

// Save updated project information
editForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!selectedProject || !currentUser) return;

  const title = document.getElementById("editTitle").value.trim();
  const authorName = document.getElementById("editAuthor").value.trim();
  const category = document.getElementById("editCategory").value.trim();
  const description = document.getElementById("editDescription").value.trim();

  const technologies = document
    .getElementById("editTechnologies")
    .value.split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");

  const projectUrl = document.getElementById("editProjectUrl").value.trim();
  const imageFile = document.getElementById("editImage").files[0];

  if (!title || !authorName || !category || !description) {
    editMessage.textContent = "Please fill in all required fields.";
    return;
  }

  // Validate replacement image
  if (imageFile) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(imageFile.type)) {
      editMessage.textContent = "Please use JPG, PNG, or WebP images.";
      return;
    }

    if (imageFile.size > 5 * 1024 * 1024) {
      editMessage.textContent = "Image size must be below 5 MB.";
      return;
    }
  }

  const saveButton = document.getElementById("saveEditButton");
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  editMessage.textContent = "Updating project...";

  let newImagePath = null;
  let newImageUrl = selectedProject.image_url;

  // Upload replacement image if selected
  if (imageFile) {
    const safeFileName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    newImagePath = `${currentUser.id}/${Date.now()}-${safeFileName}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("project-images")
      .upload(newImagePath, imageFile, {
        contentType: imageFile.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Image upload error:", uploadError);
      editMessage.textContent = "Image upload failed: " + uploadError.message;
      saveButton.disabled = false;
      saveButton.textContent = "Save Changes";
      return;
    }

    const { data: publicUrlData } = supabaseClient.storage
      .from("project-images")
      .getPublicUrl(newImagePath);

    newImageUrl = publicUrlData.publicUrl;
  }

  // Update project in Supabase
  const { data, error } = await supabaseClient
    .from("projects")
    .update({
      title,
      author_name: authorName,
      category,
      description,
      technologies,
      project_url: projectUrl || null,
      image_url: newImageUrl,
    })
    .eq("id", selectedProject.id)
    .eq("user_id", currentUser.id)
    .select("id");

  if (error || !data || data.length === 0) {
    console.error("Project update error:", error);

    if (newImagePath) {
      await supabaseClient.storage
        .from("project-images")
        .remove([newImagePath]);
    }

    editMessage.textContent = error
      ? "Failed to update project: " + error.message
      : "Project was not updated. Check your permissions.";

    saveButton.disabled = false;
    saveButton.textContent = "Save Changes";
    return;
  }

  // Remove previous image after successful update
  let imageWarning = "";

  if (imageFile && selectedProject.image_url) {
    const oldImagePath = getImageStoragePath(selectedProject.image_url);

    if (oldImagePath) {
      const { error: removeError } = await supabaseClient.storage
        .from("project-images")
        .remove([oldImagePath]);

      if (removeError) {
        console.error("Old image removal error:", removeError);
        imageWarning =
          " Project updated, but the old image could not be removed.";
      }
    }
  }

  alert("Project successfully updated!" + imageWarning);

  closeEditModal();
  saveButton.disabled = false;
  saveButton.textContent = "Save Changes";

  await loadStudentProjects();
});

// Extract image path from Supabase public URL
function getImageStoragePath(imageUrl) {
  if (!imageUrl) return null;

  const marker = "/storage/v1/object/public/project-images/";
  const imageIndex = imageUrl.indexOf(marker);

  if (imageIndex === -1) return null;

  const path = imageUrl.substring(imageIndex + marker.length);

  return decodeURIComponent(path.split("?")[0]);
}

// Delete a project
async function deleteProject(project, button) {
  const confirmed = confirm(
    `Are you sure you want to delete "${project.title}"?\n\nThis action cannot be undone.`,
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Deleting...";

  const { data, error } = await supabaseClient
    .from("projects")
    .delete()
    .eq("id", project.id)
    .eq("user_id", currentUser.id)
    .select("id");

  if (error) {
    console.error("Delete project error:", error);
    alert("Failed to delete project: " + error.message);

    button.disabled = false;
    button.textContent = "Delete Project";
    return;
  }

  if (!data || data.length === 0) {
    alert("Project was not deleted. Please check your permissions.");

    button.disabled = false;
    button.textContent = "Delete Project";
    return;
  }

  // Remove the project's image from Storage
  const imagePath = getImageStoragePath(project.image_url);
  let imageWarning = "";

  if (imagePath) {
    const { error: imageError } = await supabaseClient.storage
      .from("project-images")
      .remove([imagePath]);

    if (imageError) {
      console.error("Image deletion error:", imageError);
      imageWarning = "\nHowever, the uploaded image could not be deleted.";
    }
  }

  alert("Project successfully deleted!" + imageWarning);

  await loadStudentProjects();
}

loadStudentProjects();
