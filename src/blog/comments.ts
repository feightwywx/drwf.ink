import "@material/web/button/filled-button.js";
import "@material/web/button/text-button.js";
import "@material/web/textfield/outlined-text-field.js";
import type { MdFilledButton } from "@material/web/button/filled-button.js";
import type { MdOutlinedTextField } from "@material/web/textfield/outlined-text-field.js";

interface CommentRecord {
  id: string;
  parent_id: string | null;
  display_name: string;
  website: string | null;
  body: string;
  created: string;
}

function renderItem(template: HTMLTemplateElement, comment: CommentRecord, replyName?: string) {
  const item = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const name = item.querySelector<HTMLElement>(".comment-name")!;
  name.textContent = comment.display_name;
  if (comment.website) {
    const link = document.createElement("a");
    link.className = name.className;
    link.href = comment.website;
    link.rel = "ugc";
    link.textContent = comment.display_name;
    name.replaceWith(link);
  }
  item.querySelector(".comment-avatar")!.textContent = Array.from(comment.display_name).at(-1)!;
  const time = item.querySelector("time")!;
  time.dateTime = comment.created;
  time.textContent = new Date(comment.created).toISOString().slice(0, 10);
  item.querySelector(".comment-body")!.textContent = comment.body;
  if (replyName !== undefined) {
    const reply = item.querySelector<HTMLElement>(".comment-reply-to")!;
    reply.textContent = `回复 ${replyName}`;
    reply.hidden = false;
  }
  return item;
}

function setupComments(section: HTMLElement, signal: AbortSignal) {
  const url = `/api/blog/${encodeURIComponent(section.dataset.slug!)}/comments`;
  const template = section.querySelector("template")!;
  const form = section.querySelector("form")!;
  const body = form.querySelector<MdOutlinedTextField>(".comment-input")!;
  const submit = form.querySelector<MdFilledButton>("md-filled-button")!;
  const replyBar = form.querySelector<HTMLElement>("[data-reply-bar]")!;
  const replyLabel = form.querySelector("[data-reply-label]")!;
  const entries = section.querySelector<HTMLElement>("[data-comment-entries]")!;
  const list = section.querySelector("ol")!;
  const count = section.querySelector("[data-comment-count]")!;
  const listStatus = section.querySelector<HTMLElement>("[data-list-status]")!;
  const submitStatus = form.querySelector<HTMLElement>("[data-submit-status]")!;
  let records: CommentRecord[] = [];
  let replyTo: CommentRecord | undefined;
  let activeReplyButton: HTMLElement | undefined;

  function resetReply() {
    replyTo = undefined;
    activeReplyButton?.removeAttribute("hidden");
    activeReplyButton = undefined;
    replyBar.hidden = true;
    body.placeholder = "写下你的评论…";
    submit.textContent = "发表评论";
    entries.before(form);
  }

  function render() {
    const comments = new Map(records.map((comment) => [comment.id, comment]));
    const threads = new Map<string, HTMLLIElement>();
    const replies = new Map<string, HTMLOListElement>();

    function createItem(comment: CommentRecord, thread: HTMLLIElement, replyName?: string) {
      const item = renderItem(template, comment, replyName);
      const replyButton = item.querySelector<HTMLElement>("md-text-button")!;
      replyButton.addEventListener("click", () => {
        if (submit.disabled) return;
        replyTo = comment;
        activeReplyButton?.removeAttribute("hidden");
        activeReplyButton = replyButton;
        replyButton.hidden = true;
        replyBar.hidden = false;
        replyLabel.textContent = `回复 ${comment.display_name}`;
        body.placeholder = "写下你的回复…";
        submit.textContent = "发送回复";
        submitStatus.hidden = true;
        thread.append(form);
        body.focus();
      });
      return item;
    }

    for (const comment of records) {
      if (comment.parent_id) continue;
      const thread = document.createElement("li");
      thread.append(createItem(comment, thread));
      threads.set(comment.id, thread);
    }
    for (const comment of records) {
      if (!comment.parent_id) continue;
      const parent = comments.get(comment.parent_id)!;
      let root = parent;
      while (root.parent_id) root = comments.get(root.parent_id)!;
      const thread = threads.get(root.id)!;
      let branch = replies.get(root.id);
      if (!branch) {
        branch = document.createElement("ol");
        branch.className = "comment-replies";
        thread.append(branch);
        replies.set(root.id, branch);
      }
      const reply = document.createElement("li");
      reply.append(createItem(comment, thread, parent.parent_id ? parent.display_name : undefined));
      branch.append(reply);
    }

    list.replaceChildren(...threads.values());
    count.textContent = `${records.length} 条`;
    listStatus.textContent = "这里空空的，留下第一条评论吧";
    listStatus.hidden = records.length !== 0;
  }

  form.querySelector("[data-cancel-reply]")!.addEventListener("click", () => {
    resetReply();
    submitStatus.hidden = true;
    body.focus();
  }, { signal });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled || !body.value.trim()) return;
    const fields = new FormData(form);
    submit.disabled = true;
    form.inert = true;
    submitStatus.hidden = true;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: fields.get("display_name"),
          email: fields.get("email") || null,
          website: fields.get("website") || null,
          body: body.value,
          parent_id: replyTo?.id ?? null,
        }),
        signal,
      });
      if (!response.ok) throw new Error(`Comment request failed: ${response.status}`);
      const saved: CommentRecord = await response.json();
      if (signal.aborted) return;
      records.push(saved);
      body.value = "";
      resetReply();
      render();
    } catch {
      if (signal.aborted) return;
      submitStatus.textContent = "评论发送失败，请重试。";
      submitStatus.hidden = false;
    } finally {
      if (!signal.aborted) {
        form.inert = false;
        submit.disabled = false;
      }
    }
  }, { signal });

  form.hidden = false;
  void (async () => {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`Comment request failed: ${response.status}`);
      records = await response.json();
      if (signal.aborted) return;
      render();
      submit.disabled = false;
    } catch {
      if (signal.aborted) return;
      listStatus.textContent = "评论暂时无法加载。";
      listStatus.hidden = false;
    }
  })();
}

class ArticleComments extends HTMLElement {
  private request?: AbortController;

  connectedCallback() {
    this.request = new AbortController();
    const { signal } = this.request;
    const lock = this.closest(".post")?.querySelector("article-lock");
    if (lock) {
      lock.addEventListener("unlock", () => setupComments(this, signal), { once: true, signal });
    } else {
      setupComments(this, signal);
    }
  }

  disconnectedCallback() {
    this.request?.abort();
  }
}

customElements.define("article-comments", ArticleComments);
