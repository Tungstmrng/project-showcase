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
  const { data: existingSubmission, error: submissionError } =
    await supabaseClient
      .from("project_submissions")
      .select("id")
      .eq("user_id", currentUser.id)
      .eq("competition_month_id", activeSubmissionMonth.id)
      .maybeSingle();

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

    // Project Title
    const title = document.createElement("h3");
    title.textContent = submission.title;

    // Submission Period
    const period = document.createElement("p");

    const monthNumber = submission.competition_months?.month_number;

    period.textContent = monthNumber
      ? `Submission Period: Period ${monthNumber}`
      : "Submission Period: Not available";

    // Submission Status
    const status = document.createElement("p");
    status.textContent = "Status: " + submission.status.toUpperCase();

    // Project Description
    const description = document.createElement("p");
    description.textContent = submission.description;

    // Admin Feedback
    const feedback = document.createElement("p");
    feedback.textContent = submission.review_note
      ? "Admin Feedback: " + submission.review_note
      : "No feedback yet.";

    card.append(title, period, status, description, feedback);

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

      const { data: existingSubmission, error: existingError } =
        await supabaseClient
          .from("project_submissions")
          .select("id")
          .eq("user_id", user.id)
          .eq("competition_month_id", activeMonth.id)
          .maybeSingle();

      if (existingError) {
        throw existingError;
      }

      if (existingSubmission) {
        submissionFormMessage.textContent =
          "You have already submitted a project for this period.";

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
