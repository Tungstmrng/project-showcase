// ==========================================
// GLOBAL VARIABLES
// ==========================================

let currentUser = null;
let currentRole = null;
let isAdminVerified = false;

let allStudentAccounts = [];
const STUDENTS_PER_PAGE = 10;
let currentStudentPage = 1;
let filteredStudentAccounts = [];

// ==========================================
// DOM ELEMENTS
// ==========================================

// Create Student Account
const createStudentForm = document.getElementById("createStudentForm");
const createStudentMessage = document.getElementById("createStudentMessage");
const createStudentButton = document.getElementById("createStudentButton");

// Student Management
const studentSearch = document.getElementById("studentSearch");
const studentLevelFilter = document.getElementById("studentLevelFilter");
const studentTableBody = document.getElementById("studentTableBody");
const studentCountInfo = document.getElementById("studentCountInfo");

const previousStudentPageButton = document.getElementById(
  "previousStudentPage",
);
const nextStudentPageButton = document.getElementById("nextStudentPage");
const studentPageInfo = document.getElementById("studentPageInfo");

const studentManagementMessage = document.getElementById(
  "studentManagementMessage",
);

const refreshStudentsButton = document.getElementById("refreshStudentsButton");

// Edit Student Modal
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

const toggleCreateStudentFormButton = document.getElementById(
  "toggleCreateStudentForm",
);

const createStudentFormContainer = document.querySelector(
  "#createStudentAccount .student-account-container",
);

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
// STAFF AUTHENTICATION
// ==========================================

async function checkStaffAccess() {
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
    alert("Unable to verify staff access.");
    return false;
  }

  if (!staff || !["admin", "teacher"].includes(staff.role)) {
    alert("Access denied. Staff only.");
    window.location.href = "login.html";
    return false;
  }

  currentRole = staff.role;
  isAdminVerified = true;

  return true;
}

// ==========================================
// LOAD STUDENT ACCOUNTS
// ==========================================

async function loadStudentAccounts() {
  studentTableBody.innerHTML = `
    <tr>
      <td colspan="4">Loading student accounts...</td>
    </tr>
  `;

  studentManagementMessage.textContent = "";

  const { data: students, error } = await supabaseClient.rpc(
    "get_student_accounts",
  );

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

  currentStudentPage = 1;
  filterStudentAccounts();
}

// ==========================================
// DISPLAY STUDENT ACCOUNTS
// ==========================================

function displayStudentAccounts(students) {
  studentTableBody.innerHTML = "";

  filteredStudentAccounts = students;

  const totalStudents = students.length;

  const totalPages = Math.max(1, Math.ceil(totalStudents / STUDENTS_PER_PAGE));

  if (currentStudentPage > totalPages) {
    currentStudentPage = totalPages;
  }

  const startIndex = (currentStudentPage - 1) * STUDENTS_PER_PAGE;

  const endIndex = Math.min(startIndex + STUDENTS_PER_PAGE, totalStudents);

  studentCountInfo.textContent =
    totalStudents === 0
      ? "No students found"
      : `Showing ${startIndex + 1}-${endIndex} of ${totalStudents} students`;

  const paginatedStudents = students.slice(
    startIndex,
    startIndex + STUDENTS_PER_PAGE,
  );

  if (paginatedStudents.length === 0) {
    studentTableBody.innerHTML = `
      <tr>
        <td colspan="4">No student accounts found.</td>
      </tr>
    `;
  } else {
    paginatedStudents.forEach((student) => {
      const row = document.createElement("tr");

      const username = document.createElement("td");
      username.textContent = student.username;

      const fullName = document.createElement("td");
      fullName.textContent = student.full_name;

      const level = document.createElement("td");
      level.textContent = student.level;

      const actions = document.createElement("td");

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.className = "edit-student-button";

      editButton.addEventListener("click", () => {
        openEditStudentModal(student);
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.className = "delete-student-button";

      deleteButton.addEventListener("click", () => {
        deleteStudentAccount(student, deleteButton);
      });

      actions.appendChild(editButton);
      actions.appendChild(deleteButton);

      row.appendChild(username);
      row.appendChild(fullName);
      row.appendChild(level);
      row.appendChild(actions);

      studentTableBody.appendChild(row);
    });
  }

  studentPageInfo.textContent = `Page ${currentStudentPage} of ${totalPages}`;

  previousStudentPageButton.disabled = currentStudentPage === 1;
  nextStudentPageButton.disabled = currentStudentPage === totalPages;
}

// ==========================================
// SEARCH AND FILTER
// ==========================================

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

  currentStudentPage = 1;
  displayStudentAccounts(filteredStudents);
}

studentSearch.addEventListener("input", filterStudentAccounts);
studentLevelFilter.addEventListener("change", filterStudentAccounts);
refreshStudentsButton.addEventListener("click", loadStudentAccounts);

// Toggle Create Student Form
toggleCreateStudentFormButton.addEventListener("click", () => {
  const isHidden = createStudentFormContainer.style.display === "none";

  createStudentFormContainer.style.display = isHidden ? "block" : "none";

  toggleCreateStudentFormButton.textContent = isHidden
    ? "Hide Form"
    : "Show Form";
});

// ==========================================
// CREATE STUDENT ACCOUNT
// ==========================================

if (createStudentForm) {
  createStudentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (
      !currentUser ||
      !isAdminVerified ||
      !["admin", "teacher"].includes(currentRole)
    ) {
      createStudentMessage.textContent = "Staff access has not been verified.";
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

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      createStudentMessage.textContent =
        `Student account created successfully!\n` +
        `Username: ${data.username}\n` +
        `Login Email: ${data.email}`;

      createStudentForm.reset();

      await loadStudentAccounts();
    } catch (error) {
      console.error("Create student account error:", error);

      let errorMessage = "Failed to create student account.";

      try {
        if (error.context) {
          const responseData = await error.context.json();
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

// ==========================================
// EDIT STUDENT ACCOUNT
// ==========================================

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

function closeEditStudentModal() {
  editStudentModal.classList.remove("active");
  editStudentForm.reset();
  editStudentMessage.textContent = "";
}

closeEditStudentModalButton.addEventListener("click", closeEditStudentModal);
cancelEditStudentButton.addEventListener("click", closeEditStudentModal);

editStudentModal.addEventListener("click", (event) => {
  if (event.target === editStudentModal) {
    closeEditStudentModal();
  }
});

editStudentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (
    !currentUser ||
    !isAdminVerified ||
    !["admin", "teacher"].includes(currentRole)
  ) {
    editStudentMessage.textContent = "Staff access has not been verified.";
    return;
  }

  const userId = editStudentUserId.value;
  const username = editStudentUsername.value.trim().toLowerCase();
  const fullName = editStudentFullName.value.trim();
  const level = editStudentLevel.value;

  if (!userId || !username || !fullName || !level) {
    editStudentMessage.textContent = "Please complete all required fields.";
    return;
  }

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

    if (data?.error) throw new Error(data.error);

    await logAdminActivity(
      "student_account_updated",
      `Updated student account: ${username} (${fullName}).`,
    );

    editStudentMessage.style.color = "#238636";
    editStudentMessage.textContent =
      "Student information updated successfully!";

    await loadStudentAccounts();

    setTimeout(closeEditStudentModal, 800);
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

previousStudentPageButton.addEventListener("click", () => {
  if (currentStudentPage > 1) {
    currentStudentPage--;
    displayStudentAccounts(filteredStudentAccounts);
  }
});

nextStudentPageButton.addEventListener("click", () => {
  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudentAccounts.length / STUDENTS_PER_PAGE),
  );

  if (currentStudentPage < totalPages) {
    currentStudentPage++;
    displayStudentAccounts(filteredStudentAccounts);
  }
});

// ==========================================
// DELETE STUDENT ACCOUNT
// ==========================================

async function deleteStudentAccount(student, deleteButton) {
  if (
    !currentUser ||
    !isAdminVerified ||
    !["admin", "teacher"].includes(currentRole)
  ) {
    alert("Staff access has not been verified.");
    return;
  }

  const confirmed = confirm(
    `Are you sure you want to delete this student account?\n\n` +
      `Username: ${student.username}\n` +
      `Full Name: ${student.full_name}\n` +
      `Level: ${student.level}\n\n` +
      `The student will no longer be able to log in.\n` +
      `Their projects and submission history will be preserved.\n\n` +
      `This action cannot be undone.`,
  );

  if (!confirmed) return;

  deleteButton.disabled = true;
  deleteButton.textContent = "Deleting...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "delete-student-account",
      {
        body: {
          userId: student.user_id,
        },
      },
    );

    if (error) {
      let errorMessage = "Failed to delete student account.";

      try {
        if (error.context) {
          const responseData = await error.context.json();
          errorMessage = responseData.error || errorMessage;
        } else {
          errorMessage = error.message || errorMessage;
        }
      } catch (parseError) {
        console.error("Could not read deletion response:", parseError);
      }

      throw new Error(errorMessage);
    }

    if (data?.error) throw new Error(data.error);

    await logAdminActivity(
      "student_account_deleted",
      `Deleted student account: ${student.username} (${student.full_name}).`,
    );

    alert("Student account deleted successfully.");

    await loadStudentAccounts();
  } catch (error) {
    console.error("Delete student account error:", error);

    alert(error.message || "Failed to delete student account.");

    deleteButton.disabled = false;
    deleteButton.textContent = "Delete";
  }
}

// ==========================================
// INITIALIZE PAGE
// ==========================================

async function initializeStudentAccountsPage() {
  const hasAccess = await checkStaffAccess();

  if (!hasAccess) return;

  await loadStudentAccounts();
}

initializeStudentAccountsPage();
