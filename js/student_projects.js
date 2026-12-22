async function loadStudentProjects() {
  const studentProfile = document.getElementById("studentProfile");
  const studentStatus = document.getElementById("studentStatus");
  const projectStatus = document.getElementById("projectStatus");
  const projectList = document.getElementById("studentProjectList");

  const studentId = new URLSearchParams(window.location.search).get("id");

  if (!studentId) {
    studentStatus.textContent = "Student not found.";
    projectStatus.textContent = "";
    return;
  }

  // Get student profile
  const { data: student, error: studentError } = await supabaseClient
    .from("profiles")
    .select("user_id, username, full_name, level, avatar_url")
    .eq("user_id", studentId)
    .single();

  if (studentError || !student) {
    console.error("Student profile error:", studentError);
    studentStatus.textContent = "Unable to load student profile.";
    projectStatus.textContent = "";
    return;
  }

  // Display student profile
  const displayName = student.full_name || student.username;

  // Get this student's approved projects
  const { data: projects, error: projectsError } = await supabaseClient
    .from("projects")
    .select(
      `
      id,
      title,
      author_name,
      category,
      description,
      technologies,
      image_url,
      project_url,
      competition_month_id,
      competition_months:competition_months!projects_competition_month_id_fkey (
  status
)
    `,
    )
    .eq("user_id", studentId)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (projectsError) {
    console.error("Student projects error:", projectsError);
    projectStatus.textContent = "Unable to load projects.";
    return;
  }

  if (!projects || projects.length === 0) {
    projectStatus.textContent = "";

    projectList.innerHTML = `
    <div class="student-empty-state">
      <div class="student-empty-icon">🚀</div>
      <h3>No projects published yet</h3>
      <p>
        This student hasn't shared any projects yet.
        Check back later to see what they create!
      </p>
    </div>
  `;

    return;
  }

  // Get likes and current user's information
  const projectIds = projects.map((project) => project.id);

  const { user, counts, likedProjects } = await getProjectLikeData(projectIds);

  // Calculate total likes received by this student
  const totalLikes = projectIds.reduce((total, projectId) => {
    return total + (counts[projectId] || 0);
  }, 0);

  // Build student profile
  studentProfile.innerHTML = "";

  const avatar = document.createElement("div");
  avatar.className = "student-showcase-avatar";

  if (student.avatar_url) {
    const avatarImage = document.createElement("img");

    avatarImage.src = student.avatar_url;
    avatarImage.alt = `${displayName}'s profile picture`;

    avatarImage.onerror = () => {
      avatar.textContent = displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");
    };

    avatar.appendChild(avatarImage);
  } else {
    avatar.textContent = displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("");
  }

  const name = document.createElement("h1");
  name.textContent = displayName;

  const username = document.createElement("p");
  username.textContent = `@${student.username}`;

  const level = document.createElement("span");
  level.textContent = student.level || "Student";

  const stats = document.createElement("div");
  stats.className = "student-showcase-stats";

  const projectStat = document.createElement("div");
  projectStat.className = "student-stat";
  projectStat.innerHTML = `
  <strong>${projects.length}</strong>
  <span>Projects</span>
`;

  const likesStat = document.createElement("div");
  likesStat.className = "student-stat";
  likesStat.innerHTML = `
  <strong>${totalLikes}</strong>
  <span>Total Likes</span>
`;

  stats.appendChild(projectStat);
  stats.appendChild(likesStat);

  studentProfile.appendChild(avatar);
  studentProfile.appendChild(name);
  studentProfile.appendChild(username);
  studentProfile.appendChild(level);
  studentProfile.appendChild(stats);

  projectStatus.textContent = `${projects.length} approved ${
    projects.length === 1 ? "project" : "projects"
  }`;

  // Display projects using existing project cards
  projectList.innerHTML = "";

  projects.forEach((project) => {
    const card = createProjectCard(project, counts, user, likedProjects);

    projectList.appendChild(card);
  });
}

loadStudentProjects();
