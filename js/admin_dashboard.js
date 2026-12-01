const requestList = document.getElementById("requestList");
const message = document.getElementById("message");
const refreshButton = document.getElementById("refreshButton");

let currentUser = null;
let isAdminVerified = false;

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

// Display requests on the page
function displayRequests(requests) {
  requestList.innerHTML = "";

  if (!requests || requests.length === 0) {
    requestList.textContent = "No access requests found.";
    return;
  }

  requests.forEach((request) => {
    const card = document.createElement("div");
    card.className = "request-card";

    const email = document.createElement("h3");
    email.textContent = request.user_email || "Unknown user";

    const reason = document.createElement("p");
    reason.textContent = request.reason;

    const status = document.createElement("p");
    status.textContent = `Status: ${request.status}`;

    const date = document.createElement("p");
    date.textContent = `Submitted: ${new Date(request.created_at).toLocaleString()}`;

    card.append(email, reason, status, date);

    if (request.status === "pending") {
      const approveButton = document.createElement("button");
      approveButton.textContent = "Approve";

      const rejectButton = document.createElement("button");
      rejectButton.textContent = "Reject";

      approveButton.addEventListener("click", () => {
        reviewRequest(request.id, "approved");
      });

      rejectButton.addEventListener("click", () => {
        reviewRequest(request.id, "rejected");
      });

      card.append(approveButton, rejectButton);
    }

    requestList.appendChild(card);
  });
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

  await loadRequests();
}

// Refresh button
refreshButton.addEventListener("click", loadRequests);

// Initialize dashboard
async function initializeDashboard() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    await loadRequests();
  }
}

initializeDashboard();

// ========================================
// ADMIN INSERT PROJECT
// ========================================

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
    const technologiesInput =
      document.getElementById("adminTechnologies").value;
    const image = document.getElementById("adminImage").files[0];
    const projectUrl = document.getElementById("adminProjectUrl").value.trim();

    // Basic validation
    if (!title || !description || !category || !technologiesInput || !image) {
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
          description: description,
          category: category,
          technologies: technologies,
          image_url: imageUrl,
          project_url: projectUrl || null,
          is_top: false,
        });

      if (insertError) {
        throw insertError;
      }

      adminUploadMessage.textContent = "Project successfully uploaded!";

      adminProjectForm.reset();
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
