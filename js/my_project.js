const projectList = document.getElementById("myProjectList");
const projectStatus = document.getElementById("projectStatus");
const logoutButton = document.getElementById("logoutButton");

let currentUser = null;

// Check whether the user is logged in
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

// Load projects belonging to the current user
async function loadMyProjects() {
  projectStatus.textContent = "Loading your projects...";
  projectList.innerHTML = "";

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
    projectStatus.textContent = "Failed to load projects: " + error.message;
    return;
  }

  if (!projects || projects.length === 0) {
    projectStatus.textContent = "You haven't uploaded any projects yet.";
    return;
  }

  projectStatus.textContent = `You have ${projects.length} project(s).`;

  projects.forEach((project) => {
    displayProject(project);
  });
}

// Display one project card
function displayProject(project) {
  const card = document.createElement("div");
  card.className = "project-card";

  // Project image
  if (project.image_url) {
    const image = document.createElement("img");
    image.src = project.image_url;
    image.alt = project.title;
    card.appendChild(image);
  }

  const info = document.createElement("div");
  info.className = "project-info";

  // Project title
  const title = document.createElement("h3");
  title.textContent = project.title;

  // Author
  const author = document.createElement("p");
  author.className = "project-author";
  author.textContent = "By " + (project.author_name || "Unknown author");

  // Category
  const category = document.createElement("p");
  category.textContent = "Category: " + (project.category || "Uncategorized");

  // Description
  const description = document.createElement("p");
  description.textContent = project.description || "";

  info.append(title, author, category, description);

  // Technologies and project link
  const bottom = document.createElement("div");
  bottom.className = "project-bottom";

  const technologies = document.createElement("p");
  technologies.className = "project-tech";
  technologies.textContent = Array.isArray(project.technologies)
    ? project.technologies.join(", ")
    : "";

  bottom.appendChild(technologies);

  if (project.project_url) {
    const visitLink = document.createElement("a");
    visitLink.className = "link-button";
    visitLink.href = project.project_url;
    visitLink.target = "_blank";
    visitLink.rel = "noopener noreferrer";
    visitLink.textContent = "Visit Project";

    bottom.appendChild(visitLink);
  }

  info.appendChild(bottom);

  // Delete button

  // Project action buttons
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
  info.appendChild(actionButtons);

  card.appendChild(info);
  projectList.appendChild(card);
}

// Currently selected project
let selectedProject = null;

// Get modal elements
const editModal = document.getElementById("editProjectModal");
const editForm = document.getElementById("editProjectForm");
const editMessage = document.getElementById("editProjectMessage");
const saveEditButton = document.getElementById("saveEditButton");

// Open the edit form and fill in existing project data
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

// Close the edit form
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

// Close when clicking outside the form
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

  saveEditButton.disabled = true;
  saveEditButton.textContent = "Saving...";
  editMessage.textContent = "Updating project...";

  let newImagePath = null;
  let newImageUrl = selectedProject.image_url;

  // Upload a replacement image if selected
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

      saveEditButton.disabled = false;
      saveEditButton.textContent = "Save Changes";
      return;
    }

    const { data: publicUrlData } = supabaseClient.storage
      .from("project-images")
      .getPublicUrl(newImagePath);

    newImageUrl = publicUrlData.publicUrl;
  }

  // Update project record in Supabase
  const { data, error } = await supabaseClient
    .from("projects")
    .update({
      title: title,
      author_name: authorName,
      category: category,
      description: description,
      technologies: technologies,
      project_url: projectUrl || null,
      image_url: newImageUrl,
    })
    .eq("id", selectedProject.id)
    .eq("user_id", currentUser.id)
    .select("id");

  if (error || !data || data.length === 0) {
    console.error("Project update error:", error);

    // Remove the newly uploaded image if the database update failed
    if (newImagePath) {
      await supabaseClient.storage
        .from("project-images")
        .remove([newImagePath]);
    }

    editMessage.textContent = error
      ? "Failed to update project: " + error.message
      : "Project was not updated. Check your permissions.";

    saveEditButton.disabled = false;
    saveEditButton.textContent = "Save Changes";
    return;
  }

  // Remove the previous image after successful database update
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

  saveEditButton.disabled = false;
  saveEditButton.textContent = "Save Changes";

  await loadMyProjects();
});

// Extract the image path from its Supabase public URL
function getImageStoragePath(imageUrl) {
  if (!imageUrl) return null;

  const marker = "/storage/v1/object/public/project-images/";
  const imageIndex = imageUrl.indexOf(marker);

  if (imageIndex === -1) return null;

  const path = imageUrl.substring(imageIndex + marker.length);

  return decodeURIComponent(path.split("?")[0]);
}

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

// Delete a project
async function deleteProject(project, button) {
  const confirmed = confirm(
    `Are you sure you want to delete "${project.title}"?\n\nThis action cannot be undone.`,
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Deleting...";

  // Delete the project record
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

  // Delete the uploaded image from Supabase Storage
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

  // Refresh the project list
  await loadMyProjects();
}

// Initialize the page
async function initializeMyProjects() {
  if (!projectList || !projectStatus) {
    console.error("My Projects HTML elements were not found.");
    return;
  }

  const loggedIn = await checkUser();

  if (loggedIn) {
    await loadMyProjects();
  }
}

initializeMyProjects();
