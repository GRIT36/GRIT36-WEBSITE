(function () {
  const el = (tag, text, cls) => { const node = document.createElement(tag); if (text) node.textContent = text; if (cls) node.className = cls; return node; };
  const button = (text, fn) => { const b = el("button", text, "button button-quiet"); b.type = "button"; b.onclick = fn; return b; };
  const session = () => sessionStorage.getItem("grit36_blog_session") || "";
  async function authorized(action, values) {
    const pin = await new Promise(resolve => {
      const dialog = el("dialog", "", "pin-dialog"), form = el("form"), label = el("label", "4-digit PIN"), input = el("input");
      input.type = "password"; input.inputMode = "numeric"; input.pattern = "[0-9]{4}"; input.maxLength = 4; input.required = true; input.autocomplete = "current-password";
      label.appendChild(input);
      const submit = el("button", "Verify and save", "button"); submit.type = "submit";
      const cancel = button("Cancel", () => dialog.close());
      form.append(label, submit, cancel); dialog.appendChild(form); document.body.appendChild(dialog);
      dialog.addEventListener("close", () => { const value = dialog.returnValue === "verified" ? input.value : null; dialog.remove(); resolve(value); }, { once: true });
      form.onsubmit = event => { event.preventDefault(); dialog.close("verified"); };
      dialog.showModal(); input.focus();
    });
    if (pin === null) return null;
    const auth = await Blog.api("unlock", { pin });
    return Blog.api(action, values, auth.session);
  }
  function editForm(parent, fields, save) {
    if (parent.querySelector(".discussion-edit")) return;
    const form = el("form", "", "discussion-edit"), inputs = {};
    for (const [key, value, max, multiline] of fields) {
      const label = el("label", key), input = el(multiline ? "textarea" : "input");
      input.value = value || ""; input.maxLength = max; if (multiline) input.required = true;
      label.appendChild(input); form.appendChild(label); inputs[key] = input;
    }
    const status = el("p", "", "status"), submit = el("button", "Save changes", "button"); submit.type = "submit";
    form.append(submit, button("Cancel", () => form.remove()), status);
    form.onsubmit = async event => {
      event.preventDefault(); submit.disabled = true;
      try { const values = Object.fromEntries(Object.entries(inputs).map(([k,v]) => [k,v.value])); if (await save(values)) form.remove(); }
      catch (error) { Blog.setStatus(status, error.message, "error"); }
      finally { submit.disabled = false; }
    };
    parent.appendChild(form);
  }
  function attach(article, post, privateView) {
    const privatePost = post.is_public === false;
    async function editAuthorized(action, values) {
      if (privatePost && privateView && session()) return Blog.api(action, values, session());
      return authorized(action, values);
    }
    const actions = el("div", "", "discussion-actions");
    actions.appendChild(button("Edit post", () => editForm(actions, [["title",post.title,250,false],["category",post.category,80,false],["content",post.content,120000,true]], async values => {
      const data = await editAuthorized("edit_post", { id: post.id, ...values }); if (!data) return false;
      Object.assign(post, data.post); const content = article.querySelector(".post-content"); content.textContent = post.content;
      let title = article.querySelector("h2"); if (!title && post.title) { title = el("h2"); article.insertBefore(title, content); } if (title) { title.textContent = post.title || ""; title.hidden = !post.title; }
      let meta = article.querySelector(".post-meta"); meta.querySelectorAll(".category-chip, .edited-time").forEach(n => n.remove());
      if (post.category) meta.appendChild(el("span", post.category, "category-chip"));
      if (post.updated_at) meta.appendChild(el("span", "Edited " + Blog.formatDate(post.updated_at), "edited-time"));
      return true;
    })));
    article.appendChild(actions);
    const section = el("section", "", "discussion"), list = el("div", "", "comment-list"), status = el("p", "", "status");
    const toggle = button("Comments", async () => {
      if (!body.hidden) { body.hidden = true; return; }
      body.hidden = false; await load();
    });
    const body = el("div"); body.hidden = true;
    async function load() {
      Blog.setStatus(status, "Loading comments…");
      try {
        const data = await Blog.api(privateView ? "private_comments" : "public_comments", { post_id: post.id }, privateView ? session() : "");
        list.replaceChildren(); (data.comments || []).forEach(renderComment);
        Blog.setStatus(status, data.comments?.length ? "" : "No comments yet.");
      } catch (error) { Blog.setStatus(status, error.message, "error"); }
    }
    function renderComment(comment) {
      const card = el("article", "", "comment-card"), meta = el("div", "", "post-meta");
      meta.append(el("strong", comment.author_name), el("span", "Published " + Blog.formatDate(comment.published_at)));
      if (comment.updated_at) meta.appendChild(el("span", "Edited " + Blog.formatDate(comment.updated_at)));
      const content = el("div", comment.content, "post-content"); card.append(meta, content);
      card.appendChild(button("Edit comment", () => editForm(card, [["author_name",comment.author_name,80,false],["content",comment.content,5000,true]], async values => {
        const data = await editAuthorized("edit_comment", { id: comment.id, ...values }); if (!data) return false;
        Object.assign(comment, data.comment); await load(); return true;
      })));
      list.appendChild(card);
    }
    const form = el("form", "", "comment-form"), nameLabel = el("label", "Name"), name = el("input"); name.maxLength = 80; name.placeholder = privateView ? "Author" : "Guest"; nameLabel.appendChild(name);
    const label = el("label", "Comment"), input = el("textarea"); input.required = true; input.maxLength = 5000; input.rows = 3; label.appendChild(input);
    const submit = el("button", "Add comment", "button"); submit.type = "submit";
    form.append(nameLabel, label, submit);
    form.onsubmit = async event => {
      event.preventDefault(); submit.disabled = true;
      try {
        await Blog.api(privateView && !post.is_public ? "create_private_comment" : "create_comment", { post_id: post.id, author_name: name.value || "Guest", content: input.value }, privateView ? session() : "");
        input.value = ""; await load();
      } catch (error) { Blog.setStatus(status, error.message, "error"); }
      finally { submit.disabled = false; }
    };
    body.append(list, status, form); section.append(toggle, body); article.appendChild(section);
  }
  window.BlogDiscussion = { attach };
}());
