async function loadLeaderboard() {
  const status = document.getElementById("leaderboardStatus");
  const container = document.getElementById("leaderboardContainer");

  if (!container) return;

  container.innerHTML = "";

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
    id,
    user_id,
    level,
    competition_months:competition_months!projects_competition_month_id_fkey!inner (
      status
    ),
    project_likes (
      id
    )
  `,
    )
    .eq("competition_months.status", "closed");

  if (error) {
    console.error("Projects loading error:", error);

    if (status) {
      status.textContent = "Failed to load projects.";
    }

    return;
  }

  if (!projects || projects.length === 0) {
    if (status) {
      status.textContent = "No leaderboard data available yet.";
    }

    return;
  }

  // Get unique student IDs
  const studentIds = [
    ...new Set(projects.map((project) => project.user_id).filter(Boolean)),
  ];

  // Retrieve student profiles separately
  const { data: profiles, error: profileError } = await supabaseClient
    .from("profiles")
    .select("user_id, username, full_name, level")
    .in("user_id", studentIds);

  if (profileError) {
    console.error("Profile loading error:", profileError);

    if (status) {
      status.textContent = "Failed to load student profiles.";
    }

    return;
  }

  // Create a profile lookup
  const profileMap = {};

  profiles.forEach((profile) => {
    profileMap[profile.user_id] = profile;
  });

  // Calculate each student's total likes and projects
  const studentScores = {};

  projects.forEach((project) => {
    const profile = profileMap[project.user_id];

    if (!profile) return;

    const studentId = profile.user_id;

    if (!studentScores[studentId]) {
      studentScores[studentId] = {
        userId: studentId,
        username: profile.username,
        fullName: profile.full_name,
        level: profile.level,
        totalProjects: 0,
        totalLikes: 0,
      };
    }

    studentScores[studentId].totalProjects += 1;

    studentScores[studentId].totalLikes += project.project_likes?.length || 0;
  });

  const levels = ["SD Beginner", "SD Advanced", "SMP", "SMA"];

  if (status) status.textContent = "";

  levels.forEach((level) => {
    const levelStudents = Object.values(studentScores)
      .filter((student) => student.level === level)
      .sort((a, b) => {
        return (
          b.totalLikes - a.totalLikes ||
          b.totalProjects - a.totalProjects ||
          a.fullName.localeCompare(b.fullName)
        );
      })
      .slice(0, 3);

    const section = document.createElement("section");
    section.className = "leaderboard-section";

    const heading = document.createElement("h2");
    heading.textContent = level;

    section.appendChild(heading);

    if (levelStudents.length === 0) {
      const emptyState = document.createElement("div");
      emptyState.className = "leaderboard-empty-state";

      const emptyIcon = document.createElement("div");
      emptyIcon.className = "empty-state-icon";
      emptyIcon.textContent = "🏆";

      const emptyTitle = document.createElement("h3");
      emptyTitle.textContent = "No rankings yet";

      const emptyDescription = document.createElement("p");
      emptyDescription.textContent =
        "Student rankings will appear here once approved projects from completed submission periods receive likes.";

      emptyState.appendChild(emptyIcon);
      emptyState.appendChild(emptyTitle);
      emptyState.appendChild(emptyDescription);

      section.appendChild(emptyState);
    } else {
      const podium = document.createElement("div");
      podium.className = "leaderboard-podium";

      // Arrange the podium visually: 2nd, 1st, 3rd
      const podiumOrder = [1, 0, 2];

      podiumOrder.forEach((studentIndex) => {
        const student = levelStudents[studentIndex];

        if (!student) return;

        const rank = studentIndex + 1;

        const card = document.createElement("div");
        card.className = `podium-card podium-rank-${rank}`;

        const medal = document.createElement("div");
        medal.className = "podium-medal";

        if (rank === 1) medal.textContent = "🥇";
        else if (rank === 2) medal.textContent = "🥈";
        else medal.textContent = "🥉";

        const rankLabel = document.createElement("span");
        rankLabel.className = "podium-rank-label";
        rankLabel.textContent = `#${rank}`;

        const avatar = document.createElement("div");
        avatar.className = "podium-avatar";

        const displayName = student.fullName || student.username;

        card.style.cursor = "pointer";
        card.setAttribute("role", "link");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `View ${displayName}'s projects`);

        card.addEventListener("click", () => {
          window.location.href = `student_projects.html?id=${encodeURIComponent(student.userId)}`;
        });

        card.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            window.location.href = `student_projects.html?id=${encodeURIComponent(student.userId)}`;
          }
        });

        const initials = displayName
          .split(" ")
          .filter((word) => word.length > 0)
          .slice(0, 2)
          .map((word) => word[0].toUpperCase())
          .join("");

        avatar.textContent = initials;

        // Student name
        const name = document.createElement("h3");
        name.textContent = displayName;

        const username = document.createElement("p");
        username.className = "podium-username";
        username.textContent = `@${student.username}`;

        const likes = document.createElement("strong");
        likes.className = "podium-likes";
        likes.textContent = `${student.totalLikes} likes`;

        const projects = document.createElement("span");
        projects.className = "podium-projects";
        projects.textContent = `${student.totalProjects} ${
          student.totalProjects === 1 ? "project" : "projects"
        }`;

        card.appendChild(medal);
        card.appendChild(rankLabel);
        card.appendChild(avatar);
        card.appendChild(name);
        card.appendChild(username);
        card.appendChild(likes);
        card.appendChild(projects);

        podium.appendChild(card);
      });

      section.appendChild(podium);
    }

    container.appendChild(section);
  });
}

loadLeaderboard();
