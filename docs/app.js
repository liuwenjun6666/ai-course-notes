function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function lectureLabel(lecture) {
  if (lecture === '1') return '第一讲';
  if (lecture === '2') return '第二讲';
  if (lecture === '3') return '第三讲';
  return '通用';
}

const STATIC_MODE = window.AI_NOTES_STATIC === true;
const STORAGE_KEY = 'ai-course-notes-v1';

function loadStaticNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // localStorage may be unavailable in private browsing.
  }
  const seed = [{
    id: 'welcome-note',
    title: '欢迎使用课程笔记',
    content: '这是一条示例笔记。点击右上角“我的笔记”，你可以新增、编辑或删除自己的笔记内容。',
    lecture: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore storage failures.
  }
  return seed;
}

function saveStaticNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage failures.
  }
}

function staticApi(pathname, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const url = new URL(pathname, 'https://static.local');
  const notes = loadStaticNotes();

  if (url.pathname === '/api/notes' && method === 'GET') {
    const lecture = url.searchParams.get('lecture') || '';
    return notes
      .filter((n) => !lecture || n.lecture === lecture)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  if (url.pathname === '/api/notes' && method === 'POST') {
    const input = JSON.parse(options.body || '{}');
    const title = String(input.title || '').trim().slice(0, 200);
    const content = String(input.content || '').trim().slice(0, 20000);
    if (!title && !content) throw new Error('标题和内容至少填写一项。');
    const now = Date.now();
    const note = {
      id: now.toString(36) + Math.random().toString(36).slice(2, 8),
      title: title || '未命名笔记',
      content,
      lecture: ['', '1', '2', '3'].includes(input.lecture) ? input.lecture : '',
      createdAt: now,
      updatedAt: now,
    };
    notes.push(note);
    saveStaticNotes(notes);
    return note;
  }

  const match = url.pathname.match(/^\/api\/notes\/([A-Za-z0-9]+)$/);
  if (match) {
    const id = match[1];
    const index = notes.findIndex((n) => n.id === id);
    if (index === -1) throw new Error('没有找到这条笔记。');
    if (method === 'DELETE') {
      const [removed] = notes.splice(index, 1);
      saveStaticNotes(notes);
      return removed;
    }
    if (method === 'PUT') {
      const input = JSON.parse(options.body || '{}');
      const title = String(input.title || '').trim().slice(0, 200);
      const content = String(input.content || '').trim().slice(0, 20000);
      if (!title && !content) throw new Error('标题和内容至少填写一项。');
      notes[index] = {
        ...notes[index],
        title: title || '未命名笔记',
        content,
        lecture: ['', '1', '2', '3'].includes(input.lecture) ? input.lecture : '',
        updatedAt: Date.now(),
      };
      saveStaticNotes(notes);
      return notes[index];
    }
  }

  throw new Error('接口不存在。');
}

async function api(pathname, options) {
  if (STATIC_MODE) {
    return staticApi(pathname, options);
  }
  const res = await fetch(pathname, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error((data && data.error) || '请求失败，请稍后再试。');
  }
  return data;
}

function noteCard(note) {
  const tagClass = note.lecture ? '' : 'general';
  return `
    <article class="note" data-id="${escapeHtml(note.id)}">
      <div class="note-head">
        <div class="note-title">${escapeHtml(note.title)}</div>
        <span class="tag ${tagClass}">${escapeHtml(lectureLabel(note.lecture))}</span>
      </div>
      <p class="note-meta">更新于 ${escapeHtml(formatDate(note.updatedAt || note.createdAt))}</p>
      <p class="note-content">${escapeHtml(note.content)}</p>
      <div class="note-actions">
        <button class="ghost" data-action="edit">编辑</button>
        <button class="danger" data-action="delete">删除</button>
      </div>
    </article>`;
}

function renderNotes(container, notes) {
  if (!container) return;
  if (!notes.length) {
    container.innerHTML = '<div class="empty">这里还没有笔记，写下第一条吧。</div>';
    return;
  }
  container.innerHTML = notes.map(noteCard).join('');
}

// 通用笔记页
const notesPage = document.getElementById('notes-page');
if (notesPage) {
  const form = document.getElementById('note-form');
  const titleInput = document.getElementById('note-title');
  const lectureInput = document.getElementById('note-lecture');
  const contentInput = document.getElementById('note-content');
  const submitBtn = document.getElementById('note-submit');
  const cancelBtn = document.getElementById('note-cancel');
  const list = document.getElementById('note-list');
  const formTitle = document.getElementById('form-title');
  let editingId = null;

  async function load() {
    try {
      const notes = await api('/api/notes');
      renderNotes(list, notes);
    } catch (err) {
      list.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  function resetForm() {
    editingId = null;
    formTitle.textContent = '新增笔记';
    submitBtn.textContent = '保存笔记';
    cancelBtn.style.display = 'none';
    form.reset();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      title: titleInput.value,
      lecture: lectureInput.value,
      content: contentInput.value,
    };
    submitBtn.disabled = true;
    try {
      if (editingId) {
        await api(`/api/notes/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await api('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      resetForm();
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  list.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const card = btn.closest('.note');
    const id = card.dataset.id;
    const action = btn.dataset.action;

    if (action === 'delete') {
      if (!confirm('确定删除这条笔记吗？')) return;
      try {
        await api(`/api/notes/${id}`, { method: 'DELETE' });
        if (editingId === id) resetForm();
        await load();
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    if (action === 'edit') {
      try {
        const notes = await api('/api/notes');
        const note = notes.find((n) => n.id === id);
        if (!note) return;
        editingId = note.id;
        formTitle.textContent = '编辑笔记';
        submitBtn.textContent = '更新笔记';
        cancelBtn.style.display = 'inline-block';
        titleInput.value = note.title;
        lectureInput.value = note.lecture;
        contentInput.value = note.content;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        alert(err.message);
      }
    }
  });

  cancelBtn.addEventListener('click', resetForm);
  load();
}

// 讲义页内嵌的笔记区
const lectureNoteRoot = document.getElementById('lecture-notes');
if (lectureNoteRoot) {
  const lecture = lectureNoteRoot.dataset.lecture || '';
  const list = document.getElementById('lecture-note-list');
  const form = document.getElementById('lecture-note-form');
  const titleInput = document.getElementById('lecture-note-title');
  const contentInput = document.getElementById('lecture-note-content');

  async function load() {
    try {
      const notes = await api(`/api/notes?lecture=${encodeURIComponent(lecture)}`);
      renderNotes(list, notes);
    } catch (err) {
      list.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: titleInput.value,
          content: contentInput.value,
          lecture,
        }),
      });
      form.reset();
      await load();
    } catch (err) {
      alert(err.message);
    }
  });

  list.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const card = btn.closest('.note');
    if (!card) return;
    const id = card.dataset.id;
    if (btn.dataset.action === 'delete') {
      if (!confirm('确定删除这条笔记吗？')) return;
      try {
        await api(`/api/notes/${id}`, { method: 'DELETE' });
        await load();
      } catch (err) {
        alert(err.message);
      }
    } else if (btn.dataset.action === 'edit') {
      const note = await api('/api/notes');
      const current = note.find((n) => n.id === id);
      if (current) {
        titleInput.value = current.title;
        contentInput.value = current.content;
        window.scrollTo({ top: form.offsetTop, behavior: 'smooth' });
      }
    }
  });

  load();
}
