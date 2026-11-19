import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    doc, 
    deleteDoc, 
    updateDoc,
    query,
    orderBy,
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ===================================================
// 1. CONFIGURACIÓN DE FIREBASE Y CLOUDINARY
// ===================================================
const firebaseConfig = {
    apiKey: "AIzaSyB0y4QcQ3OEgETf8Yf03JSYy4X3COlNjew", // Tu API Key real
    authDomain: "tu-proyecto.firebaseapp.com",
    projectId: "un-libro-de-gordi", // El ID real de tu proyecto
    storageBucket: "tu-proyecto.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef..."
};

// ☁️ CLOUDINARY
const CLOUDINARY_CLOUD_NAME = "fceja58x"; 
const CLOUDINARY_UPLOAD_PRESET = "gorditos";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Estado global
let memoriesData = [];
let currentPageIndex = 0;
let editingMemoryId = null;
let uploadedPhotoUrls = [];

// ===================================================
// 2. REFERENCIAS AL DOM
// ===================================================
const coverEl = document.getElementById("cover");
const openBtn = document.getElementById("open-btn");
const bookContainer = document.getElementById("book-container");
const pagesWrapper = document.getElementById("pages-wrapper");

// Modales
const addMemoryBtn = document.getElementById("add-memory-btn");
const modalForm = document.getElementById("modal-form");
const memoryForm = document.getElementById("memory-form");
const cancelFormBtn = document.getElementById("cancel-form-btn");
const closeHeaderBtn = document.getElementById("close-modal-btn") || document.querySelector(".close-modal") || document.querySelector(".btn-close");
const modalTitle = document.getElementById("modal-title");

// Inputs del Formulario
const inputTitle = document.getElementById("memory-title");
const inputDate = document.getElementById("memory-date");
const inputLocation = document.getElementById("memory-location");
const inputDesc = document.getElementById("memory-desc");
const inputRating = document.getElementById("memory-rating");
const inputPreset = document.getElementById("memory-preset");
const inputPhotosUrl = document.getElementById("memory-photos");
const inputFood = document.getElementById("memory-food");

// ===================================================
// 3. APERTURA DEL LIBRO Y CONTROL DE MODAL
// ===================================================
function openBook() {
    if (coverEl) coverEl.classList.add("hidden");
    if (bookContainer) bookContainer.classList.remove("hidden");
}

if (coverEl) coverEl.addEventListener("click", openBook);
if (openBtn) {
    openBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openBook();
    });
}

// Función global de cierre de Modal (Reparada)
window.closeModal = function() {
    const modal = document.getElementById("modal-form") || document.querySelector(".modal");
    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "none";
    }
};

function resetFormState() {
    if (memoryForm) memoryForm.reset();
    uploadedPhotoUrls = [];
    editingMemoryId = null;
}

// Escuchas para cerrar
if (cancelFormBtn) cancelFormBtn.addEventListener("click", () => { resetFormState(); window.closeModal(); });
if (closeHeaderBtn) closeHeaderBtn.addEventListener("click", () => { resetFormState(); window.closeModal(); });

// ===================================================
// 4. ESCUCHA EN TIEMPO REAL FIRESTORE
// ===================================================
const q = query(collection(db, "memories"), orderBy("date", "asc"));
onSnapshot(q, (snapshot) => {
    memoriesData = [];
    snapshot.forEach((docSnap) => {
        memoriesData.push({ id: docSnap.id, ...docSnap.data() });
    });
    renderBookPages();
}, (error) => {
    console.error("Error en conexión Firestore:", error);
});

// ===================================================
// 5. RENDERIZADO DE PÁGINAS
// ===================================================
function renderBookPages() {
    if (!pagesWrapper) return;
    pagesWrapper.innerHTML = "";

    if (memoriesData.length === 0) {
        pagesWrapper.innerHTML = `
            <div class="page active page-preset-1">
                <div class="page-header">
                    <span class="page-number">Página 1</span>
                </div>
                <div class="page-title-banner">
                    <h2>Nuestra biblioteca de comidas 🐷🐷</h2>
                </div>
                <div class="memory-note-box" style="text-align:center; margin-top: 30px;">
                    <p>Todavía no hay recuerdos registrados.</p>
                    <p style="font-size: 1.1rem; margin-top: 10px;">Hacé clic en <strong>"+ Agregar Recuerdo"</strong> para cargar tu primera salida. ✨</p>
                </div>
            </div>
        `;
        return;
    }

    if (currentPageIndex >= memoriesData.length) currentPageIndex = memoriesData.length - 1;
    if (currentPageIndex < 0) currentPageIndex = 0;

    memoriesData.forEach((data, index) => {
        const pageEl = document.createElement("div");
        const presetClass = data.preset ? `page-preset-${data.preset}` : 'page-preset-1';
        
        pageEl.className = `page ${index === currentPageIndex ? "active" : ""} ${presetClass}`;

        // Galería de fotos
        let photosHTML = "";
        const validPhotos = (data.photos || []).filter(url => url && typeof url === 'string' && url.trim().length > 0);

        if (validPhotos.length > 0) {
            const isSingle = validPhotos.length === 1;
            photosHTML = `<div class="scrapbook-gallery ${isSingle ? 'single-photo' : ''}">`;
            validPhotos.forEach((url) => {
                photosHTML += `
                    <div class="polaroid-frame" onclick="window.openLightbox('${url.trim()}')">
                        <img src="${url.trim()}" alt="Foto recuerdo" loading="lazy" onError="this.src='https://via.placeholder.com/300x200?text=Error+en+Imagen'">
                    </div>
                `;
            });
            photosHTML += `</div>`;
        } else {
            photosHTML = `
                <div style="border: 2px dashed #c0b2a3; padding: 25px; text-align: center; border-radius: 8px; color: #8C7A6B; width: 100%;">
                    📷 Sin imagen adjunta
                </div>
            `;
        }

        // Ticket del Menú
        let foodHTML = "";
        if (data.food && Array.isArray(data.food) && data.food.length > 0 && data.food.some(f => f.trim())) {
            foodHTML = `
                <div class="menu-receipt">
                    <div class="receipt-header">☕ ¿QUÉ PROBAMOS?</div>
                    <ul>
                        ${data.food.filter(f => f.trim()).map(item => `<li><span class="bullet">✦</span> ${item}</li>`).join("")}
                    </ul>
                </div>
            `;
        }

        const rating = parseInt(data.rating) || 5;
        const heartsHTML = "❤️".repeat(rating) + "🤍".repeat(5 - rating);
        const locationHTML = data.location ? `<div class="memory-location-tag">📍 ${data.location}</div>` : "";

        // Nota / Descripción
        let noteHTML = "";
        if (data.description && data.description.trim().length > 0) {
            noteHTML = `
                <div class="memory-note-box">
                    <p>${data.description}</p>
                    <div class="hearts-rating">${heartsHTML}</div>
                </div>
            `;
        } else {
            noteHTML = `<div class="hearts-rating" style="text-align: right; width: 100%; font-size: 1.2rem;">${heartsHTML}</div>`;
        }

        pageEl.innerHTML = `
            <span class="scrapbook-sticker sticker-right-top">🌿</span>
            <span class="scrapbook-sticker sticker-left-bottom">✨</span>

            <div class="page-header">
                <span class="page-number">Página ${index + 1}</span>
                <div class="header-actions">
                    <button type="button" class="btn-edit-action" onclick="window.openEditModal('${data.id}')">✏️ Editar</button>
                    <button type="button" class="btn-delete-action" onclick="window.deleteMemory('${data.id}')">🗑️ Eliminar</button>
                </div>
            </div>

            <div class="page-title-banner">
                <h2>${data.title || 'Sin Título'}</h2>
                <span class="date">${data.date || ''}</span>
                ${locationHTML}
            </div>

            <div class="page-body-grid">
                <div class="grid-col-photos">
                    ${photosHTML}
                </div>
                <div class="grid-col-details">
                    ${foodHTML}
                    ${noteHTML}
                </div>
            </div>
        `;

        pagesWrapper.appendChild(pageEl);
    });
}

// ===================================================
// 6. ACCIONES GLOBALES (EDITAR, ELIMINAR, PAGINAR)
// ===================================================
window.changePage = function(direction) {
    const newIndex = currentPageIndex + direction;
    if (newIndex >= 0 && newIndex < memoriesData.length) {
        currentPageIndex = newIndex;
        renderBookPages();
    }
};

if (addMemoryBtn) {
    addMemoryBtn.addEventListener("click", () => {
        resetFormState();
        if (modalTitle) modalTitle.innerText = "Agregar Recuerdo";
        const modal = document.getElementById("modal-form") || document.querySelector(".modal");
        if (modal) {
            modal.classList.remove("hidden");
            modal.style.display = "flex";
        }
    });
}

window.openEditModal = function(id) {
    const memory = memoriesData.find(m => m.id === id);
    if (!memory) return;

    editingMemoryId = id;
    resetFormState();

    if (modalTitle) modalTitle.innerText = "Editar Recuerdo";
    
    if (inputTitle) inputTitle.value = memory.title || "";
    if (inputDate) inputDate.value = memory.date || "";
    if (inputLocation) inputLocation.value = memory.location || "";
    if (inputDesc) inputDesc.value = memory.description || "";
    if (inputRating) inputRating.value = memory.rating || "5";
    if (inputPreset) inputPreset.value = memory.preset || "1";
    if (inputPhotosUrl) inputPhotosUrl.value = memory.photos ? memory.photos.join(", ") : "";
    if (inputFood) inputFood.value = memory.food ? memory.food.join(", ") : "";

    if (memory.photos && Array.isArray(memory.photos)) {
        uploadedPhotoUrls = [...memory.photos];
    }

    const modal = document.getElementById("modal-form") || document.querySelector(".modal");
    if (modal) {
        modal.classList.remove("hidden");
        modal.style.display = "flex";
    }
};

window.deleteMemory = async function(id) {
    if (confirm("¿Estás seguro/a de eliminar este recuerdo?")) {
        try {
            await deleteDoc(doc(db, "memories", id));
        } catch (err) {
            console.error("Error al borrar:", err);
        }
    }
};

window.openLightbox = function(url) {
    const overlay = document.createElement("div");
    overlay.className = "lightbox-overlay";
    overlay.onclick = () => overlay.remove();

    overlay.innerHTML = `
        <div class="lightbox-content" onclick="event.stopPropagation()">
            <span class="lightbox-close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            <div class="lightbox-polaroid">
                <img src="${url}" alt="Recuerdo ampliado">
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
};

// ===================================================
// 7. ENVÍO DEL FORMULARIO CON SUBIDA Y CIERRE
// ===================================================
// ===================================================
// ENVÍO DEL FORMULARIO (CREAR / EDITAR RECUERDO)
// ===================================================
if (memoryForm) {
    memoryForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Referencias de lectura seguras
        const inputTitle = document.getElementById("memory-title");
        const inputDate = document.getElementById("memory-date");
        const inputLocation = document.getElementById("memory-location");
        const inputDesc = document.getElementById("memory-desc") || document.getElementById("memory-text");
        const inputRating = document.getElementById("memory-rating");
        const inputFood = document.getElementById("memory-food");
        const inputFileInput = document.getElementById("memory-file-input");

        // Subir fotos a Cloudinary si se seleccionaron archivos nuevos
        let finalPhotoUrls = [];
        if (inputFileInput && inputFileInput.files.length > 0) {
            try {
                // Si tenés una función para subir fotos a Cloudinary, se ejecuta acá
                if (typeof uploadPhotosToCloudinary === "function") {
                    finalPhotoUrls = await uploadPhotosToCloudinary(inputFileInput.files);
                }
            } catch (err) {
                console.error("Error al subir fotos:", err);
            }
        }

        // Armar el objeto del recuerdo garantizando que no se pierda ningún campo
        const memoryPayload = {
            title: inputTitle ? inputTitle.value.trim() || "Sin Título" : "Sin Título",
            date: inputDate ? inputDate.value || new Date().toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            location: inputLocation ? inputLocation.value.trim() : "",
            description: inputDesc ? inputDesc.value.trim() : "",
            rating: inputRating ? inputRating.value : "5",
            photos: finalPhotoUrls.length > 0 ? finalPhotoUrls : (editingMemoryId ? currentEditingPhotos : []),
            food: inputFood && inputFood.value ? inputFood.value.split(",").map(i => i.trim()).filter(i => i.length > 0) : [],
            updatedAt: new Date().toISOString()
        };

        try {
            // Guardar en Firestore (Crear o Actualizar)
            if (editingMemoryId) {
                await updateDoc(doc(db, "memories", editingMemoryId), memoryPayload);
            } else {
                await addDoc(collection(db, "memories"), memoryPayload);
            }

            // Cerrar el modal y resetear el formulario
            modalForm.classList.add("hidden");
            memoryForm.reset();
            editingMemoryId = null;

            // Recargar los recuerdos para reflejar los cambios
            if (typeof fetchMemories === "function") {
                fetchMemories();
            }
        } catch (error) {
            console.error("Error al guardar el recuerdo:", error);
            alert("Hubo un error al guardar. Revisa la consola.");
        }
    });
 // ===================================================
// CONTADOR COMPACTO EN TIEMPO REAL
// ===================================================
const START_DATE_TIME = new Date("2026-08-07T00:00:00"); 

function startLiveTimer() {
    function updateTimer() {
        const now = new Date();
        const diff = now - START_DATE_TIME;

        if (diff < 0) return;

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
        const minutes = String(Math.floor((diff / 1000 / 60) % 60)).padStart(2, '0');
        const seconds = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');

        const timerEl = document.getElementById("timer-compact");
        if (timerEl) {
            timerEl.innerText = `${days} días, ${hours}:${minutes}:${seconds}`;
        }
    }

    updateTimer();
    setInterval(updateTimer, 1000);
}

document.addEventListener("DOMContentLoaded", startLiveTimer);
startLiveTimer();
}
