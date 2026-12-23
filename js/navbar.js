const navbarContainer = document.getElementById("siteNavbar");

async function loadNavbar() {
  if (!navbarContainer) return;

  const basePath = document.body.dataset.basePath || "";

  let user = null;

  const {
    data: { user: authenticatedUser },
    error,
  } = await supabaseClient.auth.getUser();

  if (error) {
    // Missing session is normal for logged-out visitors.
    if (error.name !== "AuthSessionMissingError") {
      console.error("Navbar authentication error:", error);
    }
  } else {
    user = authenticatedUser;
  }

  let isAdmin = false;
  let isStaff = false;

  // Check administrator access
  if (user) {
    const { data: staff, error: staffError } = await supabaseClient
      .from("admin_users")
      .select("user_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (staffError) {
      console.error("Staff check error:", staffError);
    }

    isAdmin = staff?.role === "admin";
    isStaff = ["admin", "teacher"].includes(staff?.role);
  }

  // Public navigation
  let links = `
        <a href="${basePath}index.html">Home</a>
        <a href="${basePath}html/top_project.html">Top Projects</a>
        <a href="${basePath}html/leaderboard.html">Leaderboard</a>
    `;

  // Logged-in navigation
  if (user) {
    links += `
        <a href="${basePath}html/student_projects.html">My Projects</a>
    `;

    if (isStaff) {
      links += `
            <a href="${basePath}html/admin_dashboard.html" class="admin-nav-link">
                Admin Dashboard
            </a>
        `;
    } else {
      links += `
        <a href="${basePath}html/project_submission.html">
            Project Submission
        </a>

        <a href="${basePath}html/add_project.html">
            Add Project
        </a>
    `;
    }

    links += `
    <div class="navbar-account">
        <button
            type="button"
            class="account-dropdown-toggle"
            id="accountDropdownToggle"
            aria-expanded="false"
        >
            Account
            <span class="dropdown-arrow">▾</span>
        </button>

        <div class="account-dropdown-menu" id="accountDropdownMenu">
            <a href="${basePath}html/edit_profile.html">
                My Profile
            </a>

            <a href="#" id="navbarLogout">
                Logout
            </a>
        </div>
    </div>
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
            <a href="${basePath}index.html">Creations</a>
        </div>

        <button class="mobile-menu-toggle" id="mobileMenuToggle"
            type="button" aria-label="Toggle navigation"
            aria-expanded="false">
            <span></span>
            <span></span>
            <span></span>
        </button>

        <nav class="navbar" id="mainNavbar">
            ${links}
        </nav>
    </div>
  `;

  const mobileMenuToggle = document.getElementById("mobileMenuToggle");
  const mainNavbar = document.getElementById("mainNavbar");

  if (mobileMenuToggle && mainNavbar) {
    mobileMenuToggle.onclick = function () {
      console.log("Hamburger clicked!");

      mainNavbar.classList.toggle("mobile-menu-open");

      const isOpen = mainNavbar.classList.contains("mobile-menu-open");

      mobileMenuToggle.setAttribute("aria-expanded", isOpen);
    };
  }

  // Highlight current page
  const currentPage = window.location.pathname.split("/").pop();

  navbarContainer.querySelectorAll("a").forEach((link) => {
    const linkPage = link.getAttribute("href").split("/").pop();

    if (linkPage === currentPage && link.id !== "navbarLogout") {
      link.classList.add("active");
    }
  });

  // Style administrator navigation
  const adminLink = navbarContainer.querySelector(".admin-nav-link");

  if (adminLink) {
    adminLink.classList.add("admin-link");
  }

  // Logout functionality

  const accountToggle = document.getElementById("accountDropdownToggle");
  const accountMenu = document.getElementById("accountDropdownMenu");

  if (accountToggle && accountMenu) {
    accountToggle.addEventListener("click", (event) => {
      event.stopPropagation();

      const isOpen = accountMenu.classList.toggle("show");

      accountToggle.setAttribute("aria-expanded", isOpen);
    });

    // Close dropdown when clicking outside
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".navbar-account")) {
        accountMenu.classList.remove("show");
        accountToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // ==========================================
  // LOGOUT FUNCTIONALITY
  // ==========================================

  const logoutButton = document.getElementById("navbarLogout");

  if (logoutButton) {
    logoutButton.addEventListener("click", async (event) => {
      event.preventDefault();

      const { error } = await supabaseClient.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
        alert("Failed to log out.");
        return;
      }

      window.location.href = `${basePath}html/login.html`;
    });
  }
}

loadNavbar();
