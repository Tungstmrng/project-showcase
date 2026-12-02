async function getProjectLikeData(projectIds) {
  const {
    data: { user },
  } = await supabaseClient.auth.getUser();

  const counts = {};
  const likedProjects = new Set();

  if (!projectIds || projectIds.length === 0) {
    return { user, counts, likedProjects };
  }

  const { data: likes, error } = await supabaseClient
    .from("project_likes")
    .select("project_id, user_id")
    .in("project_id", projectIds);

  if (error) {
    console.error("Failed to load project likes:", error);
    return { user, counts, likedProjects };
  }

  likes.forEach((like) => {
    counts[like.project_id] = (counts[like.project_id] || 0) + 1;

    if (user && like.user_id === user.id) {
      likedProjects.add(like.project_id);
    }
  });

  return { user, counts, likedProjects };
}

function createProjectLikeButton(projectId, count, user, likedProjects) {
  const button = document.createElement("button");

  button.className = "project-like-button";

  let liked = likedProjects.has(projectId);

  function updateButton() {
    button.textContent = `${liked ? "♥" : "♡"} ${count} Likes`;
    button.classList.toggle("liked", liked);
    button.setAttribute("aria-pressed", liked);
  }

  updateButton();

  button.addEventListener("click", async () => {
    if (!user) {
      alert("Please log in to like this project.");
      return;
    }

    button.disabled = true;

    let result;

    if (liked) {
      result = await supabaseClient
        .from("project_likes")
        .delete()
        .eq("project_id", projectId)
        .eq("user_id", user.id);
    } else {
      result = await supabaseClient.from("project_likes").insert({
        project_id: projectId,
        user_id: user.id,
      });
    }

    if (result.error) {
      console.error("Like action failed:", result.error);
      alert("Unable to update your like. Please try again.");
    } else {
      liked = !liked;
      count += liked ? 1 : -1;
      updateButton();
    }

    button.disabled = false;
  });

  return button;
}
