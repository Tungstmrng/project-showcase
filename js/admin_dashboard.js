const requestList = document.getElementById("requestList");
const message = document.getElementById("message");
const refreshButton = document.getElementById("refreshButton");

const competitionForm = document.getElementById("competitionForm");
const competitionName = document.getElementById("competitionName");
const competitionMessage = document.getElementById("competitionMessage");
const competitionList = document.getElementById("competitionList");
const createCompetitionButton = document.getElementById(
  "createCompetitionButton",
);
const competitionDuration = document.getElementById("competitionDuration");

const bulkArchiveButton = document.getElementById("bulkArchiveButton");
const bulkRestoreButton = document.getElementById("bulkRestoreButton");

bulkArchiveButton.addEventListener("click", () => {
  bulkUpdateProjectArchive(true);
});

bulkRestoreButton.addEventListener("click", () => {
  bulkUpdateProjectArchive(false);
});

let currentUser = null;
let isAdminVerified = false;

const studentSearch = document.getElementById("studentSearch");
const studentLevelFilter = document.getElementById("studentLevelFilter");
const studentTableBody = document.getElementById("studentTableBody");
const studentManagementMessage = document.getElementById(
  "studentManagementMessage",
);
const refreshStudentsButton = document.getElementById("refreshStudentsButton");

let allStudentAccounts = [];

// Check whether the current user is an administrator
async function checkAdmin() {
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    window.location.href = "login.html";
    return false;
  }

  currentUser = user;

  const { data: admin, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error(error);
    message.textContent = "Unable to verify administrator access.";
    return false;
  }

  if (!admin) {
    message.textContent = "Access denied. Admins only.";
    requestList.innerHTML = "";
    return false;
  }

  isAdminVerified = true;
  return true;
}

// Retrieve access requests
async function loadRequests() {
  requestList.textContent = "Loading requests...";
  message.textContent = "";

  const { data, error } = await supabaseClient.rpc(
    "get_project_access_requests",
  );

  if (error) {
    console.error(error);
    requestList.textContent = "Failed to load requests.";
    return;
  }

  displayRequests(data);
}

function displayRequests(requests) {
  requestList.innerHTML = "";

  if (!requests || requests.length === 0) {
    requestList.textContent = "No access requests found.";
    requestList.className = "request-list empty";
    return;
  }

  requestList.className = "request-list";

  requests.forEach((request) => {
    const card = document.createElement("div");
    card.className = "request-card";

    const email = document.createElement("h3");
    email.textContent = request.user_email || "Unknown user";

    const reason = document.createElement("p");
    reason.className = "request-reason";
    reason.textContent = request.reason || "No reason provided.";

    const status = document.createElement("p");
    status.className = "request-status";
    status.dataset.status = request.status || "unknown";
    status.textContent = `Status: ${request.status || "Unknown"}`;

    const date = document.createElement("p");
    date.className = "request-date";
    date.textContent =
      "Submitted: " + new Date(request.created_at).toLocaleString();

    card.append(email, reason, status, date);

    if (request.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "request-actions";

      const approveButton = document.createElement("button");
      approveButton.type = "button";
      approveButton.className = "approve-button";
      approveButton.textContent = "Approve";

      const rejectButton = document.createElement("button");
      rejectButton.type = "button";
      rejectButton.className = "reject-button";
      rejectButton.textContent = "Reject";

      approveButton.addEventListener("click", () => {
        reviewRequest(request.id, "approved");
      });

      rejectButton.addEventListener("click", () => {
        reviewRequest(request.id, "rejected");
      });

      actions.append(approveButton, rejectButton);
      card.appendChild(actions);
    }

    requestList.appendChild(card);
  });
}

// Load student submissions
async function loadStudentSubmissions() {
  if (!studentSubmissionList) return;

  studentSubmissionList.textContent = "Loading student submissions...";
  submissionReviewMessage.textContent = "";

  const { data: submissions, error } = await supabaseClient
    .from("project_submissions")
    .select(
      `
      id,
      user_id,
      title,
      description,
      category,
      technologies,
      image_url,
      project_url,
      status,
      review_note,
      created_at
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load student submissions error:", error);
    studentSubmissionList.textContent =
      "Failed to load student submissions: " + error.message;
    return;
  }

  if (!submissions || submissions.length === 0) {
    studentSubmissionList.innerHTML = "";
    studentSubmissionList.className = "student-submission-list";
    studentSubmissionList.textContent = "No student submissions found.";
    return;
  }

  // Retrieve student profiles
  const userIds = [...new Set(submissions.map((item) => item.user_id))];

  const { data: profiles, error: profileError } = await supabaseClient
    .from("profiles")
    .select("user_id, full_name, level")
    .in("user_id", userIds);

  if (profileError) {
    console.error("Load student profiles error:", profileError);
  }

  const profileMap = new Map(
    (profiles || []).map((profile) => [profile.user_id, profile]),
  );

  displayStudentSubmissions(submissions, profileMap);
}

async function loadProjectsByCategoryChart() {
  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select("category")
    .eq("is_archived", false);

  if (error) {
    console.error("Category chart error:", error);
    return;
  }

  const categoryCounts = {};

  projects.forEach((project) => {
    const category = project.category || "Uncategorized";

    categoryCounts[category] = (categoryCounts[category] || 0) + 1;
  });

  const labels = Object.keys(categoryCounts);
  const values = Object.values(categoryCounts);

  const ctx = document
    .getElementById("projectsByCategoryChart")
    .getContext("2d");

  if (window.categoryChartInstance instanceof Chart) {
    window.projectsByCategoryChart.destroy();
  }

  window.projectsByCategoryChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Total Projects",
          data: values,
          backgroundColor: [
            "#7045a5",
            "#9670c4",
            "#b99cdb",
            "#d9c8ed",
            "#e9dff4",
          ],
          borderWidth: 2,
          borderColor: "#ffffff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
        },
      },
    },
  });
}

// Display student submissions

function displayStudentSubmissions(submissions, profileMap) {
  studentSubmissionList.innerHTML = "";
  studentSubmissionList.className = "student-submission-list";

  if (!submissions || submissions.length === 0) {
    studentSubmissionList.textContent = "No student submissions found.";
    return;
  }

  submissions.forEach((submission) => {
    const profile = profileMap.get(submission.user_id);

    // Main card
    const card = document.createElement("div");
    card.className = "student-submission-card";

    // Card header
    const header = document.createElement("div");
    header.className = "submission-card-header";

    const title = document.createElement("h3");
    title.textContent = submission.title;

    const status = document.createElement("span");
    status.className = "submission-status";
    status.dataset.status = submission.status;
    status.textContent = submission.status.toUpperCase();

    header.append(title, status);

    // Main content
    const content = document.createElement("div");
    content.className = "submission-card-content";

    // Project image
    if (submission.image_url) {
      const imageWrapper = document.createElement("div");
      imageWrapper.className = "submission-image-wrapper";

      const image = document.createElement("img");
      image.src = submission.image_url;
      image.alt = submission.title;
      image.loading = "lazy";

      imageWrapper.appendChild(image);
      content.appendChild(imageWrapper);
    }

    // Project information
    const details = document.createElement("div");
    details.className = "submission-details";

    const student = document.createElement("p");
    student.innerHTML = "<strong>Student:</strong> ";
    student.append(
      document.createTextNode(profile?.full_name || "Unknown student"),
    );

    const level = document.createElement("p");
    level.innerHTML = "<strong>Level:</strong> ";
    level.append(document.createTextNode(profile?.level || "Unknown level"));

    const category = document.createElement("p");
    category.innerHTML = "<strong>Category:</strong> ";
    category.append(document.createTextNode(submission.category));

    const description = document.createElement("p");
    description.className = "submission-description";
    description.textContent = submission.description;

    const technologies = document.createElement("p");
    technologies.innerHTML = "<strong>Technologies:</strong> ";
    technologies.append(
      document.createTextNode(
        (submission.technologies || []).join(", ") || "Not specified",
      ),
    );

    const date = document.createElement("p");
    date.className = "submission-date";
    date.textContent =
      "Submitted: " + new Date(submission.created_at).toLocaleString();

    details.append(student, level, category, description, technologies, date);

    content.appendChild(details);

    // Project link
    if (submission.project_url) {
      const projectLink = document.createElement("a");
      projectLink.href = submission.project_url;
      projectLink.textContent = "View Project";
      projectLink.target = "_blank";
      projectLink.rel = "noopener noreferrer";
      projectLink.className = "submission-project-link";

      details.appendChild(projectLink);
    }

    // Admin review feedback
    if (submission.review_note) {
      const reviewSection = document.createElement("div");
      reviewSection.className = "submission-review-note";

      const reviewTitle = document.createElement("strong");
      reviewTitle.textContent = "Admin Review";

      const reviewText = document.createElement("p");
      reviewText.textContent = submission.review_note;

      reviewSection.append(reviewTitle, reviewText);
      card.appendChild(header);
      card.appendChild(content);
      card.appendChild(reviewSection);
    } else {
      card.append(header, content);
    }

    // Review buttons for pending submissions
    if (submission.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "submission-actions";

      const approveButton = document.createElement("button");
      approveButton.type = "button";
      approveButton.className = "approve-button";
      approveButton.textContent = "Approve";

      const rejectButton = document.createElement("button");
      rejectButton.type = "button";
      rejectButton.className = "reject-button";
      rejectButton.textContent = "Reject";

      approveButton.addEventListener("click", () => {
        reviewStudentSubmission(submission.id, "approved");
      });

      rejectButton.addEventListener("click", () => {
        reviewStudentSubmission(submission.id, "rejected");
      });

      actions.append(approveButton, rejectButton);
      card.appendChild(actions);
    }

    studentSubmissionList.appendChild(card);
  });
}

// Approve or reject a student submission
async function reviewStudentSubmission(submissionId, decision) {
  if (!currentUser || !isAdminVerified) {
    submissionReviewMessage.textContent = "Admin access has not been verified.";
    return;
  }

  const reviewNote = prompt("Enter a review note (optional):");

  // Cancel means the administrator does not want to continue
  if (reviewNote === null) return;

  const confirmed = confirm(
    `Are you sure you want to ${decision} this submission?`,
  );

  if (!confirmed) return;

  submissionReviewMessage.textContent = "Processing submission review...";

  const { data, error } = await supabaseClient.rpc(
    "review_project_submission",
    {
      p_submission_id: submissionId,
      p_decision: decision,
      p_review_note: reviewNote.trim() || null,
    },
  );

  if (error) {
    console.error("Review submission error:", error);
    submissionReviewMessage.textContent =
      "Failed to review submission: " + error.message;
    return;
  }

  if (!data || !data.success) {
    submissionReviewMessage.textContent =
      "The submission could not be reviewed.";
    return;
  }

  submissionReviewMessage.textContent = `Submission successfully ${decision}!`;

  await logAdminActivity(
    `submission_${decision}`,
    `Student submission ${decision}. Submission ID: ${submissionId}`,
  );

  await loadStudentSubmissions();
  await loadDashboardStats();
  await loadRecentProjects();
  await loadAdminProjects();
  await loadActivityLogs();
}

// Approve or reject a request
async function reviewRequest(requestId, newStatus) {
  const confirmed = confirm(
    `Are you sure you want to ${newStatus} this request?`,
  );

  if (!confirmed) return;

  message.textContent = "Updating request...";

  const { data, error } = await supabaseClient
    .from("project_access_requests")
    .update({
      status: newStatus,
      reviewed_at: new Date().toISOString(),
      reviewed_by: currentUser.id,
    })
    .eq("id", requestId)
    .eq("status", "pending")
    .select();

  if (error) {
    console.error(error);
    message.textContent = "Failed to update request.";
    return;
  }

  if (!data || data.length === 0) {
    message.textContent =
      "Request was not updated. It may have already been reviewed.";
    return;
  }

  message.textContent = `Request successfully ${newStatus}!`;

  await logAdminActivity(
    `request_${newStatus}`,
    `Admin ${newStatus} an access request. Request ID: ${requestId}`,
  );

  await loadRequests();
  await loadDashboardStats();
  await loadActivityLogs();
}

// Refresh button
refreshButton.addEventListener("click", loadRequests);

// Initialize dashboard
async function initializeDashboard() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    await loadDashboardStats();
    await loadRequests();
    await loadAdminProjects();
    await loadRecentProjects();
    await loadActivityLogs();
    await loadCompetitions();
    await loadProjectsByCategoryChart();
    await loadStudentAccounts();
  }
}

initializeDashboard();

const adminProjectForm = document.getElementById("adminProjectForm");
const adminUploadMessage = document.getElementById("adminUploadMessage");
const adminSubmitButton = document.getElementById("adminSubmitButton");

if (adminProjectForm) {
  adminProjectForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Make sure administrator verification has completed
    if (!currentUser || !isAdminVerified) {
      adminUploadMessage.textContent = "Admin access has not been verified.";
      return;
    }

    const title = document.getElementById("adminTitle").value.trim();
    const authorName = document.getElementById("adminAuthor").value.trim();
    const description = document
      .getElementById("adminDescription")
      .value.trim();
    const category = document.getElementById("adminCategory").value;
    const level = document.getElementById("adminLevel").value;
    const technologiesInput =
      document.getElementById("adminTechnologies").value;
    const image = document.getElementById("adminImage").files[0];
    const projectUrl = document.getElementById("adminProjectUrl").value.trim();

    // Basic validation
    if (
      !title ||
      !authorName ||
      !description ||
      !category ||
      !level ||
      !technologiesInput ||
      !image
    ) {
      adminUploadMessage.textContent = "Please complete all required fields.";
      return;
    }

    // Validate image type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(image.type)) {
      adminUploadMessage.textContent =
        "Only JPG, PNG, and WebP images are allowed.";
      return;
    }

    // Maximum image size: 5 MB
    if (image.size > 5 * 1024 * 1024) {
      adminUploadMessage.textContent = "Image size must not exceed 5 MB.";
      return;
    }

    // Validate project URL if provided
    if (projectUrl) {
      try {
        const parsedUrl = new URL(projectUrl);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error("Invalid protocol");
        }
      } catch {
        adminUploadMessage.textContent =
          "Please enter a valid HTTP or HTTPS project URL.";
        return;
      }
    }

    const technologies = technologiesInput
      .split(",")
      .map((tech) => tech.trim())
      .filter((tech) => tech !== "");

    adminSubmitButton.disabled = true;
    adminSubmitButton.textContent = "Uploading...";
    adminUploadMessage.textContent = "Uploading project image...";

    let uploadedFilePath = null;

    try {
      // Create a safe image filename
      const safeFileName = image.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      // Store image inside the administrator's own folder
      const filePath = `${currentUser.id}/${Date.now()}-${safeFileName}`;

      // Upload image to Supabase Storage
      const { error: uploadError } = await supabaseClient.storage
        .from("project-images")
        .upload(filePath, image, {
          cacheControl: "3600",
          upsert: false,
          contentType: image.type,
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedFilePath = filePath;

      // Get public image URL
      const { data: publicUrlData } = supabaseClient.storage
        .from("project-images")
        .getPublicUrl(filePath);

      const imageUrl = publicUrlData.publicUrl;

      // Insert project into database
      const { error: insertError } = await supabaseClient
        .from("projects")
        .insert({
          user_id: currentUser.id,
          title: title,
          author_name: authorName,
          description: description,
          category: category,
          level: level,
          technologies: technologies,
          image_url: imageUrl,
          project_url: projectUrl || null,
          is_top: false,
        });

      if (insertError) {
        throw insertError;
      }

      adminUploadMessage.textContent = "Project successfully uploaded!";

      await logAdminActivity(
        "project_uploaded",
        `Uploaded project: ${title} by ${authorName}`,
      );

      adminProjectForm.reset();

      await loadDashboardStats();
      await loadRecentProjects();
      await loadAdminProjects();
      await loadActivityLogs();
    } catch (error) {
      console.error("Admin project upload error:", error);

      // Remove uploaded image if database insertion failed
      if (uploadedFilePath) {
        const { error: cleanupError } = await supabaseClient.storage
          .from("project-images")
          .remove([uploadedFilePath]);

        if (cleanupError) {
          console.error("Image cleanup error:", cleanupError);
        }
      }

      adminUploadMessage.textContent =
        error.message || "Failed to upload project.";
    } finally {
      adminSubmitButton.disabled = false;
      adminSubmitButton.textContent = "Upload Project";
    }
  });
}

const adminProjectList = document.getElementById("adminProjectList");
const topProjectList = document.getElementById("topProjectList");

let allAdminProjects = [];
const selectedProjectIds = new Set();

const projectSearch = document.getElementById("projectSearch");
const categoryFilter = document.getElementById("categoryFilter");
const statusFilter = document.getElementById("statusFilter");

// Load all projects from Supabase

async function loadDashboardStats() {
  // Total active projects
  const { count: projectCount, error: projectError } = await supabaseClient
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("is_archived", false);

  // Total active top projects
  const { count: topProjectCount, error: topProjectError } =
    await supabaseClient
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("is_top", true)
      .eq("is_archived", false);

  // Pending access requests
  const { count: pendingCount, error: pendingError } = await supabaseClient
    .from("project_access_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  // Approved users
  const { data: approvedRows, error: approvedError } = await supabaseClient
    .from("project_access_requests")
    .select("user_id")
    .eq("status", "approved");

  // Total students
  const { count: studentCount, error: studentError } = await supabaseClient
    .from("profiles")
    .select("user_id", { count: "exact", head: true });

  // Archived projects
  const { count: archivedCount, error: archivedError } = await supabaseClient
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("is_archived", true);

  // Display statistics
  document.getElementById("totalProjects").textContent = projectError
    ? "Error"
    : (projectCount ?? 0);

  document.getElementById("totalTopProjects").textContent = topProjectError
    ? "Error"
    : (topProjectCount ?? 0);

  document.getElementById("pendingRequests").textContent = pendingError
    ? "Error"
    : (pendingCount ?? 0);

  if (approvedError) {
    document.getElementById("approvedUsers").textContent = "Error";
    console.error("Approved users error:", approvedError);
  } else {
    const uniqueUserIds = [
      ...new Set((approvedRows || []).map((request) => request.user_id)),
    ];

    let approvedContributorCount = 0;

    if (uniqueUserIds.length > 0) {
      const { data: contributorProfiles, error: profileError } =
        await supabaseClient
          .from("profiles")
          .select("user_id")
          .in("user_id", uniqueUserIds)
          .not("level", "is", null);

      if (profileError) {
        console.error("Contributor profile error:", profileError);
        document.getElementById("approvedUsers").textContent = "Error";
      } else {
        approvedContributorCount = contributorProfiles.length;
        document.getElementById("approvedUsers").textContent =
          approvedContributorCount;
      }
    } else {
      document.getElementById("approvedUsers").textContent = "0";
    }
  }

  document.getElementById("totalStudents").textContent = studentError
    ? "Error"
    : (studentCount ?? 0);

  document.getElementById("archivedProjects").textContent = archivedError
    ? "Error"
    : (archivedCount ?? 0);

  // Log errors
  if (projectError) console.error(projectError);
  if (topProjectError) console.error(topProjectError);
  if (pendingError) console.error(pendingError);
  if (studentError) console.error(studentError);
  if (archivedError) console.error(archivedError);
}

async function loadAdminProjects() {
  if (!adminProjectList || !topProjectList) return;

  adminProjectList.textContent = "Loading projects...";
  topProjectList.textContent = "Loading top projects...";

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

  if (error) {
    console.error("Load admin projects error:", error);

    adminProjectList.textContent = "Failed to load projects: " + error.message;

    topProjectList.textContent = "Unable to load top projects.";
    return;
  }

  allAdminProjects = projects || [];
  displayAdminProjects(allAdminProjects);
}

function displayAdminProjects(projects) {
  adminProjectList.innerHTML = "";
  topProjectList.innerHTML = "";

  // Reset selection whenever the project list is refreshed.
  selectedProjectIds.clear();

  const selectAllCheckbox = document.getElementById("selectAllProjects");
  const selectedCount = document.getElementById("selectedProjectCount");
  const bulkArchiveButton = document.getElementById("bulkArchiveButton");
  const bulkRestoreButton = document.getElementById("bulkRestoreButton");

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
        visibleProjects.length > 0 &&
        visibleSelected === visibleProjects.length;

      selectAllCheckbox.indeterminate =
        visibleSelected > 0 && visibleSelected < visibleProjects.length;
    }
  }

  if (!projects || projects.length === 0) {
    adminProjectList.textContent = "No projects found.";
    topProjectList.textContent = "No top projects yet.";
    updateSelectionUI([]);
    return;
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
    adminProjectList.textContent = "No matching projects found.";
  }

  // Select all currently filtered projects.
  if (selectAllCheckbox) {
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;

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

    // Project selection checkbox.
    const selectionCheckbox = document.createElement("input");
    selectionCheckbox.type = "checkbox";
    selectionCheckbox.className = "bulk-project-checkbox";
    selectionCheckbox.dataset.projectId = project.id;

    selectionCheckbox.addEventListener("change", () => {
      if (selectionCheckbox.checked) {
        selectedProjectIds.add(project.id);
      } else {
        selectedProjectIds.delete(project.id);
      }

      updateSelectionUI(filteredProjects);
    });

    const title = document.createElement("h3");
    title.textContent = project.title;

    const author = document.createElement("p");
    author.textContent = "Author: " + (project.author_name || "Unknown author");

    const category = document.createElement("p");
    category.textContent = "Category: " + (project.category || "Uncategorized");

    const status = document.createElement("p");

    if (project.is_archived) {
      status.textContent = "Status: Archived";
    } else {
      status.textContent = project.is_top
        ? "Status: Top Project"
        : "Status: Regular Project";
    }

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

    const archiveButton = document.createElement("button");

    if (project.is_archived) {
      archiveButton.textContent = "Restore Project";
      archiveButton.className = "restore-button";
      archiveButton.classList.add("restore-project-btn");
    } else {
      archiveButton.textContent = "Archive Project";
      archiveButton.className = "archive-button";
      archiveButton.classList.add("archive-project-btn");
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
      featureButton,
      archiveButton,
    );

    adminProjectList.appendChild(card);
  });

  updateSelectionUI(filteredProjects);

  const featuredProjects = projects.filter(
    (project) => project.is_top === true && !project.is_archived,
  );

  if (featuredProjects.length === 0) {
    topProjectList.textContent = "No top projects yet.";
    return;
  }

  featuredProjects.forEach((project) => {
    const item = document.createElement("div");
    item.className = "admin-project-card";

    const title = document.createElement("h3");
    title.textContent = project.title;

    const author = document.createElement("p");
    author.textContent = "Author: " + (project.author_name || "Unknown author");

    item.append(title, author);
    topProjectList.appendChild(item);
  });
}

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

  // Record activity after successful update
  await logAdminActivity(
    newArchiveStatus ? "project_archived" : "project_restored",
    `${newArchiveStatus ? "Archived" : "Restored"} project: ${project.title}`,
  );

  project.is_archived = newArchiveStatus;

  alert(
    newArchiveStatus
      ? "Project archived successfully!"
      : "Project restored successfully!",
  );

  displayAdminProjects(allAdminProjects);

  await loadDashboardStats();
  await loadRecentProjects();
  await loadActivityLogs();
}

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

  // Update local project data
  selectedProjects.forEach((project) => {
    project.is_archived = archiveStatus;
  });

  // Record one activity for the bulk operation
  const projectNames = selectedProjects
    .map((project) => project.title)
    .join(", ");

  await logAdminActivity(
    archiveStatus ? "projects_bulk_archived" : "projects_bulk_restored",
    `${selectedProjects.length} project(s) ${archiveStatus ? "archived" : "restored"}: ${projectNames}`,
  );

  selectedProjectIds.clear();

  alert(
    `${selectedProjects.length} project(s) ${archiveStatus ? "archived" : "restored"} successfully!`,
  );

  displayAdminProjects(allAdminProjects);

  await loadDashboardStats();
  await loadRecentProjects();
  await loadActivityLogs();
}

// Update Top Project status
async function updateTopProject(project, button) {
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

  alert(
    newStatus
      ? "Project successfully added to Top Projects!"
      : "Project removed from Top Projects!",
  );

  await logAdminActivity(
    newStatus ? "project_featured" : "project_unfeatured",
    `${newStatus ? "Featured" : "Removed from Top Projects"}: ${project.title}`,
  );

  await loadAdminProjects();
  await loadDashboardStats();
  await loadActivityLogs();
}

async function loadRecentProjects() {
  const container = document.getElementById("recentProjectList");

  if (!container) return;

  container.textContent = "Loading recent projects...";

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
            id,
            title,
            author_name,
            category,
            created_at,
            image_url,
            project_url,
            is_archived,
            is_top
        `,
    )
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(4);

  if (error) {
    console.error("Recent projects error:", error);
    container.textContent = "Failed to load recent projects.";
    return;
  }

  container.innerHTML = "";

  if (!projects || projects.length === 0) {
    container.textContent = "No projects available yet.";
    return;
  }

  projects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "admin-project-card";

    // Project image
    if (project.image_url) {
      const image = document.createElement("img");
      image.src = project.image_url;
      image.alt = project.title;
      image.className = "admin-project-image";

      card.appendChild(image);
    }

    // Project information
    const info = document.createElement("div");
    info.className = "admin-project-info";

    const title = document.createElement("h3");
    title.textContent = project.title;

    const author = document.createElement("p");
    author.textContent = "Author: " + (project.author_name || "Unknown author");

    const category = document.createElement("p");
    category.textContent = "Category: " + (project.category || "Uncategorized");

    const date = document.createElement("p");
    date.textContent =
      "Uploaded: " + new Date(project.created_at).toLocaleDateString();

    const status = document.createElement("p");

    status.textContent = project.is_top
      ? "Status: Top Project"
      : "Status: Regular Project";

    status.className = project.is_top
      ? "recent-project-top"
      : "recent-project-regular";

    info.append(title, author, category, date, status);
    card.appendChild(info);

    // Action buttons
    const actions = document.createElement("div");
    actions.className = "admin-project-actions";

    if (project.project_url) {
      const viewButton = document.createElement("a");

      viewButton.href = project.project_url;
      viewButton.target = "_blank";
      viewButton.rel = "noopener noreferrer";
      viewButton.textContent = "View Project";
      viewButton.className = "admin-project-view-button";

      actions.appendChild(viewButton);
    }

    card.appendChild(actions);
    container.appendChild(card);
  });

  const viewAllLink = document.createElement("a");

  viewAllLink.href = "#manageProjects";
  viewAllLink.textContent = "View All Projects →";
  viewAllLink.className = "admin-view-all-projects";

  container.appendChild(viewAllLink);
}

projectSearch.addEventListener("input", () => {
  displayAdminProjects(allAdminProjects);
});

categoryFilter.addEventListener("change", () => {
  displayAdminProjects(allAdminProjects);
});

statusFilter.addEventListener("change", () => {
  displayAdminProjects(allAdminProjects);
});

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

// Load the latest 10 activities
async function loadActivityLogs() {
  const container = document.getElementById("activityLogList");

  if (!container) return;

  container.textContent = "Loading activities...";

  const { data: activities, error } = await supabaseClient
    .from("admin_activity_logs")
    .select("action, details, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    console.error("Load activity logs error:", error);
    container.textContent = "Failed to load activity logs.";
    return;
  }

  container.innerHTML = "";

  if (!activities || activities.length === 0) {
    container.textContent = "No admin activities recorded yet.";
    return;
  }

  activities.forEach((activity) => {
    const card = document.createElement("div");
    card.className = "activity-log-card";

    const action = document.createElement("h3");
    action.textContent = activity.action
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

    const details = document.createElement("p");
    details.textContent = activity.details;

    const date = document.createElement("span");
    date.textContent = new Date(activity.created_at).toLocaleString();

    card.append(action, details, date);
    container.appendChild(card);
  });
  // View All Activities link
  const viewAllLink = document.createElement("a");

  viewAllLink.href = "#adminActivity";
  viewAllLink.textContent = "View All Activities →";
  viewAllLink.className = "admin-view-all-activities";

  container.appendChild(viewAllLink);
}

const createStudentForm = document.getElementById("createStudentForm");
const createStudentMessage = document.getElementById("createStudentMessage");
const createStudentButton = document.getElementById("createStudentButton");

if (createStudentForm) {
  createStudentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser || !isAdminVerified) {
      createStudentMessage.textContent = "Admin access has not been verified.";
      return;
    }

    const username = document.getElementById("studentUsername").value.trim();

    const fullName = document.getElementById("studentFullName").value.trim();

    const email = document
      .getElementById("studentEmail")
      .value.trim()
      .toLowerCase();

    const password = document.getElementById("studentPassword").value;

    const level = document.getElementById("studentLevel").value;

    if (!username || !fullName || !password || !level) {
      createStudentMessage.textContent = "Please complete all required fields.";
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      createStudentMessage.textContent = "Please enter a valid email address.";
      return;
    }

    createStudentButton.disabled = true;
    createStudentMessage.textContent = "Creating student account...";

    try {
      const { data, error } = await supabaseClient.functions.invoke(
        "create-student-account",
        {
          body: {
            username,
            fullName,
            email,
            password,
            level,
          },
        },
      );
      console.log("Student account response:", data);

      if (error) {
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      createStudentMessage.textContent = `Student account created successfully! Username: ${data.username}`;

      createStudentForm.reset();
    } catch (error) {
      console.error("Create student account error:", error);

      let errorMessage = "Failed to create student account.";

      try {
        if (error.context) {
          const responseData = await error.context.json();

          console.error("Edge Function error details:", responseData);

          errorMessage = responseData.error || errorMessage;
        } else {
          errorMessage = error.message || errorMessage;
        }
      } catch (parseError) {
        console.error("Could not read error response:", parseError);
      }

      createStudentMessage.textContent = errorMessage;
    } finally {
      createStudentButton.disabled = false;
    }
  });
}

async function loadCompetitions() {
  if (!competitionList) return;

  competitionList.textContent = "Loading competitions...";

  const { data: competitions, error } = await supabaseClient
    .from("competitions")
    .select(
      `
      id,
      name,
      duration_months,
      status,
      created_at,
      competition_months (
        id,
        month_number,
        status,
        started_at,
        closed_at
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load competitions error:", error);
    competitionList.textContent =
      "Failed to load competitions: " + error.message;
    return;
  }

  displayCompetitions(competitions || []);
}

function displayCompetitions(competitions) {
  competitionList.innerHTML = "";

  if (competitions.length === 0) {
    competitionList.textContent = "No submission programs created yet.";
    return;
  }

  competitions.forEach((competition) => {
    const card = document.createElement("div");
    card.className = "competition-card";

    // CARD HEADER
    const header = document.createElement("div");
    header.className = "competition-card-header";

    const title = document.createElement("h3");
    title.textContent = competition.name;

    const status = document.createElement("span");
    status.className = "competition-status";
    status.dataset.status = competition.status;
    status.textContent = competition.status.toUpperCase();

    header.append(title, status);

    // PROGRAM INFORMATION
    const information = document.createElement("div");
    information.className = "competition-information";

    const duration = document.createElement("div");
    duration.className = "competition-info-item";

    duration.innerHTML = `
      <span>Duration</span>
      <strong>${competition.duration_months} Months</strong>
    `;

    const totalPeriods = document.createElement("div");
    totalPeriods.className = "competition-info-item";

    totalPeriods.innerHTML = `
      <span>Total Periods</span>
      <strong>${competition.duration_months} Periods</strong>
    `;

    information.append(duration, totalPeriods);

    // SUBMISSION PERIODS
    const periodsSection = document.createElement("div");
    periodsSection.className = "competition-periods";

    const periodsHeader = document.createElement("h4");
    periodsHeader.textContent = "Submission Periods";

    const monthsContainer = document.createElement("div");
    monthsContainer.className = "competition-months";

    const months = [...(competition.competition_months || [])].sort(
      (a, b) => a.month_number - b.month_number,
    );

    months.forEach((month, index) => {
      const monthItem = document.createElement("div");
      monthItem.className = "competition-month-item";

      const monthInfo = document.createElement("div");
      monthInfo.className = "competition-month-info";

      const monthName = document.createElement("strong");
      monthName.textContent = `Period ${month.month_number}`;

      const monthStatus = document.createElement("span");
      monthStatus.className = "period-status";
      monthStatus.dataset.status = month.status;
      monthStatus.textContent = month.status.toUpperCase();

      monthInfo.append(monthName, monthStatus);

      const actions = document.createElement("div");
      actions.className = "competition-month-actions";

      const previousMonthClosed =
        index === 0 || months[index - 1].status === "closed";

      // OPEN PERIOD BUTTON
      if (month.status === "locked" && previousMonthClosed) {
        const startButton = document.createElement("button");

        startButton.textContent = "Open Period";
        startButton.className = "start-month-button";

        startButton.addEventListener("click", async () => {
          await manageCompetitionMonth(
            "start_competition_month",
            month.id,
            "start",
            competition.name,
            month.month_number,
          );
        });

        actions.appendChild(startButton);
      }

      // CLOSE PERIOD BUTTON
      if (month.status === "active") {
        const closeButton = document.createElement("button");

        closeButton.textContent = "Close Period";
        closeButton.className = "close-month-button";

        closeButton.addEventListener("click", async () => {
          await manageCompetitionMonth(
            "close_competition_month",
            month.id,
            "close",
            competition.name,
            month.month_number,
          );
        });

        actions.appendChild(closeButton);
      }

      monthItem.append(monthInfo, actions);
      monthsContainer.appendChild(monthItem);
    });

    periodsSection.append(periodsHeader, monthsContainer);

    card.append(header, information, periodsSection);

    competitionList.appendChild(card);
  });
}

// ==========================================
// CREATE COMPETITION
// ==========================================

if (competitionForm) {
  competitionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = competitionName.value.trim();
    const duration = Number(competitionDuration.value);

    // Validate inputs
    if (!name) {
      competitionMessage.textContent = "Please enter a competition name.";
      return;
    }

    if (!Number.isInteger(duration) || duration < 1) {
      competitionMessage.textContent =
        "Duration must be a whole number of at least 1 month.";
      return;
    }

    createCompetitionButton.disabled = true;
    competitionMessage.textContent = "Creating competition...";

    const { data, error } = await supabaseClient.rpc("create_competition", {
      p_name: name,
      p_duration_months: duration,
    });

    if (error) {
      console.error("Create competition error:", error);

      competitionMessage.textContent =
        "Failed to create competition: " + error.message;

      createCompetitionButton.disabled = false;
      return;
    }

    competitionMessage.textContent = "Competition created successfully!";

    console.log("New competition ID:", data);

    competitionForm.reset();

    await loadCompetitions();

    createCompetitionButton.disabled = false;
  });
}

// ==========================================
// MANAGE COMPETITION MONTHS
// ==========================================

async function manageCompetitionMonth(
  functionName,
  monthId,
  action,
  competitionName,
  monthNumber,
) {
  const confirmed = confirm(
    `Are you sure you want to ${action} Period ${monthNumber} of "${competitionName}"?`,
  );

  if (!confirmed) return;

  const { error } = await supabaseClient.rpc(functionName, {
    p_month_id: monthId,
  });

  if (error) {
    console.error("Competition month error:", error);

    alert("Failed to " + action + " month: " + error.message);
    return;
  }

  // Record admin activity after successful operation
  const activityAction =
    action === "close"
      ? "competition_period_closed"
      : "competition_period_opened";

  const activityDetails = `Admin ${action === "close" ? "closed" : "opened"} Period ${monthNumber} of "${competitionName}".`;

  await logAdminActivity(activityAction, activityDetails);

  alert(`Competition Period ${monthNumber} successfully ${action}ed!`);

  // Refresh dashboard information
  await loadCompetitions();
  await loadActivityLogs();
}

async function loadStudentAccounts() {
  if (!studentTableBody) return;

  studentTableBody.innerHTML = `
    <tr>
      <td colspan="4">Loading student accounts...</td>
    </tr>
  `;

  studentManagementMessage.textContent = "";

  const { data: students, error } = await supabaseClient
    .from("profiles")
    .select("user_id, username, full_name, level")
    .not("level", "is", null)
    .order("full_name", { ascending: true });

  if (error) {
    console.error("Load student accounts error:", error);

    studentTableBody.innerHTML = `
      <tr>
        <td colspan="4">Failed to load student accounts.</td>
      </tr>
    `;

    studentManagementMessage.textContent = error.message;
    return;
  }

  allStudentAccounts = students || [];

  displayStudentAccounts(allStudentAccounts);
}

// Display student accounts

// Display student accounts
function displayStudentAccounts(students) {
  studentTableBody.innerHTML = "";

  if (!students || students.length === 0) {
    studentTableBody.innerHTML = `
      <tr>
        <td colspan="4">No student accounts found.</td>
      </tr>
    `;
    return;
  }

  students.forEach((student) => {
    const row = document.createElement("tr");

    const username = document.createElement("td");
    username.textContent = student.username || "-";

    const fullName = document.createElement("td");
    fullName.textContent = student.full_name || "-";

    const level = document.createElement("td");
    level.textContent = student.level || "-";

    // Edit button
    const actions = document.createElement("td");
    actions.className = "student-table-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.className = "edit-student-button";

    editButton.addEventListener("click", () => {
      openEditStudentModal(student);
    });

    actions.appendChild(editButton);

    row.append(username, fullName, level, actions);

    studentTableBody.appendChild(row);
  });
}

// Filter student accounts
function filterStudentAccounts() {
  const searchValue = studentSearch.value.trim().toLowerCase();
  const selectedLevel = studentLevelFilter.value;

  const filteredStudents = allStudentAccounts.filter((student) => {
    const matchesSearch =
      (student.username || "").toLowerCase().includes(searchValue) ||
      (student.full_name || "").toLowerCase().includes(searchValue);

    const matchesLevel = !selectedLevel || student.level === selectedLevel;

    return matchesSearch && matchesLevel;
  });

  displayStudentAccounts(filteredStudents);
}
// Student account event listeners
if (studentSearch) {
  studentSearch.addEventListener("input", filterStudentAccounts);
}

if (studentLevelFilter) {
  studentLevelFilter.addEventListener("change", filterStudentAccounts);
}

if (refreshStudentsButton) {
  refreshStudentsButton.addEventListener("click", loadStudentAccounts);
}

// ==========================================
// EDIT STUDENT ACCOUNT
// ==========================================

const editStudentModal = document.getElementById("editStudentModal");
const editStudentForm = document.getElementById("editStudentForm");

const editStudentUserId = document.getElementById("editStudentUserId");
const editStudentUsername = document.getElementById("editStudentUsername");
const editStudentFullName = document.getElementById("editStudentFullName");
const editStudentLevel = document.getElementById("editStudentLevel");

const editStudentMessage = document.getElementById("editStudentMessage");
const saveEditStudentButton = document.getElementById("saveEditStudentButton");

const closeEditStudentModalButton = document.getElementById(
  "closeEditStudentModal",
);

const cancelEditStudentButton = document.getElementById("cancelEditStudent");

// Open modal and populate student information
function openEditStudentModal(student) {
  editStudentUserId.value = student.user_id;
  editStudentUsername.value = student.username || "";
  editStudentFullName.value = student.full_name || "";
  editStudentLevel.value = student.level || "";

  editStudentMessage.textContent = "";

  saveEditStudentButton.disabled = false;
  saveEditStudentButton.textContent = "Save Changes";

  editStudentModal.classList.add("active");
}

// Close modal
function closeEditStudentModal() {
  editStudentModal.classList.remove("active");
  editStudentForm.reset();
  editStudentMessage.textContent = "";
}

closeEditStudentModalButton.addEventListener("click", closeEditStudentModal);

cancelEditStudentButton.addEventListener("click", closeEditStudentModal);

// Close modal when clicking outside
editStudentModal.addEventListener("click", (event) => {
  if (event.target === editStudentModal) {
    closeEditStudentModal();
  }
});

// Save student information
editStudentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser || !isAdminVerified) {
    editStudentMessage.textContent = "Admin access has not been verified.";
    return;
  }

  const userId = editStudentUserId.value;
  const username = editStudentUsername.value.trim().toLowerCase();
  const fullName = editStudentFullName.value.trim();
  const level = editStudentLevel.value;

  // Validate required fields
  if (!userId || !username || !fullName || !level) {
    editStudentMessage.textContent = "Please complete all required fields.";
    return;
  }

  // Validate username
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    editStudentMessage.textContent =
      "Username must be 3–20 characters using letters, numbers, or underscores.";
    return;
  }

  saveEditStudentButton.disabled = true;
  saveEditStudentButton.textContent = "Saving...";
  editStudentMessage.textContent = "Updating student information...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "update-student-account",
      {
        body: {
          userId,
          username,
          fullName,
          level,
        },
      },
    );

    if (error) {
      let errorMessage = "Failed to update student account.";

      try {
        if (error.context) {
          const responseData = await error.context.json();
          errorMessage = responseData.error || errorMessage;
        } else {
          errorMessage = error.message || errorMessage;
        }
      } catch (parseError) {
        console.error("Could not read update response:", parseError);
      }

      throw new Error(errorMessage);
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    // Record admin activity
    await logAdminActivity(
      "student_account_updated",
      `Updated student account: ${username} (${fullName}).`,
    );

    editStudentMessage.style.color = "#238636";
    editStudentMessage.textContent =
      "Student information updated successfully!";

    // Refresh student table
    await loadStudentAccounts();

    // Close modal after successful update
    setTimeout(() => {
      closeEditStudentModal();
    }, 800);

    await loadActivityLogs();
  } catch (error) {
    console.error("Update student account error:", error);

    editStudentMessage.style.color = "#dc3545";
    editStudentMessage.textContent =
      error.message || "Failed to update student account.";
  } finally {
    saveEditStudentButton.disabled = false;
    saveEditStudentButton.textContent = "Save Changes";
  }
});
