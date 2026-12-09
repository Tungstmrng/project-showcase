const submissionForm = document.getElementById("submissionForm");
const submissionFormMessage = document.getElementById("submissionFormMessage");

const submissionPeriodStatus = document.getElementById(
  "submissionPeriodStatus",
);

const mySubmissionList = document.getElementById("mySubmissionList");

let currentUser = null;
let activeSubmissionMonth = null;

// ==========================================
// CHECK USER ACCESS
// ==========================================

async function checkSubmissionAccess() {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      window.location.href = "/html/login.html";
      return;
    }

    currentUser = user;

    // Check administrator status
    const { data: admin, error: adminError } = await supabaseClient
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) throw adminError;

    if (admin) {
      await initializeSubmissionPage();
      return;
    }

    // Check approved contributor access
    const { data: approvedRequest, error: approvedError } = await supabaseClient
      .from("project_access_requests")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "approved")
      .limit(1)
      .maybeSingle();

    if (approvedError) throw approvedError;

    if (approvedRequest) {
      await initializeSubmissionPage();
      return;
    }

    // Check pending request
    const { data: pendingRequest, error: pendingError } = await supabaseClient
      .from("project_access_requests")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .maybeSingle();

    if (pendingError) throw pendingError;

    if (pendingRequest) {
      submissionPeriodStatus.textContent =
        "Your contributor access request is pending approval.";
      return;
    }

    // No approved access
    submissionPeriodStatus.innerHTML = `
      <p>You need contributor access before submitting projects.</p>
      <a href="/html/request_access.html">
        Request Project Access
      </a>
    `;
  } catch (error) {
    console.error("Submission access error:", error);

    submissionPeriodStatus.textContent =
      "Unable to check your access. Please try again.";
  }
}

// ==========================================
// INITIALIZE SUBMISSION PAGE
// ==========================================

async function initializeSubmissionPage() {
  await loadActiveSubmissionMonth();
  await loadMySubmissions();
}

// ==========================================
// LOAD ACTIVE SUBMISSION PERIOD
// ==========================================

async function loadActiveSubmissionMonth() {
  activeSubmissionMonth = null;
  submissionForm.hidden = true;

  const { data, error } = await supabaseClient
    .from("competition_months")
    .select("id, month_number, status")
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    console.error("Submission period error:", error);

    submissionPeriodStatus.textContent =
      "Unable to load the current submission period.";

    return;
  }

  activeSubmissionMonth = data;

  if (!activeSubmissionMonth) {
    submissionPeriodStatus.textContent =
      "There is currently no open submission period.";

    return;
  }

  submissionPeriodStatus.textContent = `Period ${activeSubmissionMonth.month_number} is currently open!`;

  // Check whether the student already submitted in this period
  // Check the student's previous submissions for this period
  const { data: existingSubmissions, error: submissionError } =
    await supabaseClient
      .from("project_submissions")
      .select("id, status, review_note, created_at")
      .eq("user_id", currentUser.id)
      .eq("competition_month_id", activeSubmissionMonth.id)
      .order("created_at", { ascending: false });

  if (submissionError) {
    console.error("Existing submission check error:", submissionError);

    submissionPeriodStatus.textContent =
      "Unable to check your submission status.";

    submissionForm.hidden = true;
    return;
  }

  // Find pending or approved submission
  const activeSubmission = existingSubmissions.find((submission) =>
    ["pending", "approved"].includes(submission.status.toLowerCase()),
  );

  if (activeSubmission) {
    submissionPeriodStatus.textContent = `You have already submitted a project for this period. Status: ${activeSubmission.status.toUpperCase()}.`;

    submissionForm.hidden = true;
    return;
  }

  // Find the most recent rejected submission
  const rejectedSubmission = existingSubmissions.find(
    (submission) => submission.status.toLowerCase() === "rejected",
  );

  if (rejectedSubmission) {
    submissionPeriodStatus.textContent =
      "Your previous submission was rejected. You can submit a revised project.";

    if (rejectedSubmission.review_note) {
      submissionPeriodStatus.textContent += ` Admin feedback: ${rejectedSubmission.review_note}`;
    }

    submissionForm.hidden = false;
    return;
  }

  // First-time submission
  submissionForm.hidden = false;
  if (submissionError) {
    console.error("Existing submission check error:", submissionError);

    submissionPeriodStatus.textContent =
      "Unable to check your submission status.";

    submissionForm.hidden = true;
    return;
  }

  if (existingSubmission) {
    submissionPeriodStatus.textContent =
      "You have already submitted a project for this period.";

    submissionForm.hidden = true;
    return;
  }

  submissionForm.hidden = false;
}

// ==========================================
// LOAD MY SUBMISSIONS
// ==========================================

async function loadMySubmissions() {
  const { data, error } = await supabaseClient
    .from("project_submissions")
    .select(
      `
      *,
      competition_months (
        month_number
      )
    `,
    )
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Submission history error:", error);
    mySubmissionList.textContent = "Unable to load your submissions.";
    return;
  }

  if (!data || data.length === 0) {
    mySubmissionList.textContent = "You haven't submitted any projects yet.";
    return;
  }

  mySubmissionList.innerHTML = "";

  data.forEach((submission) => {
    const card = document.createElement("div");
    card.className = "submission-card";

    // Card header
    const header = document.createElement("div");
    header.className = "submission-card-header";

    const title = document.createElement("h3");
    title.textContent = submission.title;

    const status = document.createElement("span");
    const statusValue = (submission.status || "pending").toLowerCase();

    status.className = `submission-status-badge status-${statusValue}`;
    status.textContent = statusValue.toUpperCase();

    header.append(title, status);

    // Submission information
    const meta = document.createElement("div");
    meta.className = "submission-card-meta";

    const month = document.createElement("span");
    month.textContent = submission.competition_months?.month_number
      ? `Month ${submission.competition_months.month_number}`
      : "Period unavailable";

    const date = document.createElement("span");
    date.textContent = submission.created_at
      ? new Date(submission.created_at).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Date unavailable";

    meta.append(month, date);

    // Project description
    const description = document.createElement("p");
    description.className = "submission-card-description";
    description.textContent = submission.description;

    // Category
    const category = document.createElement("p");
    category.className = "submission-card-category";
    category.textContent = `Category: ${submission.category || "Not specified"}`;

    // Technologies
    const technologies = document.createElement("p");
    technologies.className = "submission-card-technologies";

    const technologyList = Array.isArray(submission.technologies)
      ? submission.technologies.join(", ")
      : submission.technologies || "Not specified";

    technologies.textContent = `Technologies: ${technologyList}`;

    // Project image
    if (submission.image_url) {
      const image = document.createElement("img");
      image.className = "submission-card-image";
      image.src = submission.image_url;
      image.alt = `${submission.title} project image`;
      image.loading = "lazy";
      card.appendChild(image);
    }

    // Project link
    if (submission.project_url) {
      const projectLink = document.createElement("a");
      projectLink.className = "submission-project-link";
      projectLink.href = submission.project_url;
      projectLink.target = "_blank";
      projectLink.rel = "noopener noreferrer";
      projectLink.textContent = "View Project";
      card.appendChild(projectLink);
    }

    // Admin feedback
    const feedback = document.createElement("div");
    feedback.className = "submission-card-feedback";

    const feedbackTitle = document.createElement("strong");
    feedbackTitle.textContent = "Admin Feedback";

    const feedbackText = document.createElement("p");
    feedbackText.textContent =
      submission.review_note || "No feedback provided yet.";

    feedback.append(feedbackTitle, feedbackText);

    card.append(header, meta, description, category, technologies, feedback);

    mySubmissionList.appendChild(card);
  });
}

// ==========================================
// START PAGE
// ==========================================

checkSubmissionAccess();

// ==========================================
// VERIFY SUBMISSION PERMISSION
// ==========================================

async function verifySubmissionPermission() {
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    throw new Error("Please log in first.");
  }

  // Check administrator access
  const { data: admin, error: adminError } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError) throw adminError;

  if (admin) return user;

  // Check approved contributor access
  const { data: approved, error: approvedError } = await supabaseClient
    .from("project_access_requests")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "approved")
    .limit(1)
    .maybeSingle();

  if (approvedError) throw approvedError;

  if (!approved) {
    throw new Error("You don't have contributor permission.");
  }

  return user;
}

// ==========================================
// SUBMIT PROJECT
// ==========================================

if (submissionForm) {
  submissionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = submissionForm.querySelector('button[type="submit"]');

    const title = document.getElementById("submissionTitle").value.trim();

    const category = document.getElementById("submissionCategory").value;

    const description = document
      .getElementById("submissionDescription")
      .value.trim();

    const technology = document
      .getElementById("submissionTechnologies")
      .value.trim();

    const projectUrl = document
      .getElementById("submissionProjectUrl")
      .value.trim();

    const image = document.getElementById("submissionImage").files[0];

    // Validate required fields
    if (!title || !category || !description || !technology) {
      submissionFormMessage.textContent =
        "Please complete all required fields.";

      return;
    }

    // Validate image
    if (!image) {
      submissionFormMessage.textContent = "Please select a project image.";

      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(image.type)) {
      submissionFormMessage.textContent =
        "Please upload a JPG, PNG, or WebP image.";

      return;
    }

    // Maximum image size: 5 MB
    if (image.size > 5 * 1024 * 1024) {
      submissionFormMessage.textContent = "Image size must be less than 5 MB.";

      return;
    }

    // Validate project URL
    if (projectUrl) {
      try {
        const url = new URL(projectUrl);

        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid URL");
        }
      } catch {
        submissionFormMessage.textContent = "Please enter a valid project URL.";

        return;
      }
    }

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    submissionFormMessage.textContent =
      "Please wait while your project is being submitted.";

    let uploadedFilePath = null;

    try {
      // 1. Verify contributor permission
      const user = await verifySubmissionPermission();

      currentUser = user;

      // 2. Verify active submission period again
      const { data: activeMonth, error: monthError } = await supabaseClient
        .from("competition_months")
        .select("id, month_number, status")
        .eq("status", "active")
        .maybeSingle();

      if (monthError) throw monthError;

      if (!activeMonth) {
        throw new Error(
          "The submission period has closed. You cannot submit right now.",
        );
      }

      const { data: existingSubmissions, error: existingError } =
        await supabaseClient
          .from("project_submissions")
          .select("id, status")
          .eq("user_id", user.id)
          .eq("competition_month_id", activeMonth.id);

      if (existingError) {
        throw existingError;
      }

      const activeSubmission = existingSubmissions.find((submission) =>
        ["pending", "approved"].includes(submission.status.toLowerCase()),
      );

      if (activeSubmission) {
        submissionFormMessage.textContent =
          "You already have a pending or approved submission for this period.";

        submissionForm.hidden = true;
        return;
      }

      // 3. Prepare image filename
      const safeFileName = image.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const filePath = `${user.id}/${Date.now()}-${safeFileName}`;

      // 4. Upload image
      const { error: uploadError } = await supabaseClient.storage
        .from("project-images")
        .upload(filePath, image, {
          cacheControl: "3600",
          upsert: false,
          contentType: image.type,
        });

      if (uploadError) throw uploadError;

      uploadedFilePath = filePath;

      // 5. Get public image URL
      const { data: imageData } = supabaseClient.storage
        .from("project-images")
        .getPublicUrl(filePath);

      const imageUrl = imageData.publicUrl;

      // 6. Convert technologies into an array
      const technologies = technology
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      // 7. Get current local date
      const now = new Date();

      const submissionDate = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-");

      // 8. Insert submission into database
      const { error: insertError } = await supabaseClient
        .from("project_submissions")
        .insert({
          user_id: user.id,
          title: title,
          description: description,
          category: category,
          technologies: technologies,
          image_url: imageUrl,
          project_url: projectUrl || null,
          submission_month: submissionDate,
          competition_month_id: activeMonth.id,
          status: "pending",
        });

      if (insertError) throw insertError;

      // 9. Success
      submissionFormMessage.textContent =
        "Your project has been submitted successfully! Waiting for admin review.";

      submissionFormMessage.style.color = "green";

      submissionForm.reset();

      uploadedFilePath = null;

      // 10. Refresh submission history
      await loadActiveSubmissionMonth();
      await loadMySubmissions();
    } catch (error) {
      console.error("Submission error:", error);

      // Remove uploaded image if database insertion fails
      if (uploadedFilePath) {
        const { error: removeError } = await supabaseClient.storage
          .from("project-images")
          .remove([uploadedFilePath]);

        if (removeError) {
          console.error("Image cleanup error:", removeError);
        }
      }

      submissionFormMessage.textContent =
        error.message || "Failed to submit your project.";

      submissionFormMessage.style.color = "red";
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Submit for Review";
    }
  });
}
