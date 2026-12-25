import { CharacterProfile, StudioProject } from '../types/studio';
import { DEFAULT_CHARACTERS } from './catalog';
import { createStarterProject } from './studioMath';

const DB_NAME = 'ai-roblox-animation-studio';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_CHARACTERS = 'characters';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const projectStore = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        projectStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CHARACTERS)) {
        db.createObjectStore(STORE_CHARACTERS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB.'));
  });

  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Operasi IndexedDB gagal.'));
  });
}

export async function loadAllProjects(): Promise<StudioProject[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PROJECTS, 'readonly');
  const store = tx.objectStore(STORE_PROJECTS);
  const items = await requestToPromise<StudioProject[]>(store.getAll());
  if (items.length === 0) {
    const starter = createStarterProject();
    await saveProject(starter);
    return [starter];
  }
  return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function saveProject(project: StudioProject): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  const store = tx.objectStore(STORE_PROJECTS);
  await requestToPromise(store.put({ ...project, updatedAt: new Date().toISOString() }));
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  const store = tx.objectStore(STORE_PROJECTS);
  await requestToPromise(store.delete(id));
}

export async function loadAllCharacters(): Promise<CharacterProfile[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CHARACTERS, 'readonly');
  const store = tx.objectStore(STORE_CHARACTERS);
  const items = await requestToPromise<CharacterProfile[]>(store.getAll());
  if (items.length === 0) {
    await Promise.all(DEFAULT_CHARACTERS.map((char) => saveCharacter(char)));
    return DEFAULT_CHARACTERS;
  }
  return items;
}

export async function saveCharacter(character: CharacterProfile): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
  const store = tx.objectStore(STORE_CHARACTERS);
  await requestToPromise(store.put(character));
}

export async function deleteCharacter(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
  const store = tx.objectStore(STORE_CHARACTERS);
  await requestToPromise(store.delete(id));
}
