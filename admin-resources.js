import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getDatabase, ref, set, push, onValue, remove } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";

// Firebase config (same as other files)
const firebaseConfig = {
  apiKey: "AIzaSyBw9ZTVtz20p-Q6su5hVMHP0JrI4xmiL54",
  authDomain: "classmate-2c272.firebaseapp.com",
  projectId: "classmate-2c272",
  storageBucket: "classmate-2c272.firebasestorage.app",
  messagingSenderId: "259430838635",
  appId: "1:259430838635:web:a49e703aad79f7fdb81c2e",
  measurementId: "G-TJ6D20JK8F"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const auth = getAuth(app);

// Cloudinary settings - ensure upload preset exists and allows unsigned uploads, or adapt to your flow
const cloudName = "dbspyyci2";
const uploadPreset = "question_upload"; // you can create a separate preset for resources if preferred

// Admin UIDs - keep this list in sync with admin.js
const ADMIN_UIDS = [ /* add admin UIDs here e.g. 'abc123UID' */ ];

// DOM
const resType = document.getElementById('resType');
const pdfRow = document.getElementById('pdfRow');
const linkRow = document.getElementById('linkRow');
const resFile = document.getElementById('resFile');
const pdfPreview = document.getElementById('pdfPreview');
const resourceMessage = document.getElementById('resourceMessage');
const saveBtn = document.getElementById('saveResource');
const listSection = document.querySelector('#list > div');

let currentUser = null;

function updateFormByType() {
  const type = resType.value;
  pdfRow.style.display = (type === 'pdf') ? 'block' : 'none';
  linkRow.style.display = (type === 'video' || type === 'link') ? 'block' : 'none';
}

resType.addEventListener('change', updateFormByType);
updateFormByType();

resFile?.addEventListener('change', function () {
  const f = this.files && this.files[0];
  if (!f) { pdfPreview.textContent = ''; return; }
  pdfPreview.textContent = `Selected file: ${f.name} (${Math.round(f.size/1024)} KB)`;
});

// render resource list (reads all resources)
let currentResources = {};

function renderResources(items) {
  const container = document.createElement('div');
  container.style.display = 'grid';
  container.style.gap = '0.6rem';

  const keys = Object.keys(items || {});
  if (!keys.length) {
    container.innerHTML = `<div style="background:#fff;padding:10px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.04)">No resources yet.</div>`;
    return container;
  }

  for (const k of keys) {
    const r = items[k];
    const el = document.createElement('div');
    el.style.background = '#fff';
    el.style.padding = '10px';
    el.style.borderRadius = '8px';
    el.style.boxShadow = '0 4px 12px rgba(0,0,0,0.04)';

    const title = document.createElement('strong');
    title.textContent = r.title || 'Untitled';

    const meta = document.createElement('div');
    meta.style.color = '#6b7280';
    if (r.type === 'pdf') meta.textContent = `PDF • ${r.addedBy || 'admin'}`;
    else if (r.type === 'video') meta.textContent = `Video • ${r.addedBy || 'admin'}`;
    else meta.textContent = `${r.type} • ${r.addedBy || 'admin'}`;

    const actions = document.createElement('div');
    actions.style.marginTop = '6px';
    if (r.fileURL) {
      const a = document.createElement('a');
      a.href = r.fileURL;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Open File';
      a.style.color = '#0b6eff';
      actions.appendChild(a);
    }
    if (r.link && !r.fileURL) {
      const a = document.createElement('a');
      a.href = r.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Open Link';
      a.style.color = '#0b6eff';
      actions.appendChild(a);
    }

    // Remove button (admin only)
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remove';
    removeBtn.style.marginLeft = '8px';
    removeBtn.style.background = '#ef4444';
    removeBtn.style.color = '#fff';
    removeBtn.style.border = 'none';
    removeBtn.style.padding = '6px 8px';
    removeBtn.style.borderRadius = '6px';
    removeBtn.style.cursor = 'pointer';
    removeBtn.addEventListener('click', () => deleteResource(k, r));
    actions.appendChild(removeBtn);

    el.appendChild(title);
    el.appendChild(meta);
    el.appendChild(actions);

    container.appendChild(el);
  }

  return container;
}

// listen for resources changes
const resourcesRef = ref(database, 'resources');
onValue(resourcesRef, (snap) => {
  currentResources = snap.val() || {};
  updateResourceList();
});

// Search handling
const searchInput = document.getElementById('resourceSearch');
const clearSearch = document.getElementById('clearSearch');
let searchTimer = null;

function matchesFilter(resource, q) {
  if (!q) return true;
  q = q.toLowerCase();
  const fields = [resource.title, resource.description, resource.type, resource.fileName, resource.link];
  return fields.some(f => (f || '').toString().toLowerCase().includes(q));
}

function updateResourceList(filter) {
  filter = (typeof filter === 'string') ? filter.trim() : (searchInput ? searchInput.value.trim() : '');
  const items = currentResources || {};
  const filtered = {};
  for (const k of Object.keys(items)) {
    const r = items[k];
    if (!r) continue;
    if (matchesFilter(r, filter)) filtered[k] = r;
  }
  const container = renderResources(filtered);
  const listHolder = document.getElementById('resourceListHolder') || document.querySelector('#list');
  if (listHolder) {
    // replace previous content
    listHolder.innerHTML = '';
    listHolder.appendChild(container);
  }
}

if (searchInput) {
  searchInput.addEventListener('input', () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => updateResourceList(searchInput.value), 180);
  });
}

if (clearSearch) {
  clearSearch.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    updateResourceList('');
  });
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (!user) {
    alert('You must sign in as admin to add resources.');
    window.location.href = 'login.html';
    return;
  }
  if (ADMIN_UIDS.length > 0 && !ADMIN_UIDS.includes(user.uid)) {
    alert('Access denied: you are not an admin.');
    window.location.href = 'login.html';
    return;
  }
});

// Delete resource metadata from Realtime Database
async function deleteResource(id, resource) {
  if (!currentUser) {
    alert('You must be signed in as an admin to remove resources.');
    return;
  }
  if (ADMIN_UIDS.length > 0 && !ADMIN_UIDS.includes(currentUser.uid)) {
    alert('Access denied: you are not an admin.');
    return;
  }

  const title = (resource && resource.title) ? resource.title : 'this resource';
  const ok = confirm(`Are you sure you want to remove "${title}"? This will remove the resource entry from the database. The uploaded file (if any) will NOT be deleted from Cloudinary via this client.`);
  if (!ok) return;

  try {
    resourceMessage.style.color = '#6b7280';
    resourceMessage.textContent = 'Removing resource...';
    await remove(ref(database, `resources/${id}`));
    // update local cache & UI (onValue listener will also update, but do optimistic update)
    if (currentResources && currentResources[id]) delete currentResources[id];
    updateResourceList();
    resourceMessage.style.color = '#0b6eff';
    resourceMessage.textContent = `Resource '${title}' removed.`;
    setTimeout(() => { resourceMessage.textContent = ''; }, 1800);
  } catch (err) {
    console.error('Failed to remove resource', err);
    resourceMessage.style.color = '#e55353';
    resourceMessage.textContent = 'Failed to remove resource. See console for details.';
  }
}

async function uploadToCloudinary(file) {
  const uploadURL = `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'resources');

  const res = await fetch(uploadURL, { method: 'POST', body: formData });
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || 'Upload failed');
  return data;
}

saveBtn.addEventListener('click', async () => {
  resourceMessage.style.color = '#6b7280';
  resourceMessage.textContent = '';
  const title = document.getElementById('resTitle').value.trim();
  const type = resType.value;
  const desc = document.getElementById('resDesc').value.trim();
  const link = document.getElementById('resLink').value.trim();
  const file = resFile?.files?.[0];

  if (!title) { resourceMessage.textContent = 'Please provide a title.'; return; }
  if (type === 'pdf' && !file) { resourceMessage.textContent = 'Please upload a PDF file.'; return; }
  if ((type === 'video' || type === 'link') && !link) { resourceMessage.textContent = 'Please provide a URL.'; return; }

  try {
    let fileURL = null;
    let fileName = null;
    let fileType = null;
    if (type === 'pdf' && file) {
      resourceMessage.textContent = 'Uploading file... please wait.';
      const uploadResult = await uploadToCloudinary(file);
      fileURL = uploadResult.secure_url;
      fileName = uploadResult.original_filename || file.name;
      fileType = file.type;
    }

    const newRef = push(ref(database, 'resources'));
    const payload = {
      title,
      type,
      description: desc || null,
      link: (type === 'video' || type === 'link') ? link : null,
      fileURL: fileURL || null,
      fileName: fileName || null,
      fileType: fileType || null,
      addedBy: currentUser.uid,
      timestamp: new Date().toISOString(),
      approved: true,
      status: 'published'
    };

    await set(newRef, payload);
    resourceMessage.style.color = '#0b6eff';
    resourceMessage.textContent = `Resource '${title}' uploaded and saved.`;
    setTimeout(() => {
      document.getElementById('resourceForm').reset();
      updateFormByType();
      pdfPreview.textContent = '';
      resourceMessage.style.color = '#6b7280';
    }, 1200);
  } catch (err) {
    console.error(err);
    resourceMessage.style.color = '#e55353';
    resourceMessage.textContent = 'Upload failed. Check console and try again.';
  }
});

export {}; // module
