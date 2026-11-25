import {
  getJson,
  postJson,
  redirectIfProfileIncomplete,
} from "./api.js";

export function applyNavSession(user, options = {}) {
  const {
    isAuthPage = false,
    onLogout = null,
  } = options;

  const adminItem = document.querySelector("[data-nav-admin]");
  if (adminItem) {
    adminItem.hidden = !(user && user.role === "admin");
  }

  const actionsEl = document.querySelector("#nav-actions");
  if (!actionsEl) {
    return;
  }

  actionsEl.replaceChildren();

  if (user && user.username) {
    const accountLink = document.createElement("a");
    accountLink.className = "nav__link";
    accountLink.href = "./index.html";
    accountLink.textContent = `@${user.username}`;
    if (isAuthPage) {
      accountLink.setAttribute("aria-current", "page");
    }

    const logoutBtn = document.createElement("button");
    logoutBtn.className = "btn btn--secondary";
    logoutBtn.type = "button";
    logoutBtn.textContent = "Log out";
    logoutBtn.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      try {
        if (onLogout) {
          await onLogout();
          return;
        }
        await postJson("/api/auth/logout", {});
        window.location.assign("./index.html");
      } catch {
        window.location.reload();
      } finally {
        logoutBtn.disabled = false;
      }
    });

    actionsEl.append(accountLink, logoutBtn);
    return;
  }

  if (isAuthPage) {
    const browseLink = document.createElement("a");
    browseLink.className = "btn btn--secondary";
    browseLink.href = "./posts.html";
    browseLink.textContent = "Browse reviews";
    actionsEl.append(browseLink);
    return;
  }

  const loginLink = document.createElement("a");
  loginLink.className = "nav__link";
  loginLink.href = "./index.html";
  loginLink.textContent = "Log in";

  const signupLink = document.createElement("a");
  signupLink.className = "btn btn--primary";
  signupLink.href = "./index.html#signup";
  signupLink.textContent = "Create account";

  actionsEl.append(loginLink, signupLink);
}

export async function syncNavSession(options = {}) {
  try {
    const res = await getJson("/api/auth/me");
    const user = res?.user || null;
    if (user && redirectIfProfileIncomplete(user)) {
      return { redirected: true, user: null };
    }
    applyNavSession(user, options);
    return { redirected: false, user };
  } catch {
    applyNavSession(null, options);
    return { redirected: false, user: null };
  }
}
