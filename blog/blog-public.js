(function () {
  const form = document.getElementById("feedFilters"), feed = document.getElementById("postFeed"), status = document.getElementById("feedStatus");
  const category = document.getElementById("categoryFilter"), more = document.getElementById("loadMore");
  const pageSize = 100; let offset = 0, visible = [];
  async function load(reset) {
    if (reset) { offset = 0; visible = []; }
    more.disabled = true;
    try {
      const data = await Blog.api("public_posts", { query: document.getElementById("searchQuery").value.trim(), offset, limit: pageSize });
      const posts = Array.isArray(data.posts) ? data.posts : [];
      visible = reset ? posts : visible.concat(posts); offset += posts.length;
      Blog.populateCategories(category, visible);
      const filtered = category.value ? visible.filter(post => post.category === category.value) : visible;
      Blog.renderPosts(feed, filtered);
      Blog.setStatus(status, filtered.length ? `${filtered.length} public post${filtered.length === 1 ? "" : "s"}.` : "No public posts match this search.");
      more.hidden = posts.length < pageSize;
    } catch (error) { Blog.setStatus(status, error.message, "error"); more.hidden = true; }
    finally { more.disabled = false; }
  }
  form.addEventListener("submit", event => { event.preventDefault(); load(true); });
  category.addEventListener("change", () => load(true)); more.addEventListener("click", () => load(false)); load(true);
}());
