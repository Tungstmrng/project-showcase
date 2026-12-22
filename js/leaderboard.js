async function loadLeaderboard() {
  const status = document.getElementById("leaderboardStatus");
  const container = document.getElementById("leaderboardContainer");

  if (!container) return;

  container.innerHTML = "";

  if (status) status.textContent = "Loading leaderboard...";

  // Get projects from closed periods only.
  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      `
      id,
      user_id,
      level,
      competition_months:competition_months!projects_competition_month_id_fkey!inner (
        id,
        competition_id,
        month_number,
        status,
        competitions (
          name
        )
      ),
      project_likes (
        id
      )
    `,
    )
    .eq("competition_months.status", "closed")
    .eq("is_archived", false);

  if (error) {
    console.error("Projects loading error:", error);
    if (status) status.textContent = "Failed to load projects.";
    return;
  }

  if (!projects || projects.length === 0) {
    if (status) status.textContent = "No leaderboard data available yet.";
    return;
  }

  // Get unique student IDs.
  const studentIds = [
    ...new Set(projects.map((project) => project.user_id).filter(Boolean)),
  ];

  // Retrieve student profiles.
  const { data: profiles, error: profileError } = await supabaseClient
    .from("profiles")
    .select("user_id, username, full_name, level, avatar_url")
    .in("user_id", studentIds);

  if (profileError) {
    console.error("Profile loading error:", profileError);
    if (status) status.textContent = "Failed to load student profiles.";
    return;
  }

  const profileMap = {};

  (profiles || []).forEach((profile) => {
    profileMap[profile.user_id] = profile;
  });

  // Group student scores by program.
  const programScores = {};

  projects.forEach((project) => {
    const profile = profileMap[project.user_id];
    const period = project.competition_months;

    if (!profile || !period) return;

    const competitionId = period.competition_id;
    const programName = period.competitions?.name || "Unnamed Program";

    if (!programScores[competitionId]) {
      programScores[competitionId] = {
        name: programName,
        students: {},
      };
    }

    const studentId = profile.user_id;
    const students = programScores[competitionId].students;

    if (!students[studentId]) {
      students[studentId] = {
        userId: studentId,
        username: profile.username,
        fullName: profile.full_name,
        level: profile.level,
        avatarUrl: profile.avatar_url,
        totalProjects: 0,
        totalLikes: 0,
      };
    }

    students[studentId].totalProjects += 1;
    students[studentId].totalLikes += project.project_likes?.length || 0;
  });

  const levels = ["SD Beginner", "SD Advanced", "SMP", "SMA"];

  if (status) status.textContent = "";

  // Render each program separately.
  Object.values(programScores).forEach((program) => {
    const programSection = document.createElement("section");
    programSection.className = "leaderboard-section";

    const programHeading = document.createElement("h2");
    programHeading.textContent = program.name;

    const programDescription = document.createElement("p");
    programDescription.textContent =
      "Student rankings based on completed periods in this program.";

    programSection.append(programHeading, programDescription);

    // Render each education level within the program.
    levels.forEach((level) => {
      const levelStudents = Object.values(program.students)
        .filter((student) => student.level === level)
        .sort(
          (a, b) =>
            b.totalLikes - a.totalLikes ||
            b.totalProjects - a.totalProjects ||
            (a.fullName || a.username).localeCompare(b.fullName || b.username),
        )
        .slice(0, 3);

      const levelSection = document.createElement("section");
      levelSection.className = "leaderboard-level-section";

      const levelHeading = document.createElement("h3");
      levelHeading.textContent = level;

      levelSection.appendChild(levelHeading);

      if (levelStudents.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "leaderboard-empty-state";

        const emptyTitle = document.createElement("h3");
        emptyTitle.textContent = "No rankings yet";

        const emptyDescription = document.createElement("p");
        emptyDescription.textContent =
          "Student rankings will appear here once projects receive likes.";

        emptyState.append(emptyTitle, emptyDescription);
        levelSection.appendChild(emptyState);
      } else {
        const podium = document.createElement("div");
        podium.className = "leaderboard-podium";

        // Display order: 2nd, 1st, 3rd.
        const podiumOrder = [1, 0, 2];

        podiumOrder.forEach((studentIndex) => {
          const student = levelStudents[studentIndex];

          if (!student) return;

          const rank = studentIndex + 1;
          const displayName = student.fullName || student.username;

          const card = document.createElement("div");
          card.className = `podium-card podium-rank-${rank}`;

          card.style.cursor = "pointer";
          card.setAttribute("role", "link");
          card.setAttribute("tabindex", "0");
          card.setAttribute("aria-label", `View ${displayName}'s projects`);

          const openStudentProjects = () => {
            window.location.href = `student_projects.html?id=${encodeURIComponent(student.userId)}`;
          };

          card.addEventListener("click", openStudentProjects);

          card.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openStudentProjects();
            }
          });

          const medal = document.createElement("div");
          medal.className = "podium-medal";
          medal.textContent = rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉";

          const rankLabel = document.createElement("span");
          rankLabel.className = "podium-rank-label";
          rankLabel.textContent = `#${rank}`;

          const avatar = document.createElement("div");
          avatar.className = "podium-avatar";

          if (student.avatarUrl) {
            const avatarImage = document.createElement("img");

            avatarImage.src = student.avatarUrl;
            avatarImage.alt = `${displayName}'s profile picture`;

            avatarImage.onerror = () => {
              avatar.textContent = displayName
                .split(" ")
                .filter((word) => word.length > 0)
                .slice(0, 2)
                .map((word) => word[0].toUpperCase())
                .join("");
            };

            avatar.appendChild(avatarImage);
          } else {
            avatar.textContent = displayName
              .split(" ")
              .filter((word) => word.length > 0)
              .slice(0, 2)
              .map((word) => word[0].toUpperCase())
              .join("");
          }

          const name = document.createElement("h3");
          name.textContent = displayName;

          const username = document.createElement("p");
          username.className = "podium-username";
          username.textContent = `@${student.username}`;

          const likes = document.createElement("strong");
          likes.className = "podium-likes";
          likes.textContent = `${student.totalLikes} likes`;

          const projectCount = document.createElement("span");
          projectCount.className = "podium-projects";
          projectCount.textContent = `${student.totalProjects} ${
            student.totalProjects === 1 ? "project" : "projects"
          }`;

          card.append(
            medal,
            rankLabel,
            avatar,
            name,
            username,
            likes,
            projectCount,
          );

          podium.appendChild(card);
        });

        levelSection.appendChild(podium);
      }

      programSection.appendChild(levelSection);
    });

    container.appendChild(programSection);
  });
}

loadLeaderboard();
