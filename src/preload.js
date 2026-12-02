const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("myInkDrop", {
  listNotebooks: () => ipcRenderer.invoke("documents:list-notebooks"),
  listNotes: (options) => ipcRenderer.invoke("documents:list-notes", options),
  getNote: (id) => ipcRenderer.invoke("documents:get-note", id),
  createNote: (options) => ipcRenderer.invoke("documents:create-note", options),
  saveNote: (note) => ipcRenderer.invoke("documents:save-note", note),
  setPinned: (id, pinned) => ipcRenderer.invoke("documents:set-pinned", { id, pinned }),
  setStatus: (id, status) => ipcRenderer.invoke("documents:set-status", { id, status }),
  listTags: () => ipcRenderer.invoke("documents:list-tags"),
  addTag: (noteId, name) => ipcRenderer.invoke("documents:add-tag", { noteId, name }),
  removeTag: (noteId, tagId) => ipcRenderer.invoke("documents:remove-tag", { noteId, tagId }),
});
