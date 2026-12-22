// =========================================
// EDIT PROFILE
// =========================================

const PROFILE_BUCKET = "profile-images";
const MAX_FILE_SIZE = 2 * 1024 * 1024;

let currentUser = null;
let currentProfile = null;
let selectedImage = null;
let previewUrl = null;

// =========================================
// DOM ELEMENTS
// =========================================

const editProfileForm = document.getElementById("editProfileForm");
const fullNameInput = document.getElementById("fullName");
const usernameInput = document.getElementById("username");
const levelInput = document.getElementById("level");

const profilePictureInput = document.getElementById("profilePictureInput");

const profilePicturePreview = document.getElementById("profilePicturePreview");

const profileInitials = document.getElementById("profileInitials");

const saveProfileButton = document.getElementById("saveProfileButton");

const profileMessage = document.getElementById("profileMessage");
const emailInput = document.getElementById("email");

const changePasswordForm = document.getElementById("changePasswordForm");
const currentPasswordInput = document.getElementById("currentPassword");
const newPasswordInput = document.getElementById("newPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");
const changePasswordButton = document.getElementById("changePasswordButton");
const passwordMessage = document.getElementById("passwordMessage");

// =========================================
// INITIALIZATION
// =========================================

document.addEventListener("DOMContentLoaded", async () => {
  await loadStudentProfile();
});

// =========================================
// LOAD STUDENT PROFILE
// =========================================

async function loadStudentProfile() {
  showMessage("Loading your profile...");

  try {
    // Check authentication
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      window.location.href = "../index.html";
      return;
    }

    currentUser = user;

    emailInput.value = user.email || "Email unavailable";
    // Get profile information
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("user_id, username, full_name, level, avatar_url")
      .eq("user_id", currentUser.id)
      .single();

    if (error) {
      console.error("Load profile error:", error);
      console.log("Authenticated User ID:", currentUser.id);
      console.log("Profile query result:", data);

      showMessage("Failed to load your profile: " + error.message, true);
      return;
    }

    currentProfile = data;

    // Populate form
    fullNameInput.value = data.full_name || "";
    usernameInput.value = data.username || "";
    levelInput.value = data.level || "Not assigned";

    // Display profile picture
    displayProfilePicture(data.avatar_url, data.full_name);

    showMessage("");
  } catch (error) {
    console.error("Unexpected profile error:", error);
    showMessage("Something went wrong while loading your profile.", true);
  }
}

// =========================================
// DISPLAY PROFILE PICTURE
// =========================================

function displayProfilePicture(imageUrl, fullName) {
  profilePicturePreview.innerHTML = "";

  if (imageUrl) {
    const image = document.createElement("img");

    image.src = imageUrl;
    image.alt = "Student profile picture";

    image.onerror = () => {
      displayInitials(fullName);
    };

    profilePicturePreview.appendChild(image);
  } else {
    displayInitials(fullName);
  }
}

// =========================================
// DISPLAY INITIALS
// =========================================

function displayInitials(fullName) {
  const initials = (fullName || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  profilePicturePreview.innerHTML = "";

  const span = document.createElement("span");
  span.textContent = initials || "?";

  profilePicturePreview.appendChild(span);
}

// =========================================
// IMAGE SELECTION & PREVIEW
// =========================================

profilePictureInput.addEventListener("change", (event) => {
  const file = event.target.files[0];

  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  // Validate file type
  if (!allowedTypes.includes(file.type)) {
    showMessage("Please select a JPG, PNG, or WebP image.", true);

    profilePictureInput.value = "";
    return;
  }

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    showMessage("Image size must not exceed 2 MB.", true);

    profilePictureInput.value = "";
    return;
  }

  selectedImage = file;

  // Remove previous preview URL
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
  }

  // Create new preview
  previewUrl = URL.createObjectURL(file);

  displayProfilePicture(previewUrl, currentProfile?.full_name);

  showMessage("New profile picture selected.");
});

// =========================================
// UPLOAD PROFILE PICTURE
// =========================================

async function uploadProfilePicture(file) {
  const fileExtension = file.type.split("/")[1];

  const filePath = `${currentUser.id}/avatar.${fileExtension}`;
  console.log("Current authenticated user:", currentUser.id);
  console.log("Uploading to:", `${currentUser.id}/avatar.${fileExtension}`);
  const { error: uploadError } = await supabaseClient.storage
    .from(PROFILE_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) {
    console.error("Profile picture upload error:", uploadError);
    throw uploadError;
  }

  // Get public URL
  const { data } = supabaseClient.storage
    .from(PROFILE_BUCKET)
    .getPublicUrl(filePath);

  // Add a timestamp to refresh the browser image cache
  const avatarUrl = `${data.publicUrl}?t=${Date.now()}`;

  return avatarUrl;
}

// =========================================
// SAVE PROFILE
// =========================================

editProfileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser || !currentProfile) {
    showMessage("Your profile has not loaded yet.", true);
    return;
  }

  const fullName = fullNameInput.value.trim();
  const username = usernameInput.value.trim();

  // Validate inputs
  if (!fullName || !username) {
    showMessage("Please complete all required fields.", true);
    return;
  }

  if (username.length < 3) {
    showMessage("Username must contain at least 3 characters.", true);
    return;
  }

  saveProfileButton.disabled = true;
  saveProfileButton.textContent = "Saving...";

  try {
    let avatarUrl = currentProfile.avatar_url;

    // Upload new picture if selected
    if (selectedImage) {
      showMessage("Uploading profile picture...");

      avatarUrl = await uploadProfilePicture(selectedImage);
    }

    showMessage("Saving profile changes...");

    console.log("Authenticated User ID:", currentUser.id);
    console.log("Profile Owner ID:", currentProfile.user_id);
    console.log("IDs Match:", currentUser.id === currentProfile.user_id);
    // Update profile in Supabase
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({
        full_name: fullName,
        username: username,
        avatar_url: avatarUrl,
      })
      .eq("user_id", currentUser.id)
      .select("user_id");

    if (error) {
      console.error("Update profile error:", error);
      throw error;
    }

    if (!data || data.length === 0) {
      throw new Error(
        "Profile was not updated. Please check your permissions.",
      );
    }

    // Update local profile data
    currentProfile.full_name = fullName;
    currentProfile.username = username;
    currentProfile.avatar_url = avatarUrl;

    selectedImage = null;
    profilePictureInput.value = "";

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }

    // Refresh profile picture
    displayProfilePicture(avatarUrl, fullName);

    showMessage("Your profile has been updated successfully!");
  } catch (error) {
    console.error("Save profile error:", error);
    showMessage(error.message || "Failed to update your profile.", true);
  } finally {
    saveProfileButton.disabled = false;
    saveProfileButton.textContent = "Save Changes";
  }
});

// =========================================
// MESSAGE HANDLER
// =========================================

function showMessage(message, isError = false) {
  profileMessage.textContent = message;

  profileMessage.style.color = isError ? "#dc3545" : "#7045a5";
}

// =========================================
// CHANGE PASSWORD
// =========================================

changePasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) {
    showPasswordMessage("Please log in again.", true);
    return;
  }

  const currentPassword = currentPasswordInput.value;
  const newPassword = newPasswordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  // Validate password
  if (newPassword.length < 8) {
    showPasswordMessage(
      "New password must contain at least 8 characters.",
      true,
    );
    return;
  }

  if (newPassword !== confirmPassword) {
    showPasswordMessage("New passwords do not match.", true);
    return;
  }

  if (currentPassword === newPassword) {
    showPasswordMessage(
      "Your new password must be different from your current password.",
      true,
    );
    return;
  }

  changePasswordButton.disabled = true;
  changePasswordButton.textContent = "Updating...";

  try {
    // Verify current password
    const { error: verifyError } = await supabaseClient.auth.signInWithPassword(
      {
        email: currentUser.email,
        password: currentPassword,
      },
    );

    if (verifyError) {
      throw new Error("Your current password is incorrect.");
    }

    // Update password
    const { error: updateError } = await supabaseClient.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      throw updateError;
    }

    showPasswordMessage("Your password has been updated successfully!");

    changePasswordForm.reset();
  } catch (error) {
    console.error("Change password error:", error);

    showPasswordMessage(
      error.message || "Failed to update your password.",
      true,
    );
  } finally {
    changePasswordButton.disabled = false;
    changePasswordButton.textContent = "Update Password";
  }
});

// =========================================
// PASSWORD MESSAGE
// =========================================

function showPasswordMessage(message, isError = false) {
  passwordMessage.textContent = message;

  passwordMessage.style.color = isError ? "#dc3545" : "#7045a5";
}
