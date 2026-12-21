// ==========================================
// ACCESS REQUEST MANAGEMENT
// ==========================================

let currentUser = null;
let isAdminVerified = false;

// DOM ELEMENTS
const message = document.getElementById("message");
const requestList = document.getElementById("requestList");
const refreshButton = document.getElementById("refreshButton");

// ==========================================
// CHECK ADMIN ACCESS
// ==========================================

async function checkAccessRequestAdmin() {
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
// LOAD ACCESS REQUESTS
// ==========================================

async function loadRequests() {
  requestList.textContent = "Loading requests...";
  message.textContent = "";

  const { data, error } = await supabaseClient.rpc(
    "get_project_access_requests",
  );

  if (error) {
    console.error("Load requests error:", error);
    requestList.textContent = "Failed to load requests.";
    return;
  }

  displayRequests(data);
}

// ==========================================
// DISPLAY ACCESS REQUESTS
// ==========================================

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
    date.textContent = request.created_at
      ? "Submitted: " + new Date(request.created_at).toLocaleString()
      : "Submitted: -";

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

// ==========================================
// APPROVE / REJECT REQUEST
// ==========================================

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
}

// ==========================================
// REFRESH BUTTON
// ==========================================

refreshButton.addEventListener("click", () => {
  loadRequests();
});

// ==========================================
// INITIALIZE PAGE
// ==========================================

async function initializeAccessRequests() {
  const isAdmin = await checkAccessRequestAdmin();

  if (isAdmin) {
    await loadRequests();
  } else {
    refreshButton.disabled = true;
  }
}

initializeAccessRequests();
