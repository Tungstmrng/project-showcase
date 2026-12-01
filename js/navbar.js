const navbarContainer = document.getElementById("siteNavbar");

async function loadNavbar() {
  if (!navbarContainer) return;

  // Root path differs between index.html and pages inside html/
  const basePath = document.body.dataset.basePath || "";

  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error) {
    console.error("Navbar authentication error:", error);
  }

  let isAdmin = false;

  if (user) {
    const { data: admin, error: adminError } = await supabaseClient
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Admin check error:", adminError);
    }

    isAdmin = !!admin;
  }

  let links = `
        <a href="${basePath}index.html">Home</a>
        <a href="${basePath}html/top_project.html">Top Project</a>
    `;

  if (user) {
    links += `
            <a href="${basePath}html/my_projects.html">My Projects</a>
            <a href="${basePath}html/add_project.html">Add</a>
        `;

    if (isAdmin) {
      links += `
                <a href="${basePath}html/admin_dashboard.html">Admin</a>
            `;
    }

    links += `
            <a href="#" id="navbarLogout">Logout</a>
        `;
  } else {
    links += `
            <a href="${basePath}html/login.html">Login</a>
            <a href="${basePath}html/register.html">Register</a>
        `;
  }

  navbarContainer.innerHTML = `
        <div class="heading">
            <div class="title">
                <a href="${basePath}index.html">Gallery</a>
            </div>

            <nav class="navbar">
                ${links}
            </nav>
        </div>
    `;

  // Highlight the current page
  const currentPage = window.location.pathname.split("/").pop();

  navbarContainer.querySelectorAll("a").forEach((link) => {
    const linkPage = link.getAttribute("href").split("/").pop();

    if (linkPage === currentPage) {
      link.classList.add("active");
    }
  });

  // Give the logout link its own styling
  const logoutLink = navbarContainer.querySelector("#navbarLogout");

  if (logoutLink) {
    logoutLink.classList.add("logout");
  }

  const logoutButton = document.getElementById("navbarLogout");

  if (logoutButton) {
    logoutButton.addEventListener("click", async (event) => {
      event.preventDefault();

      const { error } = await supabaseClient.auth.signOut();

      if (error) {
        console.error(error);
        alert("Failed to log out.");
        return;
      }

      window.location.href = `${basePath}html/login.html`;
    });
  }
}

loadNavbar();
