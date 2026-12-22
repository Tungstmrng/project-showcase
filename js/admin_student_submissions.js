const studentSubmissionList = document.getElementById("studentSubmissionList");
const submissionReviewMessage = document.getElementById(
  "submissionReviewMessage",
);
const refreshSubmissionsButton = document.getElementById(
  "refreshSubmissionsButton",
);
const submissionSearch = document.getElementById("submissionSearch");

const totalSubmissionsElement = document.getElementById("totalSubmissions");

const pendingSubmissionsElement = document.getElementById("pendingSubmissions");

const approvedSubmissionsElement = document.getElementById(
  "approvedSubmissions",
);

const rejectedSubmissionsElement = document.getElementById(
  "rejectedSubmissions",
);

const submissionFilterButtons = document.querySelectorAll(".submission-filter");

let allSubmissions = [];
let submissionProfileMap = new Map();
let activeSubmissionFilter = "all";

let currentUser = null;
let isAdminVerified = false;

// Escape user-provided content before displaying it in HTML.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };

    return entities[character];
  });
}

// Only allow HTTP and HTTPS links.
function safeURL(value) {
  if (!value) return "";

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

// Verify whether the current user is an administrator.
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
    console.error("Admin verification error:", error);
    submissionReviewMessage.textContent =
      "Unable to verify administrator access.";
    return false;
  }

  if (!admin) {
    submissionReviewMessage.textContent = "Access denied. Admins only.";
    studentSubmissionList.innerHTML = "";
    return false;
  }

  isAdminVerified = true;
  return true;
}

// Save administrator activity.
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

// Load all student submissions.
async function loadStudentSubmissions() {
  studentSubmissionList.textContent = "Loading student submissions...";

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
      "Failed to load submissions: " + error.message;
    return;
  }

  if (!submissions || submissions.length === 0) {
    allSubmissions = [];
    submissionProfileMap = new Map();

    updateSubmissionStatistics();
    filterStudentSubmissions();

    return;
  }

  // Get unique student IDs.
  const userIds = [
    ...new Set(
      submissions
        .map((item) => item.user_id)
        .filter(
          (userId) => userId && userId !== "null" && userId !== "undefined",
        ),
    ),
  ];

  // Get student profile information.
  let profiles = [];

  if (userIds.length > 0) {
    const { data, error: profileError } = await supabaseClient
      .from("profiles")
      .select("user_id, full_name, level")
      .in("user_id", userIds);

    if (profileError) {
      console.error("Load student profiles error:", profileError);
    } else {
      profiles = data || [];
    }
  }

  const profileMap = new Map(
    (profiles || []).map((profile) => [profile.user_id, profile]),
  );

  allSubmissions = submissions;
  submissionProfileMap = profileMap;

  updateSubmissionStatistics();
  filterStudentSubmissions();
}

function updateSubmissionStatistics() {
  const total = allSubmissions.length;

  const pending = allSubmissions.filter(
    (item) => item.status === "pending",
  ).length;

  const approved = allSubmissions.filter(
    (item) => item.status === "approved",
  ).length;

  const rejected = allSubmissions.filter(
    (item) => item.status === "rejected",
  ).length;

  totalSubmissionsElement.textContent = total;
  pendingSubmissionsElement.textContent = pending;
  approvedSubmissionsElement.textContent = approved;
  rejectedSubmissionsElement.textContent = rejected;
}

function filterStudentSubmissions() {
  const searchValue = submissionSearch.value.trim().toLowerCase();

  const filteredSubmissions = allSubmissions.filter((submission) => {
    const profile = submissionProfileMap.get(submission.user_id);

    const studentName = profile?.full_name || "Unknown Student";

    const matchesSearch =
      submission.title?.toLowerCase().includes(searchValue) ||
      studentName.toLowerCase().includes(searchValue);

    const matchesStatus =
      activeSubmissionFilter === "all" ||
      submission.status === activeSubmissionFilter;

    return matchesSearch && matchesStatus;
  });

  displayStudentSubmissions(filteredSubmissions, submissionProfileMap);
}

// Display submission cards.
function displayStudentSubmissions(submissions, profileMap) {
  studentSubmissionList.innerHTML = "";

  submissions.forEach((submission) => {
    const profile = profileMap.get(submission.user_id);

    const studentName = profile?.full_name || "Unknown Student";
    const studentLevel = profile?.level || "Unknown Level";

    const status = submission.status || "pending";

    const imageURL = safeURL(submission.image_url);
    const projectURL = safeURL(submission.project_url);

    const date = submission.created_at
      ? new Date(submission.created_at).toLocaleDateString()
      : "Unknown Date";

    const card = document.createElement("article");
    card.className = "student-submission-card";

    card.innerHTML = `
  <!-- Project Header -->
  <div class="submission-card-header">
    <div class="submission-title-group">
      <h3>${escapeHTML(submission.title)}</h3>

      <span class="submission-status"
            data-status="${escapeHTML(status)}">
        ${escapeHTML(status)}
      </span>
    </div>
  </div>

  <!-- Project Preview -->
  <div class="submission-image-wrapper">
    ${
      imageURL
        ? `
          <img
            src="${escapeHTML(imageURL)}"
            alt="${escapeHTML(submission.title)}"
          />
        `
        : `
          <div class="submission-no-image">
            No project image available
          </div>
        `
    }
  </div>

  <!-- Project Information -->
  <div class="submission-details">

    <div class="submission-info-section">
      <h4>Student Information</h4>

      <div class="submission-info-row">
        <span>Student</span>
        <strong>${escapeHTML(studentName)}</strong>
      </div>

      <div class="submission-info-row">
        <span>Level</span>
        <strong>${escapeHTML(studentLevel)}</strong>
      </div>

      <div class="submission-info-row">
        <span>Category</span>
        <strong>${escapeHTML(submission.category)}</strong>
      </div>
    </div>

    <div class="submission-info-section">
      <h4>Project Details</h4>

      <p class="submission-description">
        ${escapeHTML(submission.description)}
      </p>

      <p class="submission-technologies">
        <strong>Technologies:</strong>
        ${escapeHTML(submission.technologies)}
      </p>

      <p class="submission-date">
        Submitted: ${escapeHTML(date)}
      </p>

      ${
        projectURL
          ? `
            <a
              href="${escapeHTML(projectURL)}"
              target="_blank"
              rel="noopener noreferrer"
              class="submission-project-link"
            >
              View Project ↗
            </a>
          `
          : ""
      }
    </div>

    <!-- Admin Feedback -->
    ${
      submission.review_note
        ? `
          <div class="submission-review-note">
            <h4>Admin Feedback</h4>
            <p>${escapeHTML(submission.review_note)}</p>
          </div>
        `
        : ""
    }

    <!-- Review Actions -->
    ${
      status === "pending"
        ? `
          <div class="submission-actions">
            <button
              type="button"
              class="approve-submission-button"
              data-id="${escapeHTML(submission.id)}"
              data-decision="approved"
            >
              Approve
            </button>

            <button
              type="button"
              class="reject-submission-button"
              data-id="${escapeHTML(submission.id)}"
              data-decision="rejected"
            >
              Reject
            </button>
          </div>
        `
        : ""
    }

  </div>
`;

    studentSubmissionList.appendChild(card);
  });
}

// Review a student submission.
async function reviewStudentSubmission(submissionId, decision) {
  if (!currentUser || !isAdminVerified) {
    submissionReviewMessage.textContent = "Admin access has not been verified.";
    return;
  }

  const reviewNote = prompt("Enter a review note (optional):");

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

  await logAdminActivity(
    `submission_${decision}`,
    `Student submission ${decision}. Submission ID: ${submissionId}`,
  );

  await loadStudentSubmissions();

  submissionReviewMessage.textContent = `Submission successfully ${decision}!`;
}

// Handle Approve and Reject buttons.
studentSubmissionList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-decision][data-id]");

  if (!button) return;

  const submissionId = button.dataset.id;
  const decision = button.dataset.decision;

  await reviewStudentSubmission(submissionId, decision);
});

// Refresh submissions.
refreshSubmissionsButton.addEventListener("click", async () => {
  submissionReviewMessage.textContent = "";
  await loadStudentSubmissions();
});
// Search submissions.
submissionSearch.addEventListener("input", () => {
  filterStudentSubmissions();
});

// Filter submissions by status.
submissionFilterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeSubmissionFilter = button.dataset.statusFilter;

    submissionFilterButtons.forEach((filterButton) => {
      filterButton.classList.remove("active");
    });

    button.classList.add("active");

    filterStudentSubmissions();
  });
});

// Initialize the admin page.
async function initializeAdminSubmissions() {
  const isAdmin = await checkAdmin();

  if (!isAdmin) return;

  await loadStudentSubmissions();
}

initializeAdminSubmissions();
