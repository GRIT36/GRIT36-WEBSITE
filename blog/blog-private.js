(function () {
  const key = "grit36_blog_session", form = document.getElementById("unlockForm"), pin = document.getElementById("privatePin");
  const status = document.getElementById("privateStatus"), tools = document.getElementById("privateTools"), feed = document.getElementById("privateFeed");
  const category = document.getElementById("privateCategory"), search = document.getElementById("privateSearch"), button = document.getElementById("unlockButton");
  let allPosts = [];
  function display() {
    const q = search.value.trim().toLocaleLowerCase(), selected = category.value;
    const result = allPosts.filter(post => (!selected || post.category === selected) && (!q || `${post.title || ""}\n${post.category || ""}\n${post.content}`.toLocaleLowerCase().includes(q)));
    Blog.renderPosts(feed, result, true); Blog.setStatus(status, `${result.length} of ${allPosts.length} posts shown.`);
  }
  async function loadAll(token) {
    const posts = []; const pageSize = 100; let offset = 0;
    while (true) { const data = await Blog.api("private_posts", { offset, limit: pageSize }, token); const page = Array.isArray(data.posts) ? data.posts : []; posts.push(...page); offset += page.length; if (page.length < pageSize) return posts; }
  }
  async function unlock(token) {
    const posts = await loadAll(token); allPosts = posts; sessionStorage.setItem(key, token); form.hidden = true; tools.hidden = false;
    Blog.populateCategories(category, posts); display();
  }
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    button.disabled = true; Blog.setStatus(status, "Checking the PIN…");
    try { const data = await Blog.api("unlock", { pin: pin.value }); pin.value = ""; await unlock(data.session); }
    catch (error) { Blog.setStatus(status, error.message, "error"); }
    finally { button.disabled = false; }
  });
  search.addEventListener("input", display); category.addEventListener("change", display);
  document.getElementById("lockArchive").addEventListener("click", () => { sessionStorage.removeItem(key); allPosts = []; feed.replaceChildren(); tools.hidden = true; form.hidden = false; Blog.setStatus(status, "Archive locked."); });
  document.getElementById("exportPosts").addEventListener("click", () => {
    const file = new Blob([JSON.stringify(allPosts, null, 2)], { type: "application/json" }), url = URL.createObjectURL(file), link = document.createElement("a");
    link.href = url; link.download = `grit36-blog-export-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
  });
  const existing = sessionStorage.getItem(key);
  if (existing) { button.disabled = true; Blog.setStatus(status, "Restoring this tab’s private session…"); unlock(existing).catch(error => { sessionStorage.removeItem(key); Blog.setStatus(status, error.message, "error"); }).finally(() => { button.disabled = false; }); }
}());
