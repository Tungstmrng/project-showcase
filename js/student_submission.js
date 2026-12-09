const studentProjectForm = document.getElementById("studentProjectForm");
const submissionStatus = document.getElementById("submissionStatus");
const studentSubmissionMessage = document.getElementById(
  "studentSubmissionMessage",
);
const studentSubmitButton = document.getElementById("studentSubmitButton");

let currentUser = null;
let currentProfile = null;
let currentCompetitionMonthId = null;

async function checkStudentSubmission() {
  console.log("checkStudentSubmission() started!");
  try {
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      window.location.href = "../html/login.html";
      return;
    }

    currentUser = user;

    // Get the student's profile
    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("full_name, level")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      throw new Error(
        "Your student profile was not found. Please contact the administrator.",
      );
    }

    if (!profile.level) {
      throw new Error(
        "Your student level has not been assigned. Please contact the administrator.",
      );
    }

    currentProfile = profile;

    // Get the first day of the current month
    // ==========================================
    // CHECK ACTIVE COMPETITION MONTH
    // ==========================================

    const { data: activeMonths, error: activeMonthError } = await supabaseClient
      .from("competition_months")
      .select(
        `
      id,
      month_number,
      competition_id,
      competitions (
        name,
        status
      )
    `,
      )
      .eq("status", "active");

    if (activeMonthError) throw activeMonthError;

    if (!activeMonths || activeMonths.length === 0) {
      submissionStatus.textContent =
        "There is currently no active competition month. Please wait for the administrator to start the next round.";

      studentProjectForm.hidden = true;
      return;
    }

    if (activeMonths.length > 1) {
      throw new Error(
        "Multiple active competition months were found. Please contact the administrator.",
      );
    }

    const activeMonth = activeMonths[0];

    currentCompetitionMonthId = activeMonth.id;

    // Check whether the student has already submitted to this competition month
    const { data: existingSubmissions, error: submissionError } =
      await supabaseClient
        .from("project_submissions")
        .select("id, status, review_note, created_at")
        .eq("user_id", user.id)
        .eq("competition_month_id", activeMonth.id)
        .order("created_at", { ascending: false });

    if (submissionError) throw submissionError;
    console.log("Existing submissions:", existingSubmissions);

    console.log(
      "Submission statuses:",
      existingSubmissions.map((submission) => submission.status),
    );

    // Check whether there is a pending or approved submission
    const activeSubmission = existingSubmissions.find((submission) =>
      ["pending", "approved"].includes(submission.status.toLowerCase()),
    );

    if (activeSubmission) {
      submissionStatus.textContent = `You have already submitted a project for ${activeMonth.competitions.name} - Month ${activeMonth.month_number}. Status: ${activeSubmission.status.toUpperCase()}.`;

      if (activeSubmission.review_note) {
        submissionStatus.textContent += ` Admin note: ${activeSubmission.review_note}`;
      }

      studentProjectForm.hidden = true;
      return;
    }

    // Check the most recent rejected submission
    const rejectedSubmission = existingSubmissions.find(
      (submission) => submission.status.toLowerCase() === "rejected",
    );

    if (rejectedSubmission) {
      submissionStatus.textContent = `Your previous submission for ${activeMonth.competitions.name} - Month ${activeMonth.month_number} was rejected. You can submit a revised project.`;

      if (rejectedSubmission.review_note) {
        submissionStatus.textContent += ` Admin feedback: ${rejectedSubmission.review_note}`;
      }

      studentProjectForm.hidden = false;
      return;
    }

    // First-time submission
    submissionStatus.textContent = `Welcome, ${profile.full_name}! You can submit one project for ${activeMonth.competitions.name} - Month ${activeMonth.month_number}.`;

    studentProjectForm.hidden = false;
  } catch (error) {
    console.error("Student submission check error:", error);

    submissionStatus.textContent =
      error.message || "Unable to check your submission status.";
  }
}

// ==========================================
// SUBMIT STUDENT PROJECT
// ==========================================

if (studentProjectForm) {
  studentProjectForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = document.getElementById("studentProjectTitle").value.trim();

    const category = document.getElementById("studentProjectCategory").value;

    const description = document
      .getElementById("studentProjectDescription")
      .value.trim();

    const technology = document
      .getElementById("studentProjectTechnology")
      .value.trim();

    const projectUrl = document
      .getElementById("studentProjectUrl")
      .value.trim();

    const image = document.getElementById("studentProjectImage").files[0];

    // Validate image
    if (!image) {
      studentSubmissionMessage.textContent = "Please select a project image.";
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(image.type)) {
      studentSubmissionMessage.textContent =
        "Please upload a JPG, PNG, or WebP image.";
      return;
    }

    if (image.size > 5 * 1024 * 1024) {
      studentSubmissionMessage.textContent =
        "Image size must be less than 5 MB.";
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
        studentSubmissionMessage.textContent =
          "Please enter a valid project URL.";
        return;
      }
    }

    if (!title || !category || !description || !technology) {
      studentSubmissionMessage.textContent =
        "Please complete all required fields.";
      return;
    }

    studentSubmitButton.disabled = true;
    studentSubmitButton.textContent = "Submitting...";

    studentSubmissionMessage.textContent =
      "Please wait while your project is being submitted.";

    let uploadedFilePath = null;

    try {
      if (!currentUser || !currentProfile) {
        throw new Error("Your student account has not been verified.");
      }

      // Prepare image filename
      const safeFileName = image.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const filePath = `${currentUser.id}/${Date.now()}-${safeFileName}`;

      // Upload image to Supabase Storage
      const { error: uploadError } = await supabaseClient.storage
        .from("project-images")
        .upload(filePath, image, {
          cacheControl: "3600",
          upsert: false,
          contentType: image.type,
        });

      if (uploadError) throw uploadError;

      uploadedFilePath = filePath;

      // Get public image URL
      const { data: imageData } = supabaseClient.storage
        .from("project-images")
        .getPublicUrl(filePath);

      const imageUrl = imageData.publicUrl;

      // Convert technologies into an array
      const technologies = technology
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      // Save submission as pending
      const { error: insertError } = await supabaseClient
        .from("project_submissions")
        .insert({
          user_id: currentUser.id,
          competition_month_id: currentCompetitionMonthId,
          title: title,
          description: description,
          category: category,
          technologies: technologies,
          image_url: imageUrl,
          project_url: projectUrl || null,
        });

      if (insertError) throw insertError;

      // Successful submission
      uploadedFilePath = null;

      studentSubmissionMessage.textContent =
        "Your project has been submitted successfully! It is now waiting for admin approval.";

      studentSubmissionMessage.style.color = "green";

      studentProjectForm.reset();
      studentProjectForm.hidden = true;

      submissionStatus.textContent = "Your submission is pending admin review.";
    } catch (error) {
      console.error("Student project submission error:", error);

      // Remove uploaded image if database insertion fails
      if (uploadedFilePath) {
        const { error: removeError } = await supabaseClient.storage
          .from("project-images")
          .remove([uploadedFilePath]);

        if (removeError) {
          console.error("Image cleanup error:", removeError);
        }
      }

      if (error.code === "23505") {
        studentSubmissionMessage.textContent =
          "You have already submitted a project this month.";
      } else {
        studentSubmissionMessage.textContent =
          error.message || "Failed to submit your project.";
      }

      studentSubmissionMessage.style.color = "red";
    } finally {
      studentSubmitButton.disabled = false;
      studentSubmitButton.textContent = "Submit Project";
    }
  });
}

checkStudentSubmission();
document.addEventListener("DOMContentLoaded", () => {
  checkStudentSubmission();
});
