(function () {
  const form = document.getElementById("postForm"), status = document.getElementById("postStatus"), button = document.getElementById("publishButton"), date = document.getElementById("publishedAt");
  const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  date.value = localNow();
  form.addEventListener("submit", async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    button.disabled = true; Blog.setStatus(status, "Checking the PIN…");
    try {
      const unlocked = await Blog.api("unlock", { pin: document.getElementById("adminPin").value });
      const values = new FormData(form);
      const data = await Blog.api("create_post", {
        title: String(values.get("title") || "").trim() || null, content: String(values.get("content") || "").trim(),
        category: String(values.get("category") || "").trim() || null, is_public: values.get("is_public") === "true",
        published_at: new Date(String(values.get("published_at"))).toISOString()
      }, unlocked.session);
      Blog.setStatus(status, data.post?.is_public ? "Published. It is now in the public feed." : "Saved to the private archive.", "success");
      form.reset(); date.value = localNow(); document.querySelector('input[name="is_public"][value="true"]').checked = true;
    } catch (error) { Blog.setStatus(status, error.message, "error"); }
    finally { button.disabled = false; }
  });
}());
