import { ArrowLeft, Eye, ImagePlus, Save, Send } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { EmptyState, JournalHeader, LoadingState } from "@/components/JournalShell";
import { RichText } from "@/components/RichText";
import {
  applyFormat,
  countWords,
  DEFAULT_COVER,
  localTodayIso,
  parseTags,
  slugify,
  validateDraft,
  type DraftErrors,
  type FormatKind,
} from "@/lib/journal-core";
import { categories, getCategory, getReadingTime, imageSrc, type Article, type CategorySlug, useJournal } from "@/lib/journal";

const MAX_UPLOAD_BYTES = 1.5 * 1024 * 1024;

const TOOLBAR: { kind: FormatKind; label: string; title: string }[] = [
  { kind: "h2", label: "H2", title: "Section heading" },
  { kind: "h3", label: "H3", title: "Sub-heading" },
  { kind: "bold", label: "B", title: "Bold" },
  { kind: "italic", label: "I", title: "Italic" },
  { kind: "quote", label: "“ ”", title: "Pull quote" },
  { kind: "bullet", label: "•", title: "Bulleted list" },
  { kind: "number", label: "1.", title: "Numbered list" },
  { kind: "link", label: "Link", title: "Link" },
  { kind: "rule", label: "—", title: "Divider" },
];

interface FormState {
  title: string;
  subtitle: string;
  slug: string;
  slugTouched: boolean;
  publishedAt: string;
  categories: CategorySlug[];
  tags: string;
  featuredImage: string;
  content: string;
}

function initialForm(article?: Article): FormState {
  return {
    title: article?.title ?? "",
    subtitle: article?.subtitle ?? "",
    slug: article?.slug ?? "",
    slugTouched: Boolean(article),
    publishedAt: article?.publishedAt ?? localTodayIso(),
    categories: article?.categories ?? [],
    tags: article?.tags.join(", ") ?? "",
    featuredImage: article?.featuredImage ?? "",
    content: article?.content ?? "",
  };
}

function StudioShell({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <div className="admin-app">
      <JournalHeader />
      <main className="page-pad editor-page" data-testid={testId}>{children}</main>
    </div>
  );
}

/** Guards: wait for the session and the essay list, then open the editor with the essay filled in. */
export default function AdminEditor() {
  const { id } = useParams();
  const { isAdmin, sessionPending, loading, articles } = useJournal();
  const location = useLocation();
  if (sessionPending) return <StudioShell><LoadingState label="Opening the studio…" /></StudioShell>;
  if (!isAdmin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (loading) return <StudioShell><LoadingState label="Opening the essay…" /></StudioShell>;
  const existing = id ? articles.find((article) => article.id === id) : undefined;
  if (id && !existing)
    return (
      <StudioShell testId="admin-editor-missing">
        <EmptyState
          title="This essay is not in the studio"
          description="It may have been deleted, or the link may be out of date."
          action={<Link to="/admin" className="button button-dark">Back to the studio</Link>}
        />
      </StudioShell>
    );
  return <EssayEditor key={existing?.id ?? "new"} existing={existing} />;
}

function EssayEditor({ existing }: { existing?: Article }) {
  const { saveArticle } = useJournal();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [form, setForm] = useState<FormState>(() => initialForm(existing));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [uploadError, setUploadError] = useState("");
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const draft = useMemo(
    () => ({
      title: form.title,
      subtitle: form.subtitle,
      slug: form.slug || slugify(form.title),
      publishedAt: form.publishedAt,
      categories: form.categories,
      tags: parseTags(form.tags),
      featuredImage: form.featuredImage,
      content: form.content,
    }),
    [form],
  );
  const words = countWords(form.content);


  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const onTitle = (title: string) =>
    setForm((current) => ({ ...current, title, slug: current.slugTouched ? current.slug : slugify(title) }));

  const toggleCategory = (slug: CategorySlug) =>
    update("categories", form.categories.includes(slug) ? form.categories.filter((item) => item !== slug) : [...form.categories, slug]);

  const format = (kind: FormatKind) => {
    const area = contentRef.current;
    const result = applyFormat(form.content, area?.selectionStart ?? form.content.length, area?.selectionEnd ?? form.content.length, kind);
    update("content", result.text);
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const onUpload = (file: File | undefined) => {
    setUploadError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) return setUploadError("Choose an image file (JPG, PNG, WebP, GIF or SVG).");
    if (file.size > MAX_UPLOAD_BYTES) return setUploadError("That image is over 1.5 MB. Use a smaller file or paste an image link.");
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && update("featuredImage", reader.result);
    reader.onerror = () => setUploadError("That image could not be read.");
    reader.readAsDataURL(file);
  };

  const save = async (published: boolean) => {
    if (saving) return;
    const found = validateDraft(draft, published ? "publish" : "draft");
    setErrors(found);
    setSaveError("");
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const saved = await saveArticle({ ...draft, published }, existing?.id);
      navigate("/admin", { state: { saved: saved.id } });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "The essay could not be saved. Please try again.");
      setSaving(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(true);
  };

  const isNew = !existing;
  const previewCategory = getCategory(form.categories[0]);
  const previewImage = form.featuredImage || DEFAULT_COVER;

  return (
    <div className="admin-app">
      <JournalHeader />
      <main className="page-pad editor-page" data-testid="admin-editor">
        <div className="editor-heading">
          <Link to="/admin" className="back-link" data-testid="editor-back-link"><ArrowLeft size={15} /> Back to the studio</Link>
          <div>
            <span className="kicker">{isNew ? "New essay" : existing.published ? "Editing · published" : "Editing · draft"}</span>
            <h1>{isNew ? "A fresh page." : "Revise the essay."}</h1>
          </div>
          <div className="editor-actions">
            <button type="button" className="button button-outline" onClick={() => void save(false)} disabled={saving} data-testid="editor-save-draft-button"><Save size={15} /> {existing?.published ? "Unpublish & save" : "Save draft"}</button>
            <button type="submit" form="essay-form" className="button button-dark" disabled={saving} aria-busy={saving} data-testid="editor-publish-button"><Send size={15} /> {saving ? "Saving…" : existing?.published ? "Update essay" : "Publish"}</button>
          </div>
        </div>
        {saveError && <p className="form-error" role="alert" data-testid="editor-save-error">{saveError}</p>}
        {Object.keys(errors).length > 0 && (
          <p className="form-error" role="alert" data-testid="editor-error-summary">{Object.values(errors).join(" ")}</p>
        )}
        <div className="editor-grid">
          <form id="essay-form" className="editor-form" onSubmit={onSubmit} noValidate data-testid="editor-form">
            <label>Title<input value={form.title} onChange={(event) => onTitle(event.target.value)} placeholder="The question this essay asks" aria-invalid={Boolean(errors.title)} data-testid="editor-title-input" /></label>
            <label>Subtitle<input value={form.subtitle} onChange={(event) => update("subtitle", event.target.value)} placeholder="One sentence that invites the reader in" data-testid="editor-subtitle-input" /></label>
            <div className="two-fields">
              <label>Link <span className="field-note">/article/{draft.slug || "…"}</span><input value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: slugify(event.target.value), slugTouched: true }))} placeholder="auto-from-title" data-testid="editor-slug-input" /></label>
              <label>Publication date<input type="date" value={form.publishedAt} onChange={(event) => update("publishedAt", event.target.value)} aria-invalid={Boolean(errors.publishedAt)} data-testid="editor-date-input" /></label>
            </div>
            <fieldset aria-invalid={Boolean(errors.categories)}>
              <legend>Categories <span className="field-note">— the first one leads</span></legend>
              <div className="category-checks">
                {categories.map((category) => (
                  <label className="check-label" key={category.slug}>
                    <input type="checkbox" checked={form.categories.includes(category.slug)} onChange={() => toggleCategory(category.slug)} data-testid={`editor-category-${category.slug}`} />
                    {category.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>Tags <span className="field-note">comma separated</span><input value={form.tags} onChange={(event) => update("tags", event.target.value)} placeholder="attention, memory, habit" data-testid="editor-tags-input" /></label>
            <label>Featured image link<input value={form.featuredImage.startsWith("data:") ? "" : form.featuredImage} onChange={(event) => update("featuredImage", event.target.value)} placeholder={form.featuredImage.startsWith("data:") ? "Using an uploaded image" : "https://… or leave empty for the default cover"} aria-invalid={Boolean(errors.featuredImage)} data-testid="editor-image-input" /></label>
            <div className="upload-divider">
              <span>{form.featuredImage.startsWith("data:") ? "Uploaded image in use" : "Or upload from this device (max 1.5 MB)"}</span>
              {form.featuredImage && <button type="button" className="tool-button" onClick={() => update("featuredImage", "")} data-testid="editor-image-clear">Remove</button>}
              <button type="button" className="tool-button" onClick={() => fileRef.current?.click()} data-testid="editor-image-upload-button"><ImagePlus size={15} /> Upload</button>
              <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ""; }} data-testid="editor-image-upload-input" />
            </div>
            {uploadError && <p className="form-error" data-testid="editor-upload-error">{uploadError}</p>}
            <div className="editor-content-label">
              <label htmlFor="essay-content">Essay</label>
              <span data-testid="editor-word-count">{words} {words === 1 ? "word" : "words"} · {getReadingTime(form.content)} min read</span>
            </div>
            <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
              {TOOLBAR.map((item) => (
                <button type="button" key={item.kind} title={item.title} aria-label={item.title} onMouseDown={(event) => event.preventDefault()} onClick={() => format(item.kind)} data-testid={`editor-format-${item.kind}`}>{item.label}</button>
              ))}
            </div>
            <textarea id="essay-content" ref={contentRef} value={form.content} onChange={(event) => update("content", event.target.value)} placeholder={"Begin with a question.\n\n## A section heading\n\n> A line worth remembering."} aria-invalid={Boolean(errors.content)} data-testid="editor-content-input" />
          </form>
          <aside className="editor-preview" data-testid="editor-preview">
            <div className="preview-label"><span><Eye size={12} /> Live preview</span><span>{getReadingTime(form.content)} min read</span></div>
            <div className="preview-paper">
              <img src={imageSrc(previewImage)} alt="" />
              <span className="kicker" style={{ color: previewCategory?.accent }}>{previewCategory?.name ?? "Choose a category"}</span>
              <h2 data-testid="editor-preview-title">{form.title || "Untitled essay"}</h2>
              {form.subtitle && <p>{form.subtitle}</p>}
              <div className="preview-body">{form.content.trim() ? <RichText content={form.content} /> : "Your essay will appear here as you write."}</div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
