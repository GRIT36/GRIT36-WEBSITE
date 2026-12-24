(function () {
  const config = window.BLOG_CONFIG || {};
  const projectUrl = String(config.projectUrl || "").replace(/\/+$/, "");
  const publicKey = String(config.anonKey || "").trim();
  const apiUrl = projectUrl ? `${projectUrl}/functions/v1/blog-api` : "";

  async function api(action, values = {}, session = "") {
    if (!apiUrl || !publicKey || /YOUR_|REPLACE_ME/i.test(publicKey)) throw new Error("This page still needs the Supabase Project URL and public anon key in /blog/config.js.");
    const headers = { "Content-Type": "application/json", apikey: publicKey };
    if (session) headers["X-Blog-Session"] = session;
    const result = await fetch(apiUrl, { method: "POST", headers, body: JSON.stringify({ action, ...values }), cache: "no-store" });
    let data = {};
    try { data = await result.json(); } catch { /* status below */ }
    if (!result.ok || data.error) throw new Error(data.error || `Request failed (${result.status}).`);
    return data;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
  }
  function makePost(post, privateView = false) {
    const article = document.createElement("article"); article.className = "post-card";
    const meta = document.createElement("div"); meta.className = "post-meta";
    const time = document.createElement("time"); time.dateTime = post.published_at; time.textContent = "Published " + formatDate(post.published_at); meta.appendChild(time);
    if (post.updated_at) { const updated = document.createElement("span"); updated.textContent = "Edited " + formatDate(post.updated_at); meta.appendChild(updated); }
    if (post.category) { const chip = document.createElement("span"); chip.className = "category-chip"; chip.textContent = post.category; meta.appendChild(chip); }
    article.appendChild(meta);
    if (post.title) { const title = document.createElement("h2"); title.textContent = post.title; article.appendChild(title); }
    const content = document.createElement("div"); content.className = "post-content"; content.textContent = post.content; article.appendChild(content);
    if (post.is_public === false) { const label = document.createElement("span"); label.className = "private-label"; label.textContent = "Private"; article.appendChild(label); }
    if (window.BlogDiscussion) BlogDiscussion.attach(article, post, privateView);
    return article;
  }
  function renderPosts(container, posts, privateView = false) {
    container.replaceChildren(); posts.forEach(post => container.appendChild(makePost(post, privateView)));
    if (!posts.length) { const empty = document.createElement("p"); empty.className = "empty-state"; empty.textContent = "No posts found."; container.appendChild(empty); }
  }
  function setStatus(element, message, kind = "") { element.textContent = message; element.className = `status${kind ? ` ${kind}` : ""}`; }
  function populateCategories(select, posts) {
    const selected = select.value;
    const values = [...new Set(posts.map(post => String(post.category || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    select.replaceChildren(new Option("All categories", "")); values.forEach(value => select.add(new Option(value, value)));
    if (values.includes(selected)) select.value = selected;
  }
  window.Blog = { api, formatDate, renderPosts, setStatus, populateCategories };
}());
