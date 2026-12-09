"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE, authHeaders } from "@/lib/api";

interface BlogPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  authorName: string;
  status: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  publishedAt?: string;
}

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [showSeoSection, setShowSeoSection] = useState(false);
  const [contentPreview, setContentPreview] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    featuredImage: "",
    authorName: "Medvarn",
    status: "DRAFT",
    seoTitle: "",
    seoDescription: "",
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const load = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/admin/blog/posts`, { headers: authHeaders(token) });
      const data = await res.json();
      setPosts(Array.isArray(data) ? data.sort((a: BlogPost, b: BlogPost) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) : []);
    } catch (e) {
      console.error("Error loading posts:", e);
      showToast("Error loading posts", "error");
    }
  }, [showToast]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("File size must be less than 5MB", "error"); return; }
    setIsUploading(true);
    try {
      const token = localStorage.getItem("token");

      if (form.featuredImage) {
        try {
          await fetch(`${API_BASE}/upload`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json", ...authHeaders(token) },
            body: JSON.stringify({ url: form.featuredImage })
          });
        } catch { }
      }

      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/upload`, { method: "POST", headers: authHeaders(token), body: formData });
      const data = await res.json();
      if (res.ok && data.success) {
        setForm({ ...form, featuredImage: data.data });
        showToast("Image uploaded successfully", "success");
      } else {
        showToast("Image upload failed", "error");
      }
    } catch (e) {
      showToast("Error uploading image", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const generateSlug = (title: string) =>
    title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { showToast("Title is required", "error"); return; }
    if (!form.content.trim()) { showToast("Content is required", "error"); return; }
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const url = editingId ? `${API_BASE}/admin/blog/posts/${editingId}` : `${API_BASE}/admin/blog/posts`;
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeaders(token) },
        body: JSON.stringify({ ...form, slug: form.slug || generateSlug(form.title) }),
      });
      if (res.ok) {
        showToast(editingId ? "Post updated successfully" : "Post created successfully", "success");
        resetForm();
        load();
      } else {
        showToast("Error saving post", "error");
      }
    } catch (e) {
      showToast("Connection error", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setForm({ title: "", slug: "", excerpt: "", content: "", featuredImage: "", authorName: "Medvarn", status: "DRAFT", seoTitle: "", seoDescription: "" });
    setEditingId(null);
    setShowSeoSection(false);
    setContentPreview(false);
  };

  const handleEdit = (post: BlogPost) => {
    setForm(post);
    setEditingId(post.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/admin/blog/posts/${id}`, { method: "DELETE", headers: authHeaders(token) });
      if (res.ok) { showToast("Post deleted successfully", "success"); load(); }
      else showToast("Error deleting post", "error");
    } catch (e) {
      showToast("Error deleting post", "error");
    }
  };

  const filteredPosts = posts.filter(p =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.authorName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const renderPreviewMarkdown = (text: string) => {
    if (!text) return "<p style='color: #94a3b8; font-style: italic;'>No content written yet.</p>";
    let html = text.trim();
    if (html.startsWith("<") && html.includes(">")) {
      return html;
    }

    // Headings
    html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
    html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
    html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");

    // Bold & Italic
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

    // Inline Bullet Points (e.g. • Item 1 • Item 2)
    html = html.replace(/• ([^\n•]+)/g, "<li>$1</li>");
    html = html.replace(/^[•\-\*] (.+)$/gm, "<li>$1</li>");
    html = html.replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul style="padding-left: 20px; margin: 14px 0; color: #334155;">${m}</ul>`);

    // Paragraphs
    const paragraphs = html.split(/\n\s*\n/);
    return paragraphs
      .map((p) => {
        const trimmed = p.trim();
        if (!trimmed) return "";
        if (trimmed.startsWith("<h") || trimmed.startsWith("<ul") || trimmed.startsWith("<ol") || trimmed.startsWith("<blockquote")) {
          return trimmed;
        }
        return `<p style="margin-bottom: 18px; line-height: 1.8; color: #334155;">${trimmed.replace(/\n/g, "<br/>")}</p>`;
      })
      .join("");
  };

  return (
    <div className="admin-content">
      {/* Toast */}
      {toast && (
        <div id="admin-toast">
          <div className={`toast ${toast.type}`}>{toast.message}</div>
        </div>
      )}

      <div className="panel">
        {/* Form Section */}
        <div className="table-card mb-10">
          <div className="table-hd">
            <div className="table-hd-left">
              <div className="table-title">{editingId ? "Edit Blog Post" : "Create New Blog Post"}</div>
              <div className="table-sub">Manage your blog content</div>
            </div>
          </div>
          <div style={{ padding: '24px' }}>
            <form onSubmit={save}>
              {/* Basic Info */}
              <div className="fg-row">
                <div className="fg" style={{ gridColumn: '1 / -1' }}>
                  <label>Post Title *</label>
                  <input
                    type="text"
                    placeholder="e.g., Complete Guide to Medical Scrubs"
                    value={form.title}
                    onChange={(e) => {
                      setForm({ ...form, title: e.target.value });
                      if (!editingId) setForm(prev => ({ ...prev, slug: generateSlug(e.target.value) }));
                    }}
                    required
                  />
                </div>
              </div>

              <div className="fg-row">
                <div className="fg">
                  <label>URL Slug</label>
                  <input
                    type="text"
                    placeholder="Auto-generated from title"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  />
                </div>
                <div className="fg">
                  <label>Author Name</label>
                  <input
                    type="text"
                    placeholder="Medvarn"
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                  />
                </div>
              </div>

              <div className="fg-row">
                <div className="fg" style={{ gridColumn: '1 / -1' }}>
                  <label>Excerpt</label>
                  <textarea
                    placeholder="Brief summary of your post (shows in blog listing)"
                    value={form.excerpt}
                    onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                    rows={2}
                  />
                </div>
              </div>

              {/* Featured Image */}
              <div className="fg-row">
                <div className="fg">
                  <label>Featured Image</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={isUploading}
                  />
                  {isUploading && <p style={{ fontSize: '12px', color: 'var(--teal)' }}>Uploading...</p>}
                  {form.featuredImage && (
                    <img src={form.featuredImage} alt="Featured" style={{ maxWidth: '100px', marginTop: '10px', borderRadius: '8px' }} />
                  )}
                </div>
                <div className="fg">
                  <label>Publishing Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="DRAFT">Draft (Not visible)</option>
                    <option value="PUBLISHED">Published (Visible)</option>
                  </select>
                </div>
              </div>

              {/* Content Editor */}
              <div className="fg">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ margin: 0 }}>Post Content *</label>
                  <button
                    type="button"
                    onClick={() => setContentPreview(!contentPreview)}
                    className="btn-secondary"
                    style={{ height: '28px', fontSize: '12px', padding: '0 12px' }}
                  >
                    {contentPreview ? "✏️ Edit Mode" : "👁️ Preview Mode"}
                  </button>
                </div>
                {contentPreview ? (
                  <div style={{ width: '100%', padding: '24px', border: '1.5px solid var(--teal)', borderRadius: '12px', background: '#fafafa', minHeight: '280px', maxHeight: '500px', overflowY: 'auto' }}>
                    <div
                      className="blog-preview-container"
                      dangerouslySetInnerHTML={{ __html: renderPreviewMarkdown(form.content) }}
                    />
                  </div>
                ) : (
                  <textarea
                    placeholder="Write your post content here (HTML or plain paragraphs supported)"
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    rows={12}
                    style={{ fontFamily: 'monospace', fontSize: '13px' }}
                    required
                  />
                )}
              </div>

              {/* SEO Accordion */}
              <div style={{ border: '1.5px solid var(--bdr2)', borderRadius: '9px', overflow: 'hidden', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => setShowSeoSection(!showSeoSection)}
                  style={{ width: '100%', padding: '14px 20px', textAlign: 'left', fontWeight: 700, color: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg)', border: 'none', cursor: 'pointer' }}
                >
                  <span>🔍 Search Engine Optimization (SEO)</span>
                  <span style={{ color: 'var(--txt4)' }}>{showSeoSection ? "▼" : "▶"}</span>
                </button>
                {showSeoSection && (
                  <div style={{ padding: '20px', borderTop: '1px solid var(--bdr2)' }}>
                    <div className="fg-row">
                      <div className="fg">
                        <label>SEO Title</label>
                        <input
                          type="text"
                          placeholder="Title for search engines (50–60 chars)"
                          value={form.seoTitle}
                          onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                          maxLength={60}
                        />
                      </div>
                      <div className="fg">
                        <label>SEO Description</label>
                        <textarea
                          placeholder="Meta description (150–160 chars)"
                          value={form.seoDescription}
                          onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                          maxLength={160}
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="submit" disabled={isLoading} className="btn-primary">
                  {isLoading ? "Saving..." : editingId ? "Update Post" : "Create Post"}
                </button>
                {editingId && (
                  <button type="button" onClick={resetForm} className="btn-secondary">
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Posts List */}
        <div className="table-card">
          <div className="table-hd">
            <div className="table-hd-left">
              <div className="table-title">All Posts</div>
              <div className="table-sub">{filteredPosts.length} of {posts.length} posts</div>
            </div>
            <div className="table-hd-right">
              <input
                type="text"
                placeholder="Search posts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="tbl-search"
              />
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Status</th>
                  <th>Published</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPosts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="td-name">{p.title}</div>
                      <div className="td-meta">{p.slug}</div>
                    </td>
                    <td>{p.authorName}</td>
                    <td>
                      {p.status === "PUBLISHED"
                        ? <span className="badge b-grn">Published</span>
                        : <span className="badge b-warn">Draft</span>
                      }
                    </td>
                    <td>{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : "—"}</td>
                    <td>
                      <div className="act-btns">
                        <button className="act-btn edit" onClick={() => handleEdit(p)}>✏️</button>
                        <button className="act-btn del" onClick={() => handleDelete(p.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredPosts.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '30px' }}>No posts found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
