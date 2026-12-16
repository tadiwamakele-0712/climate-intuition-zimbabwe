(() => {
  const REPO = "tadiwamakele-0712/climate-intuition-zimbabwe";
  const BRANCH = "main";
  const NEWS_PATH = "content/news.json";
  const SITE_PATH = "content/site.json";
  const TOKEN_KEY = "ciz-cms-token";

  const authPanel = document.querySelector("#auth-panel");
  const editor = document.querySelector("#editor");
  const tokenInput = document.querySelector("#token");
  const authStatus = document.querySelector("#auth-status");
  const publishStatus = document.querySelector("#publish-status");
  const newsEditor = document.querySelector("#news-editor");

  let newsItems = [];
  let siteData = {};
  let newsSha = "";
  let siteSha = "";

  const setStatus = (el, message, isError = false) => {
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("error", Boolean(isError));
  };

  const getToken = () => sessionStorage.getItem(TOKEN_KEY) || "";

  const api = async (path, options = {}) => {
    const token = getToken();
    const response = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.message || `GitHub error (${response.status})`);
    }

    return response.json();
  };

  const decodeContent = (file) => {
    const decoded = atob(file.content.replace(/\n/g, ""));
    return JSON.parse(decoded);
  };

  const encodeContent = (data) =>
    btoa(unescape(encodeURIComponent(`${JSON.stringify(data, null, 2)}\n`)));

  const renderNewsEditor = () => {
    if (!newsItems.length) {
      newsEditor.innerHTML = "<p class=\"help\">No news items yet. Click “Add news item”.</p>";
      return;
    }

    newsEditor.innerHTML = newsItems
      .map(
        (item, index) => `
          <article class="news-card" data-index="${index}">
            <div class="news-card-top">
              <strong>Item ${index + 1}</strong>
              <button type="button" class="btn btn-small btn-danger" data-remove="${index}">Remove</button>
            </div>
            <label>Date</label>
            <input type="date" data-field="date" data-index="${index}" value="${item.date || ""}" />
            <label>Title</label>
            <input type="text" data-field="title" data-index="${index}" value="${(item.title || "").replace(/"/g, "&quot;")}" />
            <label>Summary</label>
            <textarea data-field="summary" data-index="${index}">${item.summary || ""}</textarea>
          </article>
        `
      )
      .join("");
  };

  const collectFromForm = () => {
    newsEditor.querySelectorAll("[data-field]").forEach((input) => {
      const index = Number(input.getAttribute("data-index"));
      const field = input.getAttribute("data-field");
      if (!newsItems[index]) return;
      newsItems[index][field] = input.value.trim();
    });

    siteData = {
      organisation: document.querySelector("#organisation").value.trim(),
      phone: document.querySelector("#phone").value.trim(),
      phone_display: document.querySelector("#phone_display").value.trim(),
      address: document.querySelector("#address").value.trim(),
      focus: document.querySelector("#focus").value.trim(),
      whatsapp: document.querySelector("#whatsapp").value.trim(),
    };
  };

  const fillSiteForm = () => {
    document.querySelector("#organisation").value = siteData.organisation || "";
    document.querySelector("#phone").value = siteData.phone || "";
    document.querySelector("#phone_display").value = siteData.phone_display || "";
    document.querySelector("#address").value = siteData.address || "";
    document.querySelector("#focus").value = siteData.focus || "";
    document.querySelector("#whatsapp").value = siteData.whatsapp || "";
  };

  const loadContent = async () => {
    const [newsFile, siteFile] = await Promise.all([
      api(`/repos/${REPO}/contents/${NEWS_PATH}?ref=${BRANCH}`),
      api(`/repos/${REPO}/contents/${SITE_PATH}?ref=${BRANCH}`),
    ]);

    const newsData = decodeContent(newsFile);
    siteData = decodeContent(siteFile);
    newsItems = Array.isArray(newsData.items) ? newsData.items : [];
    newsSha = newsFile.sha;
    siteSha = siteFile.sha;

    fillSiteForm();
    renderNewsEditor();
  };

  const showEditor = async () => {
    setStatus(authStatus, "Checking access…");
    await api(`/repos/${REPO}`);
    await loadContent();
    authPanel.classList.add("hidden");
    editor.classList.remove("hidden");
    setStatus(authStatus, "");
    setStatus(publishStatus, "Content loaded. Make your edits, then publish.");
  };

  document.querySelector("#login-btn").addEventListener("click", async () => {
    const token = tokenInput.value.trim();
    if (!token) {
      setStatus(authStatus, "Paste your GitHub token first.", true);
      return;
    }

    sessionStorage.setItem(TOKEN_KEY, token);
    try {
      await showEditor();
    } catch (error) {
      sessionStorage.removeItem(TOKEN_KEY);
      setStatus(authStatus, error.message || "Could not sign in.", true);
    }
  });

  document.querySelector("#logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    editor.classList.add("hidden");
    authPanel.classList.remove("hidden");
    tokenInput.value = "";
    setStatus(authStatus, "Signed out.");
    setStatus(publishStatus, "");
  });

  document.querySelector("#add-news").addEventListener("click", () => {
    collectFromForm();
    const today = new Date().toISOString().slice(0, 10);
    newsItems.unshift({
      date: today,
      title: "New update",
      summary: "Write your news summary here.",
    });
    renderNewsEditor();
  });

  newsEditor.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    collectFromForm();
    const index = Number(button.getAttribute("data-remove"));
    newsItems.splice(index, 1);
    renderNewsEditor();
  });

  document.querySelector("#publish-btn").addEventListener("click", async () => {
    collectFromForm();

    const invalid = newsItems.some((item) => !item.date || !item.title || !item.summary);
    if (invalid) {
      setStatus(publishStatus, "Every news item needs a date, title, and summary.", true);
      return;
    }

    if (!siteData.organisation || !siteData.phone || !siteData.address) {
      setStatus(publishStatus, "Organisation, phone, and address are required.", true);
      return;
    }

    const publishBtn = document.querySelector("#publish-btn");
    publishBtn.disabled = true;
    setStatus(publishStatus, "Publishing to GitHub…");

    try {
      const newsPayload = { items: newsItems };
      const newsResult = await api(`/repos/${REPO}/contents/${NEWS_PATH}`, {
        method: "PUT",
        body: JSON.stringify({
          message: "Update news content via CIZ Content Manager",
          content: encodeContent(newsPayload),
          sha: newsSha,
          branch: BRANCH,
        }),
      });
      newsSha = newsResult.content.sha;

      const siteResult = await api(`/repos/${REPO}/contents/${SITE_PATH}`, {
        method: "PUT",
        body: JSON.stringify({
          message: "Update site contact details via CIZ Content Manager",
          content: encodeContent(siteData),
          sha: siteSha,
          branch: BRANCH,
        }),
      });
      siteSha = siteResult.content.sha;

      setStatus(
        publishStatus,
        "Published. Vercel will refresh the live site in about a minute."
      );
    } catch (error) {
      setStatus(publishStatus, error.message || "Publish failed.", true);
    } finally {
      publishBtn.disabled = false;
    }
  });

  if (getToken()) {
    showEditor().catch(() => {
      sessionStorage.removeItem(TOKEN_KEY);
      setStatus(authStatus, "Saved token expired or is invalid. Sign in again.", true);
    });
  }
})();
