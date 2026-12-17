import { CodeView, hydratePartialDiff, parsePatchFiles, type AnnotationSide, type CodeViewDiffItem, type FileDiffMetadata, type SelectedLineRange } from '@pierre/diffs';

type Data = { commits: string[][]; patch: string; patchW: string | null; ws: boolean; files: Record<string, [string, string]>; title: string; detail: string; repo: string; since: { patch: string; patchW: string | null; files: Record<string, [string, string]>; time: number } | null };
type Entry = { id: string; patch: string; full: FileDiffMetadata; diff: FileDiffMetadata; adds: number; dels: number; hash: string; note: string; collapsed: boolean; version: number; header?: HTMLElement };
type Note = { side: AnnotationSide; start: number; lineNumber: number; text: string };
type Mark = { index: number };
type TreeNode = { name: string; path: string; dirs: TreeNode[]; files: Entry[] };

const data = (window as unknown as { __DIFF__: Data }).__DIFF__;
const $ = (id: string) => document.getElementById(id)!;
const sinceMode = !!data.since && location.hash === '#since';
if (data.since) {
  const at = new Date(data.since.time);
  const label = at.toDateString() === new Date().toDateString() ? at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : at.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  $('runs').hidden = false;
  $('runs').title = `Since the run at ${label}`;
  for (const a of $('runs').querySelectorAll('a')) if ((a.hash === '#since') === sinceMode) a.setAttribute('aria-current', 'true');
  if (sinceMode) Object.assign(data, data.since, { detail: `since the run at ${label}` });
}
addEventListener('hashchange', () => location.reload());
const storage = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

const GENERATED =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock|Cargo\.lock|Gemfile\.lock|poetry\.lock|uv\.lock|composer\.lock|go\.sum|Podfile\.lock|flake\.lock)$|\.min\.(js|css)$|\.map$|\.snap$|(^|\/)(dist|vendor)\//;
const LARGE = 1500;
const STATUS: Record<FileDiffMetadata['type'], [string, string, string]> = {
  new: ['A', 'Added', 'text-added'],
  deleted: ['D', 'Deleted', 'text-removed'],
  'rename-pure': ['R', 'Renamed', 'text-faint'],
  'rename-changed': ['R', 'Renamed', 'text-faint'],
  change: ['M', 'Modified', 'text-modified'],
};

function fnv(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const viewedKey = `seediff:viewed:${data.repo}`;
const viewed: Record<string, string> = JSON.parse(storage.get(viewedKey) ?? '{}');
const isViewed = (e: Entry) => viewed[e.id] === e.hash;

const binary = new Set([...data.patch.matchAll(/^Binary files (?:a\/(.+?)|\/dev\/null) and (?:b\/(.+)|\/dev\/null) differ$/gm)].map((m) => m[2] ?? m[1]));
function summarize(e: Entry, whitespaceOnly = false) {
  const diff = e.diff;
  e.adds = diff.hunks.reduce((n, h) => n + h.additionLines, 0);
  e.dels = diff.hunks.reduce((n, h) => n + h.deletionLines, 0);
  e.note = whitespaceOnly
    ? 'Whitespace-only changes'
    : diff.hunks.length
      ? GENERATED.test(diff.name)
        ? 'Generated'
        : e.adds + e.dels > LARGE
          ? 'Large diff'
          : ''
      : binary.has(diff.name)
        ? 'Binary file not shown'
        : diff.type === 'rename-pure'
          ? 'Renamed without changes'
          : diff.type === 'new' || diff.type === 'deleted'
            ? 'Empty file'
            : `Mode ${diff.prevMode ?? ''} → ${diff.mode ?? ''}`;
  e.collapsed = isViewed(e) || (!!e.note && !!diff.hunks.length);
}

function hydrate(diff: FileDiffMetadata) {
  const files = data.files[diff.name];
  return files ? hydratePartialDiff('clone', diff, { oldFile: { name: diff.prevName ?? diff.name, contents: files[0] }, newFile: { name: diff.name, contents: files[1] } }) : diff;
}

const chunks = data.patch.split(/^(?=diff --git )/m).filter((c) => c.startsWith('diff --git '));
const entries: Entry[] = parsePatchFiles(data.patch)
  .flatMap((p) => p.files)
  .map((diff, i) => {
    const full = hydrate(diff);
    const entry: Entry = { id: diff.name, patch: chunks[i] ?? '', full, diff: full, adds: 0, dels: 0, note: '', collapsed: false, version: 0, hash: fnv(`${diff.prevName}\0${diff.name}\0${diff.additionLines.join('\n')}\0${diff.deletionLines.join('\n')}`) };
    summarize(entry);
    return entry;
  });
const byId = new Map(entries.map((e) => [e.id, e]));

const phone = matchMedia('(max-width: 47.99rem)');
const narrow = matchMedia('(max-width: 39.99rem)');
let style: 'split' | 'unified' = (storage.get('seediff:style') as 'split' | 'unified' | null) ?? (innerWidth >= 1280 ? 'split' : 'unified');
let wrap = storage.get('seediff:wrap') === 'true';
let ws = data.ws || storage.get('seediff:ws') === 'true';
let wsDiffs: Map<string, FileDiffMetadata> | undefined;
let current: string | undefined;
let shown: Entry[] = [];

document.title = `${data.title} · seediff`;
$('title').textContent = data.title;
$('title').title = `${data.title} ${data.detail}`;
$('detail').textContent = data.detail;
function syncStat() {
  const adds = entries.reduce((n, e) => n + e.adds, 0);
  const dels = entries.reduce((n, e) => n + e.dels, 0);
  $('stat').innerHTML = `${entries.length} ${entries.length === 1 ? 'file' : 'files'} <span class="text-added">+${adds.toLocaleString()}</span> <span class="text-removed">−${dels.toLocaleString()}</span>`;
}

const icon = (body: string, cls = 'size-4') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${cls} shrink-0">${body}</svg>`;
const CHEVRON = '<path d="m6 9 6 6 6-6"/>';
const COPY = '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const MESSAGE = '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/>';
const ASK = '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

if (data.commits.length) {
  const real = data.commits.filter(([hash]) => hash).length;
  $('commits-count').textContent = real ? `${real} ${real === 1 ? 'commit' : 'commits'}` : 'Uncommitted';
  $('commits-toggle').hidden = false;
  $('commit-list').innerHTML = data.commits
    .map(
      ([hash, subject, author, when]) =>
        `<li class="flex items-center gap-3 px-2 py-2.5 sm:py-2"><div class="min-w-0 flex-1"><p class="truncate ${hash ? '' : 'text-muted-foreground'}" title="${esc(subject)}">${esc(subject)}</p>${hash ? `<p class="truncate text-faint">${esc(author)} · ${esc(when)}</p>` : ''}</div>${hash ? `<code class="shrink-0 font-mono text-xs/5 text-muted-foreground">${hash}</code>` : ''}</li>`,
    )
    .join('');
}

function blocks(e: Entry) {
  const total = e.adds + e.dels;
  const added = total ? Math.round((e.adds / total) * 5) : 0;
  const removed = total ? Math.min(5 - added, Math.round((e.dels / total) * 5)) : 0;
  return Array.from({ length: 5 }, (_, i) => `<span class="size-2 rounded-[2px] ${i < added ? 'bg-added' : i < added + removed ? 'bg-removed' : 'bg-(--interactive-pressed)'}"></span>`).join('');
}

const askTooltip = $('ask-tooltip');
let tooltipButton: HTMLButtonElement | undefined;

function showAskTooltip(button: HTMLButtonElement) {
  tooltipButton = button;
  askTooltip.showPopover();
  const { height, width } = askTooltip.getBoundingClientRect();
  const { right, top, bottom } = button.getBoundingClientRect();
  askTooltip.style.left = `${Math.max(8, right - width)}px`;
  askTooltip.style.top = `${bottom + height + 8 <= innerHeight ? bottom : top - height}px`;
}

function hideAskTooltip() {
  askTooltip.hidePopover();
  tooltipButton = undefined;
}

askTooltip.addEventListener('pointerleave', (event) => {
  if (event.relatedTarget !== tooltipButton && !tooltipButton?.matches(':focus-visible')) hideAskTooltip();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && tooltipButton) hideAskTooltip();
});
window.addEventListener('resize', hideAskTooltip);
$('diffs').addEventListener('scroll', hideAskTooltip, { passive: true });

function header(e: Entry) {
  if (e.header) return syncHeader(e);
  const el = document.createElement('div');
  const renamed = e.diff.prevName && e.diff.prevName !== e.diff.name ? e.diff.prevName : '';
  el.className = 'file-header flex min-h-11 items-center gap-2 border-b border-rule bg-(--header-bg) py-1 pr-2 pl-1 font-sans text-base/6 text-foreground sm:text-sm/5';
  el.innerHTML = `
    ${
      e.diff.hunks.length
        ? `<button type="button" data-collapse class="relative grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-(--interactive-hover) hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">${icon(CHEVRON, 'chevron size-4')}<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span></button>
    <span class="flex shrink-0 items-center gap-1.5 font-mono text-xs/5 text-muted-foreground tabular-nums max-sm:hidden" title="${e.adds.toLocaleString()} additions and ${e.dels.toLocaleString()} deletions"><span class="text-added">+${e.adds.toLocaleString()}</span><span class="text-removed">−${e.dels.toLocaleString()}</span><span class="flex gap-px" aria-hidden="true">${blocks(e)}</span></span>`
        : '<span class="size-8 shrink-0"></span>'
    }
    <span class="path min-w-0 truncate font-mono text-sm/5 sm:text-[0.8125rem]/5" title="${esc(renamed ? `${renamed} → ${e.id}` : e.id)}">&lrm;${renamed ? `<span class="text-muted-foreground">${esc(renamed)} → </span>` : ''}${esc(e.id)}&lrm;</span>
    <button type="button" data-copy aria-label="Copy file path" title="Copy file path" class="relative -ml-1 grid size-8 shrink-0 place-items-center rounded-md text-faint hover:bg-(--interactive-hover) hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-sm:hidden">${icon(COPY)}<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span></button>
    <span class="flex-1"></span>
    ${e.note ? `<span class="shrink-0 text-faint max-sm:hidden">${e.note}</span>` : ''}
    ${e.note && e.diff.hunks.length ? '<button type="button" data-load class="relative shrink-0 rounded-md px-2 py-1 text-foreground hover:bg-(--interactive-hover) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">Load diff<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span></button>' : ''}
    <button type="button" data-ask aria-label="Copy AI prompt" aria-describedby="ask-tooltip" class="relative grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground inset-ring inset-ring-border hover:bg-(--interactive-hover) hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">${icon(ASK)}<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span></button>
    <label class="relative flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-muted-foreground inset-ring inset-ring-border has-checked:bg-(--interactive-pressed) has-checked:text-foreground hover:text-foreground">
      <span class="group inline-grid size-5 shrink-0 grid-cols-1 sm:size-4">
        <input type="checkbox" name="viewed" class="col-start-1 row-start-1 appearance-none rounded-sm border border-gray-300 bg-white checked:border-(--added) checked:bg-(--added) indeterminate:border-(--added) indeterminate:bg-(--added) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--added) disabled:border-gray-300 disabled:bg-gray-100 disabled:checked:bg-gray-100 dark:border-white/15 dark:bg-white/5 dark:checked:border-[#238636] dark:checked:bg-[#238636] dark:indeterminate:border-[#238636] dark:indeterminate:bg-[#238636] dark:focus-visible:outline-[#238636] dark:disabled:border-white/5 dark:disabled:bg-white/10 dark:disabled:checked:bg-white/10 forced-colors:appearance-auto" />
        <svg viewBox="0 0 14 14" fill="none" aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 size-7/8 self-center justify-self-center stroke-white group-has-disabled:stroke-gray-950/25 dark:group-has-disabled:stroke-white/25"><path d="M3 8L6 11L11 3.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="group-not-has-checked:opacity-0" /><path d="M3 7H11" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="group-not-has-indeterminate:opacity-0" /></svg>
      </span>Viewed<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span>
    </label>`;
  el.querySelector('[data-collapse]')?.addEventListener('click', (ev) => {
    const collapsed = !e.collapsed;
    for (const x of (ev as MouseEvent).altKey ? entries : [e]) if (x.diff.hunks.length) setCollapsed(x, collapsed);
  });
  el.querySelector('[data-load]')?.addEventListener('click', () => setCollapsed(e, false));
  el.querySelector('input')!.addEventListener('change', () => toggleViewed(e));
  const copy = (button: HTMLElement, text: string, body: string) =>
    void navigator.clipboard.writeText(text).then(() => {
      button.querySelector('svg')!.outerHTML = icon(CHECK);
      setTimeout(() => (button.querySelector('svg')!.outerHTML = icon(body)), 1500);
    });
  el.querySelector('[data-copy]')?.addEventListener('click', (ev) => copy(ev.currentTarget as HTMLElement, e.id, COPY));
  const ask = el.querySelector<HTMLButtonElement>('[data-ask]')!;
  ask.addEventListener('click', () => copy(ask, askPrompt(e), ASK));
  ask.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') showAskTooltip(ask);
  });
  ask.addEventListener('focus', () => {
    if (ask.matches(':focus-visible')) showAskTooltip(ask);
  });
  ask.addEventListener('pointerleave', (event) => {
    if (event.relatedTarget !== askTooltip && !ask.matches(':focus-visible')) hideAskTooltip();
  });
  ask.addEventListener('blur', () => {
    if (!ask.matches(':hover') && !askTooltip.matches(':hover')) hideAskTooltip();
  });
  e.header = el;
  return syncHeader(e);
}

function syncHeader(e: Entry) {
  const el = e.header!;
  el.toggleAttribute('data-collapsed', e.collapsed);
  const button = el.querySelector('[data-collapse]');
  button?.setAttribute('aria-expanded', String(!e.collapsed));
  button?.setAttribute('aria-label', `${e.collapsed ? 'Expand' : 'Collapse'} ${e.id}`);
  button?.setAttribute('title', `${e.collapsed ? 'Expand' : 'Collapse'} (Alt-click for all files)`);
  el.querySelector('[data-load]')?.toggleAttribute('hidden', !e.collapsed || isViewed(e));
  el.querySelector('input')!.checked = isViewed(e);
  return el;
}

const isDark = () => document.documentElement.classList.contains('dark');
const view = new CodeView<Mark, undefined>(options());
function options() {
  return {
    diffStyle: phone.matches ? 'unified' : style,
    overflow: wrap || narrow.matches ? 'wrap' : 'scroll',
    themeType: isDark() ? 'dark' : 'light',
    preferredHighlighter: 'highlights',
    hunkSeparators: 'line-info',
    unsafeCSS: '*, ::before, ::after { corner-shape: squircle !important; } [data-separator=line-info], [data-separator=line-info] [data-separator-wrapper] { background-color: var(--diffs-bg-separator); }',
    stickyHeaders: true,
    itemMetrics: { diffHeaderHeight: 45 },
    layout: { paddingTop: 12, paddingBottom: 48, gap: 12 },
    onPostRender: (node: HTMLElement, instance: object) => {
      const hunks = (instance as { fileDiff?: FileDiffMetadata }).fileDiff?.hunks ?? [];
      for (const sep of (node.shadowRoot ?? node).querySelectorAll<HTMLElement>('[data-separator=line-info]')) {
        const hunk = hunks[Number(sep.dataset.expandIndex)];
        const label = sep.querySelector('[data-unmodified-lines]');
        if (hunk && label) label.textContent = hunk.hunkSpecs?.trim() ?? label.textContent;
      }
    },
    renderCustomHeader: (file: { name: string }) => header(byId.get(file.name)!),
    enableGutterUtility: true,
    onGutterUtilityClick: (range: SelectedLineRange, ctx: { item: { id: string } }) =>
      openDraft(ctx.item.id, range.endSide ?? range.side ?? 'additions', Math.min(range.start, range.end), Math.max(range.start, range.end)),
    onLineNumberClick: (props: { lineNumber: number; annotationSide?: AnnotationSide }, ctx: { item: { id: string } }) => {
      if (coarse.matches) openDraft(ctx.item.id, props.annotationSide ?? 'additions', props.lineNumber, props.lineNumber);
    },
    renderAnnotation: (annotation: { metadata: Mark }, _: unknown, ctx: { item: { id: string } }) => noteElement(ctx.item.id, annotation.metadata.index),
  } as const;
}
const item = (e: Entry): CodeViewDiffItem<Mark> => ({
  type: 'diff',
  id: e.id,
  fileDiff: e.diff,
  collapsed: e.collapsed,
  version: e.version,
  annotations: [
    ...(notes[e.id] ?? []).map((n, index) => ({ side: n.side, lineNumber: n.lineNumber, metadata: { index } })),
    ...(draft?.id === e.id && draft.index === -1 ? [{ side: draft.side, lineNumber: draft.lineNumber, metadata: { index: -1 } }] : []),
  ],
});

// Notes

const notesKey = `seediff:notes:${data.repo}`;
const notes: Record<string, Note[]> = JSON.parse(storage.get(notesKey) ?? '{}');
const coarse = matchMedia('(pointer: coarse)');
let draft: (Note & { id: string; index: number }) | undefined;
const noteEls = new Map<string, HTMLElement>();
const PENCIL = '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>';
const TRASH = '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>';
const GHOST = 'relative rounded-md px-3 py-1.5 text-muted-foreground hover:bg-(--interactive-hover) hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
const ICON_BUTTON = 'relative grid size-8 shrink-0 place-items-center rounded-md text-faint hover:bg-(--interactive-hover) hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
const TAP = '<span class="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden" aria-hidden="true"></span>';

function refresh(e: Entry) {
  e.version++;
  view.updateItem(item(e));
}

function openDraft(id: string, side: AnnotationSide, start: number, lineNumber: number, index = -1) {
  const previous = draft && byId.get(draft.id);
  if (draft) noteEls.delete(`${draft.id}:${draft.index}`);
  draft = { id, side, start, lineNumber, index, text: index < 0 ? '' : notes[id][index].text };
  noteEls.delete(`${id}:${index}`);
  if (previous && previous.id !== id) refresh(previous);
  refresh(byId.get(id)!);
}

function closeDraft(text?: string) {
  if (!draft) return;
  const { id, index } = draft;
  const list = (notes[id] ??= []);
  if (text !== undefined && text.trim()) {
    const note: Note = { side: draft.side, start: draft.start, lineNumber: draft.lineNumber, text: text.trim() };
    if (index < 0) list.push(note);
    else list[index] = note;
  } else if (text !== undefined && index >= 0) list.splice(index, 1);
  if (!list.length) delete notes[id];
  storage.set(notesKey, JSON.stringify(notes));
  draft = undefined;
  view.clearSelectedLines();
  for (const key of [...noteEls.keys()]) if (key.startsWith(`${id}:`)) noteEls.delete(key);
  refresh(byId.get(id)!);
  syncNotes();
}

function noteElement(id: string, index: number) {
  const key = `${id}:${index}`;
  const cached = noteEls.get(key);
  if (cached) return cached;
  const el = document.createElement('div');
  el.className = 'm-2 max-w-3xl rounded-lg bg-background font-sans text-base/6 text-foreground shadow-xs ring-1 ring-(--input) sm:text-sm/5';
  if (draft?.id === id && draft.index === index) {
    el.innerHTML = `
      <textarea rows="3" aria-label="Note" placeholder="Leave a note…" class="block w-full resize-y rounded-t-lg bg-transparent px-3 py-2.5 outline-none placeholder:text-faint"></textarea>
      <div class="flex items-center justify-end gap-2 border-t border-rule p-2">
        <span class="mr-auto flex items-center gap-1 pl-1 text-faint pointer-coarse:hidden"><kbd class="kbd" data-mod>⌘</kbd><kbd class="kbd">↵</kbd> to save</span>
        <button type="button" data-cancel class="${GHOST}">Cancel${TAP}</button>
        <button type="button" data-save class="relative rounded-md bg-(--added) px-3 py-1.5 font-medium text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--added) dark:bg-[#238636]">${index < 0 ? 'Add note' : 'Update note'}${TAP}</button>
      </div>`;
    const textarea = el.querySelector('textarea')!;
    textarea.value = draft.text;
    if (!mac) el.querySelector('[data-mod]')!.textContent = 'Ctrl';
    textarea.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) closeDraft(textarea.value);
      else if (ev.key === 'Escape') closeDraft();
    });
    el.querySelector('[data-cancel]')!.addEventListener('click', () => closeDraft());
    el.querySelector('[data-save]')!.addEventListener('click', () => closeDraft(textarea.value));
    requestAnimationFrame(() => textarea.focus({ preventScroll: true }));
  } else {
    const note = notes[id][index];
    el.innerHTML = `<div class="flex items-start gap-2 py-1 pr-1 pl-3"><p class="min-w-0 flex-1 py-1.5 break-words whitespace-pre-wrap"></p><button type="button" data-edit aria-label="Edit note" title="Edit note" class="${ICON_BUTTON}">${icon(PENCIL)}${TAP}</button><button type="button" data-delete aria-label="Delete note" title="Delete note" class="${ICON_BUTTON}">${icon(TRASH)}${TAP}</button></div>`;
    el.querySelector('p')!.textContent = note.text;
    el.querySelector('[data-edit]')!.addEventListener('click', () => openDraft(id, note.side, note.start, note.lineNumber, index));
    el.querySelector('[data-delete]')!.addEventListener('click', () => {
      draft = { id, index, ...note };
      closeDraft('');
    });
  }
  noteEls.set(key, el);
  return el;
}

function syncNotes() {
  let total = 0;
  for (const [id, row] of treeRows) {
    const count = notes[id]?.length ?? 0;
    total += count;
    const badge = row.querySelector<HTMLElement>('[data-notes]')!;
    badge.hidden = !count;
    badge.lastChild!.textContent = String(count);
  }
  $('copy-notes').hidden = !total;
  $('notes-count').textContent = String(total);
}

function notesMarkdown() {
  const out = [`Review notes on ${data.title} (${data.detail}). Address each note: answer questions, and fix the code where a change is needed.`, ''];
  for (const e of entries)
    for (const n of notes[e.id] ?? []) {
      const removed = n.side === 'deletions';
      const lines = n.start === n.lineNumber ? `${n.lineNumber}` : `${n.start}-${n.lineNumber}`;
      out.push(`- \`${removed ? (e.full.prevName ?? e.id) : e.id}:${lines}\`${removed ? ' (removed)' : ''}: ${n.text.replace(/\n/g, '\n  ')}`);
      const source = removed ? e.full.deletionLines : e.full.additionLines;
      if (!e.full.isPartial) out.push('  ```', ...source.slice(n.start - 1, n.lineNumber).map((l) => `  ${l.replace(/\r?\n$/, '')}`), '  ```');
    }
  return out.join('\n');
}

function askPrompt(e: Entry) {
  const fence = '`'.repeat(Math.max(3, ...[...e.patch.matchAll(/`{3,}/g)].map((m) => m[0].length + 1)));
  return `I'm reviewing the changes to \`${e.id}\` in ${data.title} (${data.detail}). Explain what changed and why, and point out any bugs, risks, or edge cases.\n\n${fence}diff\n${e.patch.trimEnd()}\n${fence}\n`;
}

$('copy-notes').addEventListener('click', () => {
  void navigator.clipboard.writeText(notesMarkdown()).then(() => {
    const label = $('copy-notes-label');
    label.textContent = 'Copied';
    setTimeout(() => (label.textContent = 'Copy notes'), 1500);
  });
});

function setCollapsed(e: Entry, collapsed: boolean) {
  if (e.collapsed === collapsed) return;
  e.collapsed = collapsed;
  e.version++;
  if (e.header) syncHeader(e);
  view.updateItem(item(e));
}

function toggleViewed(e: Entry) {
  if (isViewed(e)) delete viewed[e.id];
  else viewed[e.id] = e.hash;
  storage.set(viewedKey, JSON.stringify(viewed));
  const now = isViewed(e);
  if (now && current === e.id) {
    const top = view.getTopForItem(e.id);
    if (top !== undefined && top < $('diffs').scrollTop) view.scrollTo({ type: 'item', id: e.id, align: 'start', behavior: 'instant' });
  }
  setCollapsed(e, now);
  if (e.header) syncHeader(e);
  syncProgress();
  treeRows.get(e.id)?.toggleAttribute('data-viewed', now);
  if (now && hideViewed) {
    const i = shown.indexOf(e);
    const next = shown[i + 1] ?? shown[i - 1];
    applyFilter();
    if (next) go(next.id);
  }
}

function syncProgress() {
  const done = entries.filter(isViewed).length;
  $('viewed-count').textContent = `${done}/${entries.length}`;
  $('viewed-ring').setAttribute('stroke-dashoffset', String(1 - done / entries.length));
  const all = done === entries.length;
  $('progress').toggleAttribute('data-done', all);
  $('viewed-done').toggleAttribute('hidden', !all);
  $('viewed-progress').toggleAttribute('hidden', all);
}

function syncWhitespace() {
  ($('ws') as HTMLInputElement).checked = ws;
  if (ws) wsDiffs ??= new Map(data.patchW ? parsePatchFiles(data.patchW).flatMap((p) => p.files).map((d) => [d.name, hydrate(d)]) : entries.map((e) => [e.id, e.full]));
  for (const e of entries) {
    const next = ws ? wsDiffs!.get(e.id) : e.full;
    const whitespaceOnly = !next && !!e.full.hunks.length;
    const diff = next ?? { ...e.full, hunks: [], splitLineCount: 0, unifiedLineCount: 0 };
    if (diff === e.diff) continue;
    e.diff = diff;
    summarize(e, whitespaceOnly);
    e.header = undefined;
    e.version++;
  }
  syncStat();
}

function syncLayout() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-style]')) button.setAttribute('aria-pressed', String(button.dataset.style === style));
  ($('wrap') as HTMLInputElement).checked = wrap;
  view.setOptions(options());
  view.render(true);
}

// File tree

function buildTree() {
  const root: TreeNode = { name: '', path: '', dirs: [], files: [] };
  for (const e of entries) {
    let node = root;
    for (const part of e.id.split('/').slice(0, -1)) {
      const path = node.path ? `${node.path}/${part}` : part;
      let next = node.dirs.find((d) => d.path === path);
      if (!next) node.dirs.push((next = { name: part, path, dirs: [], files: [] }));
      node = next;
    }
    node.files.push(e);
  }
  const compress = (node: TreeNode): TreeNode => {
    let n = node;
    while (n.path && n.dirs.length === 1 && !n.files.length) n = { ...n.dirs[0], name: `${n.name}/${n.dirs[0].name}` };
    return { ...n, dirs: n.dirs.map(compress) };
  };
  return compress(root);
}

function middle(name: string) {
  const chars = Array.from(name);
  const tail = chars.length > 20 ? chars.splice(-10).join('').trimStart() : '';
  return `<span class="flex min-w-0 flex-1"><span class="truncate">${esc(chars.join(''))}</span><span class="shrink-0 whitespace-pre">${esc(tail)}</span></span>`;
}

const treeRows = new Map<string, HTMLElement>();
const ROW = 'flex min-h-11 w-full items-center gap-1.5 rounded-md py-1 pr-2 pl-[calc(--spacing(2)+var(--depth)*--spacing(4))] text-left hover:bg-(--interactive-hover) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring pointer-fine:min-h-8';

function renderTree(node: TreeNode, depth: number, list: HTMLElement) {
  for (const dir of node.dirs) {
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" aria-expanded="true" class="${ROW} text-muted-foreground" style="--depth:${depth}" title="${esc(dir.path)}">${icon(CHEVRON, 'chevron size-4')}${middle(dir.name)}</button><ul role="list"></ul>`;
    const [button, ul] = li.children as unknown as [HTMLElement, HTMLElement];
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      ul.hidden = !open;
    });
    renderTree(dir, depth + 1, ul);
    list.append(li);
  }
  for (const e of node.files) {
    const [letter, label, color] = STATUS[e.diff.type];
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" class="${ROW} aria-current:bg-(--interactive-pressed) data-viewed:text-faint" style="--depth:${depth}" title="${esc(e.id)}"><span class="size-4 shrink-0"></span>${middle(e.id.slice(e.id.lastIndexOf('/') + 1))}<span data-notes hidden class="flex shrink-0 items-center gap-1 text-muted-foreground tabular-nums" title="Notes">${icon(MESSAGE, 'size-3.5')}<span></span></span><span class="shrink-0 font-mono text-sm/5 sm:text-xs/5 ${color}" title="${label}"><span aria-hidden="true">${letter}</span><span class="sr-only">${label}</span></span></button>`;
    const button = li.firstElementChild as HTMLElement;
    button.toggleAttribute('data-viewed', isViewed(e));
    button.addEventListener('click', () => {
      go(e.id);
      closeTree();
    });
    treeRows.set(e.id, button);
    list.append(li);
  }
}

function setCurrent(id: string | undefined) {
  if (id === current) return;
  if (current) treeRows.get(current)?.removeAttribute('aria-current');
  current = id;
  const row = id && treeRows.get(id);
  if (row) {
    row.setAttribute('aria-current', 'true');
    row.scrollIntoView({ block: 'nearest' });
  }
}

function go(id: string) {
  setCurrent(id);
  view.scrollTo({ type: 'item', id, align: 'start', behavior: 'instant' });
}

const treePanel = $('tree-panel');
const treeToggle = $('tree-toggle');
function closeTree() {
  treePanel.removeAttribute('data-open');
  syncTreeToggle();
}
const wide = matchMedia('(min-width: 64rem)');
const syncTreeToggle = () => treeToggle.setAttribute('aria-expanded', String(wide.matches ? !treePanel.hasAttribute('data-closed') : treePanel.hasAttribute('data-open')));
treePanel.toggleAttribute('data-closed', storage.get('seediff:tree') === 'closed');
syncTreeToggle();
wide.addEventListener('change', syncTreeToggle);
treeToggle.addEventListener('click', () => {
  if (wide.matches) storage.set('seediff:tree', treePanel.toggleAttribute('data-closed') ? 'closed' : 'open');
  else treePanel.toggleAttribute('data-open');
  syncTreeToggle();
});

// Wiring

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-style]'))
  button.addEventListener('click', () => {
    style = button.dataset.style as typeof style;
    storage.set('seediff:style', style);
    syncLayout();
  });
$('wrap').addEventListener('change', () => {
  wrap = ($('wrap') as HTMLInputElement).checked;
  storage.set('seediff:wrap', String(wrap));
  syncLayout();
});
$('ws').addEventListener('change', () => {
  ws = ($('ws') as HTMLInputElement).checked;
  storage.set('seediff:ws', String(ws));
  syncWhitespace();
  view.setItems(shown.map(item));
});
phone.addEventListener('change', syncLayout);
const system = matchMedia('(prefers-color-scheme: dark)');
system.addEventListener('change', () => {
  if (!storage.get('seediff:theme')) setTheme(system.matches);
});
function setTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  view.setOptions(options());
  view.render(true);
}
function toggleTheme() {
  storage.set('seediff:theme', isDark() ? 'light' : 'dark');
  setTheme(!isDark());
}
$('theme').addEventListener('click', toggleTheme);
narrow.addEventListener('change', syncLayout);

let frame = 0;
view.subscribeToScroll((scrollTop) => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const root = $('diffs');
    let id: string | undefined = shown[0]?.id;
    if (scrollTop >= root.scrollHeight - root.clientHeight - 1) {
      const top = current === undefined ? undefined : view.getTopForItem(current);
      id = top !== undefined && top >= scrollTop - 1 ? current : shown.at(-1)?.id;
    }
    else for (const e of shown) {
      const top = view.getTopForItem(e.id);
      if (top === undefined || top > scrollTop + 1) break;
      id = e.id;
    }
    setCurrent(id);
  });
});

const shortcuts = $('shortcuts') as HTMLDialogElement;
for (const b of document.querySelectorAll('[data-shortcuts]')) b.addEventListener('click', () => shortcuts.showModal());
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
if (!mac) for (const k of shortcuts.querySelectorAll('[data-mod]')) k.textContent = 'Ctrl';

addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'd') {
    ev.preventDefault();
    toggleTheme();
    return;
  }
  if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'b') {
    ev.preventDefault();
    treeToggle.click();
    return;
  }
  if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat && ev.key === 'v') return;
  if ((ev.target as HTMLElement).closest?.('input:not([type=checkbox]), textarea, select, [contenteditable]')) return;
  if (ev.key === '/' && !shortcuts.open) {
    ev.preventDefault();
    if (getComputedStyle(treePanel).display === 'none') treeToggle.click();
    filter.focus();
    return;
  }
  if (ev.key === '?') {
    if (shortcuts.open) shortcuts.close();
    else shortcuts.showModal();
    return;
  }
  if (shortcuts.open) return;
  const index = shown.findIndex((e) => e.id === current);
  if (ev.key === 'j' || ev.key === 'k') {
    const top = current === undefined ? undefined : view.getTopForItem(current);
    const target = ev.key === 'j' ? shown[index + 1] : top !== undefined && $('diffs').scrollTop > top + 2 ? shown[index] : shown[index - 1];
    if (target) go(target.id);
  } else if (ev.key === 'v' && current) toggleViewed(byId.get(current)!);
  else if (ev.key === 'Escape' && treePanel.hasAttribute('data-open')) closeTree();
  else if (ev.key === 's' && !phone.matches) {
    style = style === 'split' ? 'unified' : 'split';
    storage.set('seediff:style', style);
    syncLayout();
  } else return;
  ev.preventDefault();
});

const filter = $('filter') as HTMLInputElement;
const extOf = (id: string) => {
  const name = id.slice(id.lastIndexOf('/') + 1);
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i).toLowerCase() : '';
};
const hiddenExts = new Set<string>();
let hideViewed = storage.get('seediff:hide-viewed') === 'true';
function applyFilter() {
  const q = filter.value.trim().toLowerCase();
  shown = entries.filter((e) => (!q || e.id.toLowerCase().includes(q)) && !hiddenExts.has(extOf(e.id)) && !(hideViewed && isViewed(e)));
  $('filters-toggle').toggleAttribute('data-active', hiddenExts.size > 0 || hideViewed);
  for (const [id, row] of treeRows) row.parentElement!.hidden = !shown.includes(byId.get(id)!);
  for (const li of [...$('tree').querySelectorAll<HTMLElement>('li:has(> ul)')].reverse()) li.hidden = !li.querySelector(':scope > ul > li:not([hidden])');
  $('no-match').hidden = !!shown.length;
  view.setItems(shown.map(item));
  setCurrent(shown[0]?.id);
}
filter.addEventListener('input', applyFilter);
filter.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && filter.value) {
    ev.stopPropagation();
    filter.value = '';
    applyFilter();
  } else if (ev.key === 'Escape') filter.blur();
  else if (ev.key === 'Enter' && shown[0]) {
    go(shown[0].id);
    filter.blur();
    closeTree();
  }
});

const exts = new Map<string, number>();
for (const e of entries) exts.set(extOf(e.id), (exts.get(extOf(e.id)) ?? 0) + 1);
for (const [ext, count] of [...exts].sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)))) {
  const row = ($('ext-row') as HTMLTemplateElement).content.firstElementChild!.cloneNode(true) as HTMLElement;
  row.querySelector('[data-name]')!.textContent = ext || 'No extension';
  row.querySelector('[data-count]')!.textContent = String(count);
  const input = row.querySelector('input')!;
  input.checked = true;
  input.addEventListener('change', () => {
    if (input.checked) hiddenExts.delete(ext);
    else hiddenExts.add(ext);
    applyFilter();
  });
  $('ext-list').append(row);
}
const showViewed = $('show-viewed') as HTMLInputElement;
showViewed.checked = !hideViewed;
showViewed.addEventListener('change', () => {
  hideViewed = !showViewed.checked;
  storage.set('seediff:hide-viewed', String(hideViewed));
  applyFilter();
});

const tree = buildTree();
const order: Entry[] = [];
(function walk(node: TreeNode) {
  node.dirs.forEach(walk);
  order.push(...node.files);
})(tree);
const rank = new Map(order.map((e, i) => [e, i]));
entries.sort((a, b) => rank.get(a)! - rank.get(b)!);
renderTree(tree, 0, $('tree'));
shown = entries;
syncNotes();
syncWhitespace();
setCurrent(entries[0]?.id);
syncProgress();
view.setup($('diffs'));
applyFilter();
syncLayout();
