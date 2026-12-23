// ==========================================
// MANAGE PROJECTS
// ==========================================

let currentUser = null;
let isAdminVerified = false;
let currentRole = null;

let allAdminProjects = [];
let selectedProjectIds = new Set();

// ==========================================
// DOM ELEMENTS
// ==========================================

const adminProjectList = document.getElementById("adminProjectList");

const projectSearch = document.getElementById("projectSearch");
const categoryFilter = document.getElementById("categoryFilter");
const statusFilter = document.getElementById("statusFilter");

const selectAllCheckbox = document.getElementById("selectAllProjects");
const selectedCount = document.getElementById("selectedProjectCount");

const bulkArchiveButton = document.getElementById("bulkArchiveButton");
const bulkRestoreButton = document.getElementById("bulkRestoreButton");

// ==========================================
// CHECK ADMIN ACCESS
// ==========================================

async function checkManageProjectsAdmin() {
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    window.location.href = "login.html";
    return false;
  }

  currentUser = user;

  const { data: staff, error } = await supabaseClient
    .from("admin_users")
    .select("user_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Staff verification error:", error);
    adminProjectList.textContent = "Unable to verify staff access.";
    return false;
  }

  if (!staff || !["admin", "teacher"].includes(staff.role)) {
    adminProjectList.textContent = "Access denied. Staff only.";
    return false;
  }

  currentRole = staff.role;
  isAdminVerified = true;

  return true;
}

// ==========================================
// LOG ADMIN ACTIVITY
// ==========================================

async function logAdminActivity(action, details) {
  if (!currentUser || !isAdminVerified) return;

  const { error } = await supabaseClient.from("admin_activity_logs").insert({
    user_id: currentUser.id,
    action: action,
    details: details,
  });

  if (error) {
    console.error("Failed to save admin activity:", error);
  }
}

// ==========================================
// LOAD PROJECTS
// ==========================================

async function loadAdminProjects() {
  console.log("1. Loading admin projects started.");

  adminProjectList.textContent = "Loading projects...";

  console.log("2. Sending projects query to Supabase.");

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
      id,
      title,
      author_name,
      category,
      is_top,
      is_archived,
      created_at
    `,
    )
    .order("created_at", { ascending: false });

  console.log("3. Supabase query finished.");

  if (error) {
    console.error("Load admin projects error:", error);
    adminProjectList.textContent = "Failed to load projects: " + error.message;
    return;
  }

  console.log("4. Projects retrieved:", projects);

  allAdminProjects = projects || [];

  console.log("5. Displaying projects...");

  displayAdminProjects(allAdminProjects);

  console.log("6. Project display completed.");
}

// ==========================================
// DISPLAY PROJECTS
// ==========================================

function displayAdminProjects(projects) {
  adminProjectList.innerHTML = "";

  // Reset selection when the list is refreshed.
  selectedProjectIds.clear();

  if (selectAllCheckbox) {
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
  }

  const searchValue = projectSearch.value.toLowerCase().trim();
  const selectedCategory = categoryFilter.value;
  const selectedStatus = statusFilter.value;

  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      (project.title || "").toLowerCase().includes(searchValue) ||
      (project.author_name || "").toLowerCase().includes(searchValue) ||
      (project.category || "").toLowerCase().includes(searchValue);

    const matchesCategory =
      !selectedCategory || project.category === selectedCategory;

    const matchesStatus =
      !selectedStatus ||
      (selectedStatus === "active" && !project.is_archived) ||
      (selectedStatus === "archived" && project.is_archived) ||
      (selectedStatus === "top" &&
        project.is_top === true &&
        !project.is_archived) ||
      (selectedStatus === "regular" &&
        project.is_top !== true &&
        !project.is_archived);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  if (filteredProjects.length === 0) {
    adminProjectList.textContent =
      projects.length === 0
        ? "No projects found."
        : "No matching projects found.";

    updateSelectionUI([]);
    return;
  }

  // Select all currently filtered projects.
  if (selectAllCheckbox) {
    selectAllCheckbox.onchange = () => {
      if (selectAllCheckbox.checked) {
        filteredProjects.forEach((project) => {
          selectedProjectIds.add(project.id);
        });
      } else {
        filteredProjects.forEach((project) => {
          selectedProjectIds.delete(project.id);
        });
      }

      updateSelectionUI(filteredProjects);

      adminProjectList
        .querySelectorAll(".bulk-project-checkbox")
        .forEach((checkbox) => {
          checkbox.checked = selectedProjectIds.has(checkbox.dataset.projectId);
        });
    };
  }

  filteredProjects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "admin-project-card";

    // Selection checkbox
    const selectionCheckbox = document.createElement("input");
    selectionCheckbox.type = "checkbox";
    selectionCheckbox.className = "bulk-project-checkbox";
    selectionCheckbox.dataset.projectId = project.id;

    selectionCheckbox.checked = selectedProjectIds.has(project.id);

    selectionCheckbox.addEventListener("change", () => {
      if (selectionCheckbox.checked) {
        selectedProjectIds.add(project.id);
      } else {
        selectedProjectIds.delete(project.id);
      }

      updateSelectionUI(filteredProjects);
    });

    // Project title
    const title = document.createElement("h3");
    title.textContent = project.title;

    // Author
    const author = document.createElement("p");
    author.textContent = "Author: " + (project.author_name || "Unknown author");

    // Category
    const category = document.createElement("p");
    category.textContent = "Category: " + (project.category || "Uncategorized");

    // Status
    const status = document.createElement("p");

    if (project.is_archived) {
      status.textContent = "Status: Archived";
    } else {
      status.textContent = project.is_top
        ? "Status: Top Project"
        : "Status: Regular Project";
    }

    // Feature / Remove from Top Projects
    // Feature / Remove from Top Projects (Admin only)
    if (currentRole === "admin") {
      const featureButton = document.createElement("button");

      if (project.is_top) {
        featureButton.textContent = "Remove from Top Projects";
        featureButton.className = "unfeature-button";
      } else {
        featureButton.textContent = "Feature Project";
        featureButton.className = "feature-button";
      }

      featureButton.disabled = project.is_archived;

      featureButton.addEventListener("click", () => {
        updateTopProject(project, featureButton);
      });

      card.appendChild(featureButton);
    }

    // Archive / Restore
    const archiveButton = document.createElement("button");

    if (project.is_archived) {
      archiveButton.textContent = "Restore Project";
      archiveButton.className = "restore-button restore-project-btn";
    } else {
      archiveButton.textContent = "Archive Project";
      archiveButton.className = "archive-button archive-project-btn";
    }

    archiveButton.addEventListener("click", () => {
      toggleProjectArchive(project, archiveButton);
    });

    card.append(
      selectionCheckbox,
      title,
      author,
      category,
      status,
      archiveButton,
    );

    adminProjectList.appendChild(card);
  });

  updateSelectionUI(filteredProjects);
}

// ==========================================
// UPDATE SELECTION UI
// ==========================================

function updateSelectionUI(visibleProjects) {
  const count = selectedProjectIds.size;

  if (selectedCount) {
    selectedCount.textContent = `${count} projects selected`;
  }

  if (bulkArchiveButton) {
    bulkArchiveButton.disabled = count === 0;
  }

  if (bulkRestoreButton) {
    bulkRestoreButton.disabled = count === 0;
  }

  if (selectAllCheckbox) {
    const visibleSelected = visibleProjects.filter((project) =>
      selectedProjectIds.has(project.id),
    ).length;

    selectAllCheckbox.checked =
      visibleProjects.length > 0 && visibleSelected === visibleProjects.length;

    selectAllCheckbox.indeterminate =
      visibleSelected > 0 && visibleSelected < visibleProjects.length;
  }
}

// ==========================================
// FEATURE / REMOVE TOP PROJECT
// ==========================================

async function updateTopProject(project, button) {
  if (!isAdminVerified || currentRole !== "admin") {
    alert("Only Admins can manage Top Projects.");
    return;
  }

  const newStatus = !project.is_top;

  const action = newStatus ? "feature" : "remove from Top Projects";

  const confirmed = confirm(
    `Are you sure you want to ${action} "${project.title}"?`,
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Updating...";

  const { data, error } = await supabaseClient
    .from("projects")
    .update({ is_top: newStatus })
    .eq("id", project.id)
    .select("id");

  if (error) {
    console.error("Update Top Project error:", error);
    alert("Failed to update project: " + error.message);

    button.disabled = false;
    button.textContent = project.is_top
      ? "Remove from Top Projects"
      : "Feature Project";

    return;
  }

  if (!data || data.length === 0) {
    alert("Project status was not changed. Check your permissions.");
    button.disabled = false;
    return;
  }

  await logAdminActivity(
    newStatus ? "project_featured" : "project_unfeatured",
    `${newStatus ? "Featured" : "Removed from Top Projects"}: ${project.title}`,
  );

  alert(
    newStatus
      ? "Project successfully added to Top Projects!"
      : "Project removed from Top Projects!",
  );

  await loadAdminProjects();
}

// ==========================================
// ARCHIVE / RESTORE INDIVIDUAL PROJECT
// ==========================================

async function toggleProjectArchive(project, button) {
  const newArchiveStatus = !project.is_archived;

  const action = newArchiveStatus ? "archive" : "restore";

  const confirmed = confirm(
    `Are you sure you want to ${action} "${project.title}"?`,
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Processing...";

  const { error } = await supabaseClient
    .from("projects")
    .update({
      is_archived: newArchiveStatus,
    })
    .eq("id", project.id);

  if (error) {
    console.error("Project archive error:", error);
    alert("Failed to update project: " + error.message);

    button.disabled = false;
    button.textContent = newArchiveStatus
      ? "Archive Project"
      : "Restore Project";

    return;
  }

  await logAdminActivity(
    newArchiveStatus ? "project_archived" : "project_restored",
    `${newArchiveStatus ? "Archived" : "Restored"} project: ${project.title}`,
  );

  alert(
    newArchiveStatus
      ? "Project archived successfully!"
      : "Project restored successfully!",
  );

  await loadAdminProjects();
}

// ==========================================
// BULK ARCHIVE / RESTORE
// ==========================================

async function bulkUpdateProjectArchive(archiveStatus) {
  const selectedProjects = allAdminProjects.filter(
    (project) =>
      selectedProjectIds.has(project.id) &&
      project.is_archived !== archiveStatus,
  );

  if (selectedProjects.length === 0) {
    alert(
      archiveStatus
        ? "No active projects selected to archive."
        : "No archived projects selected to restore.",
    );
    return;
  }

  const action = archiveStatus ? "archive" : "restore";

  const confirmed = confirm(
    `Are you sure you want to ${action} ${selectedProjects.length} selected project(s)?`,
  );

  if (!confirmed) return;

  const projectIds = selectedProjects.map((project) => project.id);

  const { error } = await supabaseClient
    .from("projects")
    .update({ is_archived: archiveStatus })
    .in("id", projectIds);

  if (error) {
    console.error("Bulk project update error:", error);
    alert(`Failed to ${action} selected projects: ${error.message}`);
    return;
  }

  selectedProjects.forEach((project) => {
    project.is_archived = archiveStatus;
  });

  const projectNames = selectedProjects
    .map((project) => project.title)
    .join(", ");

  await logAdminActivity(
    archiveStatus ? "projects_bulk_archived" : "projects_bulk_restored",
    `${selectedProjects.length} project(s) ${
      archiveStatus ? "archived" : "restored"
    }: ${projectNames}`,
  );

  selectedProjectIds.clear();

  alert(
    `${selectedProjects.length} project(s) ${
      archiveStatus ? "archived" : "restored"
    } successfully!`,
  );

  await loadAdminProjects();
}

// ==========================================
// FILTER EVENT LISTENERS
// ==========================================

projectSearch.addEventListener("input", () => {
  displayAdminProjects(allAdminProjects);
});

categoryFilter.addEventListener("change", () => {
  displayAdminProjects(allAdminProjects);
});

statusFilter.addEventListener("change", () => {
  displayAdminProjects(allAdminProjects);
});

// ==========================================
// BULK ACTION EVENT LISTENERS
// ==========================================

bulkArchiveButton.addEventListener("click", () => {
  bulkUpdateProjectArchive(true);
});

bulkRestoreButton.addEventListener("click", () => {
  bulkUpdateProjectArchive(false);
});

// ==========================================
// INITIALIZE PAGE
// ==========================================

async function initializeManageProjects() {
  const isAdmin = await checkManageProjectsAdmin();

  if (isAdmin) {
    await loadAdminProjects();
  } else {
    projectSearch.disabled = true;
    categoryFilter.disabled = true;
    statusFilter.disabled = true;
    selectAllCheckbox.disabled = true;
    bulkArchiveButton.disabled = true;
    bulkRestoreButton.disabled = true;
  }
}

initializeManageProjects();
