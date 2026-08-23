// Default Paper State
const defaultState = {
    schoolName: "The SkyLark Academy",
    schoolAddress: "51 Nawab Colony Opposite Girls College No.1, Okara",
    logo: "Skylark Logo.jpeg",
    class: "10TH",
    subject: "Computer Science",
    teacherName: "",
    paperTitle: "L3 Weekly Test",
    paperCode: "",
    examDate: "",
    timeAllowed: "30 Min",
    totalMarks: "15",
    
    objHeading: "OBJECTIVE PART",
    objInstruction: "Q1. Choose the correct answer.",
    marksPerMcq: 1,
    
    subjHeading: "SUBJECTIVE PART",
    shortQInstruction: "Q2. Write short answers of the following questions.",
    marksPerShortQ: 2,
    shortQsToAttempt: 4,
    
    longQInstruction: "Q3. Write detailed answers of the following questions.",
    
    mcqs: [],
    
    shortQs: [],
    
    longQs: [],
    
    settings: {
        showStudentName: true,
        showParentsSignature: true,
        showSyllabus: true,
        showObtainedMarks: true,
        showInvigilatorSign: true,
        showRemarks: true,
        mcqStyle: 'A',
        language: 'en',
        fontSize: '12',
        lineSpacing: '1.5',
        watermarkType: 'text',
        watermarkText: '',
        watermarkImage: null,
        watermarkOpacity: 80,
        watermarkWashout: true
    }
};

const app = {
    data: JSON.parse(JSON.stringify(defaultState)),
    zoomLevel: 1,
    currentPaperId: null,

    init() {
        // Initialize theme from local storage
        if(localStorage.getItem('theme') === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.documentElement.classList.add('dark');
            const icon = document.getElementById('dark-mode-icon');
            if (icon) {
                icon.classList.remove('fa-moon');
                icon.classList.add('fa-sun');
            }
        }

        // Try load draft
        const draft = localStorage.getItem('examDraft');
        if (draft) {
            try {
                this.data = { ...defaultState, ...JSON.parse(draft) };
            } catch(e) { console.error("Draft corrupted"); }
        }

        // Initial Renders
        this.syncFormFields();
        this.renderEditorLists();
        this.renderSavedPapers();
        this.renderPreview();
        this.autoScalePreview();
        
        // Window resize handler for preview scaling
        window.addEventListener('resize', () => this.autoScalePreview());
        
        // Set today's date if empty
        if(!this.data.examDate) {
            const today = new Date();
            const formatted = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
            this.data.examDate = formatted;
            document.getElementById('examDate').value = formatted;
            this.renderPreview();
        }
    },

    // Navigation
    switchTab(tabId) {
        document.querySelectorAll('.editor-section').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.editor-tab').forEach(el => {
            el.classList.remove('active-tab', 'bg-blue-100', 'text-primary');
            el.classList.add('text-slate-600');
        });
        
        document.getElementById(`section-${tabId}`).classList.remove('hidden');
        const btn = document.getElementById(`tab-${tabId}`);
        btn.classList.add('active-tab', 'bg-blue-100', 'text-primary');
        btn.classList.remove('text-slate-600');
    },

    // Data updates
    updateData(key, value) {
        this.data[key] = value;
        
        // Auto-calculate if mark-affecting fields are changed
        if (['marksPerMcq', 'marksPerShortQ', 'shortQsToAttempt'].includes(key)) {
            this.autoCalcMarks();
        } else {
            this.renderPreview();
            this.checkMarks();
        }
    },

    autoCalcMarks() {
        const d = this.data;
        const obj = d.mcqs.length * (parseFloat(d.marksPerMcq) || 0);
        const short = (parseFloat(d.shortQsToAttempt) || 0) * (parseFloat(d.marksPerShortQ) || 0);
        const long = d.longQs.reduce((s, q) => s + (parseFloat(q.marks) || 0), 0);
        const calcTotal = obj + short + long;
        
        this.data.totalMarks = calcTotal;
        const tmInput = document.getElementById('totalMarks');
        if (tmInput) tmInput.value = calcTotal;
        
        this.renderPreview();
        this.checkMarks();
    },

    updateSettings(key, value) {
        this.data.settings[key] = value;
        this.renderPreview();
    },

    handleLogoUpload(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                this.data.logo = event.target.result;
                document.getElementById('remove-logo-btn').classList.remove('hidden');
                const thumb = document.getElementById('logo-preview-thumb');
                if (thumb) {
                    thumb.src = this.data.logo;
                    thumb.classList.remove('hidden');
                    thumb.style.display = 'block';
                }
                this.renderPreview();
            };
            reader.readAsDataURL(file);
        }
    },

    removeLogo() {
        this.data.logo = null;
        document.getElementById('logoUpload').value = '';
        document.getElementById('remove-logo-btn').classList.add('hidden');
        const thumb = document.getElementById('logo-preview-thumb');
        if (thumb) {
            thumb.src = '';
            thumb.classList.add('hidden');
        }
        this.renderPreview();
    },

    // Watermark Image Handlers
    handleWmUpload(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                this.data.settings.watermarkImage = event.target.result;
                document.getElementById('remove-wm-img-btn').classList.remove('hidden');
                this.renderPreview();
            };
            reader.readAsDataURL(file);
        }
    },

    removeWmImage() {
        this.data.settings.watermarkImage = null;
        document.getElementById('wmImageUpload').value = '';
        document.getElementById('remove-wm-img-btn').classList.add('hidden');
        this.renderPreview();
    },

    syncWmUI() {
        const type = this.data.settings.watermarkType;
        if (type === 'image') {
            document.getElementById('wm-text-input').classList.add('hidden');
            document.getElementById('wm-img-input').classList.remove('hidden');
        } else {
            document.getElementById('wm-text-input').classList.remove('hidden');
            document.getElementById('wm-img-input').classList.add('hidden');
        }
    },

    // MCQ Functions
    addMCQ() {
        const newId = 'm' + Date.now();
        this.data.mcqs.push({ id: newId, q: "", options: ["", "", "", ""], ans: 0 });
        this.renderEditorLists();
        this.autoCalcMarks();
        // Scroll to bottom
        setTimeout(() => document.getElementById(`mcq-${newId}`).scrollIntoView({behavior: "smooth"}), 100);
    },
    
    updateMCQText(id, text) {
        const mcq = this.data.mcqs.find(m => m.id === id);
        if (mcq) { mcq.q = text; this.renderPreview(); }
    },
    
    updateMCQOption(id, optIndex, text) {
        const mcq = this.data.mcqs.find(m => m.id === id);
        if (mcq) { mcq.options[optIndex] = text; this.renderPreview(); }
    },

    deleteMCQ(id) {
        this.data.mcqs = this.data.mcqs.filter(m => m.id !== id);
        this.renderEditorLists();
        this.autoCalcMarks();
    },

    duplicateMCQ(id) {
        const mcq = this.data.mcqs.find(m => m.id === id);
        if (mcq) {
            const copy = JSON.parse(JSON.stringify(mcq));
            copy.id = 'm' + Date.now();
            const index = this.data.mcqs.findIndex(m => m.id === id);
            this.data.mcqs.splice(index + 1, 0, copy);
            this.renderEditorLists();
            this.autoCalcMarks();
        }
    },
    
    moveMCQ(id, dir) {
        const idx = this.data.mcqs.findIndex(m => m.id === id);
        if (idx < 0) return;
        if (dir === -1 && idx > 0) {
            const temp = this.data.mcqs[idx];
            this.data.mcqs[idx] = this.data.mcqs[idx - 1];
            this.data.mcqs[idx - 1] = temp;
        } else if (dir === 1 && idx < this.data.mcqs.length - 1) {
            const temp = this.data.mcqs[idx];
            this.data.mcqs[idx] = this.data.mcqs[idx + 1];
            this.data.mcqs[idx + 1] = temp;
        }
        this.renderEditorLists();
        this.renderPreview();
    },

    shuffleMCQs() {
        if (this.data.mcqs.length === 0) return;
        
        // Fisher-Yates shuffle algorithm for truly random reordering of questions
        for (let i = this.data.mcqs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.data.mcqs[i], this.data.mcqs[j]] = [this.data.mcqs[j], this.data.mcqs[i]];
        }

        // Fisher-Yates shuffle for options inside each question
        this.data.mcqs.forEach(mcq => {
            for (let i = mcq.options.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [mcq.options[i], mcq.options[j]] = [mcq.options[j], mcq.options[i]];
            }
        });
        
        this.renderEditorLists();
        this.renderPreview();
    },

    // Short Q Functions
    addShortQuestion() {
        const newId = 's' + Date.now();
        this.data.shortQs.push({ id: newId, q: "" });
        this.renderEditorLists();
        this.renderPreview();
    },

    updateShortQ(id, text) {
        const sq = this.data.shortQs.find(s => s.id === id);
        if (sq) { sq.q = text; this.renderPreview(); }
    },

    deleteShortQ(id) {
        this.data.shortQs = this.data.shortQs.filter(s => s.id !== id);
        this.renderEditorLists();
        this.renderPreview();
    },
    
    moveShortQ(id, dir) {
        const idx = this.data.shortQs.findIndex(s => s.id === id);
        if (idx < 0) return;
        if (dir === -1 && idx > 0) {
            const temp = this.data.shortQs[idx];
            this.data.shortQs[idx] = this.data.shortQs[idx - 1];
            this.data.shortQs[idx - 1] = temp;
        } else if (dir === 1 && idx < this.data.shortQs.length - 1) {
            const temp = this.data.shortQs[idx];
            this.data.shortQs[idx] = this.data.shortQs[idx + 1];
            this.data.shortQs[idx + 1] = temp;
        }
        this.renderEditorLists();
        this.renderPreview();
    },

    // Long Q Functions
    addLongQuestion() {
        const newId = 'l' + Date.now();
        this.data.longQs.push({ id: newId, q: "", marks: 5 });
        this.renderEditorLists();
        this.autoCalcMarks();
    },

    updateLongQ(id, field, value) {
        const lq = this.data.longQs.find(l => l.id === id);
        if (lq) { 
            lq[field] = field === 'marks' ? parseFloat(value) || 0 : value; 
            if(field === 'marks') {
                this.autoCalcMarks();
            } else {
                this.renderPreview(); 
            }
        }
    },

    deleteLongQ(id) {
        this.data.longQs = this.data.longQs.filter(l => l.id !== id);
        this.renderEditorLists();
        this.autoCalcMarks();
    },

    // UI Sync
    syncFormFields() {
        const simpleInputs = ['schoolName', 'schoolAddress', 'className', 'subject', 'teacherName', 'paperTitle', 'paperCode', 'examDate', 'timeAllowed', 'totalMarks', 'objHeading', 'objInstruction', 'marksPerMcq', 'subjHeading', 'shortQInstruction', 'marksPerShortQ', 'shortQsToAttempt', 'longQInstruction'];
        simpleInputs.forEach(key => {
            const el = document.getElementById(key === 'className' ? 'className' : key); // handling id mismatch
            if(el) el.value = this.data[key];
        });
        
        const classNameEl = document.getElementById('className');
        if(classNameEl) classNameEl.value = this.data.class; // explicit map

        const settingsInputs = ['showStudentName', 'showParentsSignature', 'showSyllabus', 'showObtainedMarks', 'showInvigilatorSign', 'showRemarks'];
        settingsInputs.forEach(key => {
            const el = document.getElementById(key);
            if(el) {
                // Defaults to true if the key doesn't exist yet in a saved draft
                el.checked = this.data.settings[key] !== false; 
            }
        });

        const mcqStyleEl = document.getElementById('mcqStyle');
        if(mcqStyleEl) mcqStyleEl.value = this.data.settings.mcqStyle;
        
        const langEl = document.getElementById('paperLanguage');
        if(langEl) langEl.value = this.data.settings.language;
        
        const fontEl = document.getElementById('baseFontSize');
        if(fontEl) fontEl.value = parseInt(this.data.settings.fontSize) || 12;
        
        const lineSpaceEl = document.getElementById('lineSpacing');
        if(lineSpaceEl) lineSpaceEl.value = this.data.settings.lineSpacing;
        
        // Sync Watermark
        const wmTypeRadios = document.getElementsByName('wmType');
        if (wmTypeRadios.length) {
            wmTypeRadios.forEach(radio => {
                radio.checked = (radio.value === (this.data.settings.watermarkType || 'text'));
            });
        }
        this.syncWmUI();
        if (this.data.settings.watermarkImage) document.getElementById('remove-wm-img-btn').classList.remove('hidden');

        const wmText = document.getElementById('watermarkText');
        if(wmText) wmText.value = this.data.settings.watermarkText || '';
        const wmOpacity = document.getElementById('watermarkOpacity');
        if(wmOpacity) wmOpacity.value = this.data.settings.watermarkOpacity !== undefined ? this.data.settings.watermarkOpacity : 80;
        const wmWashout = document.getElementById('watermarkWashout');
        if(wmWashout) wmWashout.checked = this.data.settings.watermarkWashout !== undefined ? this.data.settings.watermarkWashout : true;
        
        const thumb = document.getElementById('logo-preview-thumb');
        if (this.data.logo) {
            document.getElementById('remove-logo-btn').classList.remove('hidden');
            if (thumb) {
                thumb.src = this.data.logo;
                thumb.classList.remove('hidden');
                thumb.style.display = 'block';
            }
        } else {
            document.getElementById('remove-logo-btn').classList.add('hidden');
            if (thumb) thumb.classList.add('hidden');
        }
    },

    renderEditorLists() {
        // MCQs
        document.getElementById('mcq-count-badge').textContent = `${this.data.mcqs.length} MCQs`;
        const mcqContainer = document.getElementById('mcq-container');
        mcqContainer.innerHTML = '';
        this.data.mcqs.forEach((mcq, idx) => {
            mcqContainer.insertAdjacentHTML('beforeend', `
                <div class="border border-slate-200 rounded-lg p-3 bg-slate-50 relative group" id="mcq-${mcq.id}">
                    <div class="flex justify-between items-start mb-2 gap-2">
                        <span class="font-bold text-sm bg-blue-100 text-primary w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0">${idx + 1}</span>
                        <textarea class="w-full text-sm p-2 border border-slate-300 rounded focus:ring-1 focus:ring-primary outline-none resize-none" rows="2" placeholder="Enter question text here..." oninput="app.updateMCQText('${mcq.id}', this.value)">${mcq.q}</textarea>
                        <div class="flex flex-col gap-1 flex-shrink-0">
                            <button onclick="app.moveMCQ('${mcq.id}', -1)" class="text-slate-400 hover:text-slate-700" title="Move Up"><i class="fa-solid fa-chevron-up"></i></button>
                            <button onclick="app.moveMCQ('${mcq.id}', 1)" class="text-slate-400 hover:text-slate-700" title="Move Down"><i class="fa-solid fa-chevron-down"></i></button>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2 pl-8">
                        ${mcq.options.map((opt, oIdx) => `
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-semibold text-slate-500 w-4">${String.fromCharCode(65 + oIdx)})</span>
                                <input type="text" class="flex-1 text-sm p-1.5 border border-slate-300 rounded focus:border-primary outline-none" placeholder="Option ${oIdx + 1}" value="${opt}" oninput="app.updateMCQOption('${mcq.id}', ${oIdx}, this.value)">
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex justify-end gap-2 mt-2 pt-2 border-t border-slate-200">
                        <button onclick="app.duplicateMCQ('${mcq.id}')" class="text-xs text-blue-600 hover:text-blue-800"><i class="fa-regular fa-copy"></i> Duplicate</button>
                        <button onclick="app.deleteMCQ('${mcq.id}')" class="text-xs text-red-500 hover:text-red-700"><i class="fa-solid fa-trash"></i> Delete</button>
                    </div>
                </div>
            `);
        });

        // Short Qs
        const sqContainer = document.getElementById('short-q-container');
        sqContainer.innerHTML = '';
        this.data.shortQs.forEach((sq, idx) => {
            const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][idx] || (idx + 1);
            sqContainer.insertAdjacentHTML('beforeend', `
                <div class="flex gap-2 items-start group relative">
                    <span class="text-sm font-semibold text-slate-600 mt-1 w-6 text-right">${roman}.</span>
                    <textarea class="flex-1 text-sm p-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-primary outline-none resize-none" rows="1" oninput="app.updateShortQ('${sq.id}', this.value)">${sq.q}</textarea>
                    <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onclick="app.moveShortQ('${sq.id}', -1)" class="p-1 text-slate-400 hover:text-primary"><i class="fa-solid fa-arrow-up text-xs"></i></button>
                        <button onclick="app.moveShortQ('${sq.id}', 1)" class="p-1 text-slate-400 hover:text-primary"><i class="fa-solid fa-arrow-down text-xs"></i></button>
                        <button onclick="app.deleteShortQ('${sq.id}')" class="p-1 text-red-400 hover:text-red-600"><i class="fa-solid fa-times text-xs"></i></button>
                    </div>
                </div>
            `);
        });

        // Long Qs
        const lqContainer = document.getElementById('long-q-container');
        lqContainer.innerHTML = '';
        this.data.longQs.forEach((lq, idx) => {
            lqContainer.insertAdjacentHTML('beforeend', `
                <div class="border border-slate-200 rounded-lg p-3 bg-slate-50">
                    <div class="flex gap-2 items-start mb-2">
                        <span class="font-bold text-sm bg-blue-100 text-primary w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0">${idx + 1}</span>
                        <textarea class="flex-1 text-sm p-2 border border-slate-300 rounded focus:ring-1 focus:ring-primary outline-none resize-none" rows="2" oninput="app.updateLongQ('${lq.id}', 'q', this.value)">${lq.q}</textarea>
                        <button onclick="app.deleteLongQ('${lq.id}')" class="text-red-400 hover:text-red-600 p-1"><i class="fa-solid fa-trash text-sm"></i></button>
                    </div>
                    <div class="flex justify-end items-center gap-2">
                        <label class="text-xs text-slate-500">Marks:</label>
                        <input type="number" class="w-16 text-sm p-1 border border-slate-300 rounded text-center" value="${lq.marks}" oninput="app.updateLongQ('${lq.id}', 'marks', this.value)">
                    </div>
                </div>
            `);
        });
    },

    // Render Preview DOM
    renderPreview() {
        const container = document.getElementById('preview-container');
        const d = this.data;
        const s = d.settings;
        
        // Apply language and typography settings
        container.className = `a4-paper paper-content transform-origin-top transition-transform duration-200`;
        container.style.fontSize = s.fontSize;
        container.style.lineHeight = s.lineSpacing;

        // Calculate sub-totals
        const objTotal = d.mcqs.length * d.marksPerMcq;
        const shortTotal = d.shortQsToAttempt * d.marksPerShortQ;
        const longTotal = d.longQs.reduce((sum, q) => sum + (parseFloat(q.marks) || 0), 0);
        
        let html = '';

        // WATERMARK RENDERING
        if (s.watermarkType === 'text' && s.watermarkText && s.watermarkText.trim() !== '') {
            // Convert transparency percentage (0-100) to opacity mapping (1.0 to 0.0)
            const transparency = Math.min(100, Math.max(0, parseInt(s.watermarkOpacity) || 0));
            const opacity = (100 - transparency) / 100;
            const color = s.watermarkWashout ? 'rgba(150,150,150,0.5)' : 'rgba(0,0,0,0.2)';
            
            html += `
                <div class="watermark-layer" style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; z-index: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; overflow: hidden;">
                    <div style="transform: rotate(-45deg); font-size: 6em; font-weight: bold; color: ${color}; opacity: ${opacity}; text-align: center; line-height: 1; user-select: none; width: 150%; text-transform: uppercase;">
                        ${s.watermarkText}
                    </div>
                </div>
            `;
        } else if (s.watermarkType === 'image' && s.watermarkImage) {
            const transparency = Math.min(100, Math.max(0, parseInt(s.watermarkOpacity) || 0));
            const opacity = (100 - transparency) / 100;
            const filter = s.watermarkWashout ? 'grayscale(100%) brightness(1.2) contrast(0.8)' : 'none';
            
            html += `
                <div class="watermark-layer" style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; z-index: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; overflow: hidden;">
                    <img src="${s.watermarkImage}" style="max-width: 80%; max-height: 80%; opacity: ${opacity}; filter: ${filter}; user-select: none; object-fit: contain;">
                </div>
            `;
        }

        // WRAP CONTENT RELATIVE TO WATERMARK
        html += `<div style="position: relative; z-index: 1;">`;

        html += `
            <!-- Header -->
            <div style="display: flex; align-items: center; justify-content: center; margin-bottom: 10px; text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px;">
                ${d.logo ? `<img src="${d.logo}" onerror="this.style.display='none'" style="max-height: 70px; margin-right: 15px; object-fit: contain;">` : ''}
                <div>
                    <h1 style="font-size: 1.5em; font-weight: bold; margin: 0; text-transform: uppercase;">${d.schoolName || 'SCHOOL NAME'}</h1>
                    <p style="font-size: 0.9em; margin: 2px 0 0 0;">${d.schoolAddress || 'School Address'}</p>
                </div>
            </div>

            <!-- Exam Info Grid -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px 10px; margin-bottom: 15px;">
                ${(() => {
                    const box = (label, val) => `
                        <div style="border: 1px solid #000; position: relative; padding: 6px 8px 4px 8px; margin-top: 8px;">
                            <span style="position: absolute; top: -0.65em; left: 6px; background: white; padding: 0 4px; font-size: 0.7em; font-weight: normal; color: #000;">${label}</span>
                            <div style="text-align: center; font-size: 0.95em; min-height: 1.2em; font-weight: normal;">${val || ''}</div>
                        </div>
                    `;
                    return box('Class Name', d.class) + 
                           box('Subject Name', d.subject) + 
                           box('Teacher Name', d.teacherName) + 
                           box('Paper Code', d.paperCode) + 
                           
                           box('Exam', d.paperTitle) + 
                           box('Time Allowed', d.timeAllowed) + 
                           box('Total Marks', d.totalMarks) + 
                           box('Exam Date', d.examDate);
                })()}
            </div>
        `;

        // Student Info Box
        const showAnyStudentInfo = s.showStudentName !== false || s.showParentsSignature !== false || s.showSyllabus !== false || s.showObtainedMarks !== false || s.showInvigilatorSign !== false || s.showRemarks !== false;
        
        if (showAnyStudentInfo) {
            html += `<div style="border: 2px solid #000; padding: 12px; margin-bottom: 15px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.95em; align-items: end;">`;
            if(s.showStudentName !== false) html += `<div><strong>Student Name:</strong> <span style="display:inline-block; width: 65%; border-bottom: 1px solid #000; height: 1em;"></span></div>`;
            if(s.showParentsSignature !== false) html += `<div><strong>Parents Signature:</strong> <span style="display:inline-block; width: 55%; border-bottom: 1px solid #000; height: 1em;"></span></div>`;
            
            if(s.showSyllabus !== false) {
                const syllabusContent = d.syllabus ? `<span style="font-style: italic; padding: 0 10px;">${d.syllabus}</span>` : '';
                html += `<div style="display: flex; align-items: flex-end;"><strong>Syllabus:</strong> <div style="flex: 1; border-bottom: 1px solid #000; margin-left: 8px; min-height: 1em; display: flex; align-items: flex-end;">${syllabusContent}</div></div>`;
            }
            if(s.showObtainedMarks !== false) {
                html += `<div style="display: flex; align-items: flex-end;"><strong>Obtained Marks:</strong> <div style="flex: 1; border-bottom: 1px solid #000; margin-left: 8px; min-height: 1em;"></div></div>`;
            }
            
            if(s.showInvigilatorSign !== false) html += `<div><strong>Invigilator Sign:</strong> <span style="display:inline-block; width: 60%; border-bottom: 1px solid #000; height: 1em;"></span></div>`;
            if(s.showRemarks !== false) {
                html += `<div style="display: flex; align-items: flex-end;"><strong>Remarks:</strong> <div style="flex: 1; border-bottom: 1px solid #000; margin-left: 8px; min-height: 1em;"></div></div>`;
            }
            html += `</div>`;
        }

        // Objective Part
        if (d.mcqs.length > 0) {
            // MCQ Bubble Sheet Header (Moved before Objective Heading)
            html += `
                <div style="border: 1px solid #000; padding: 12px; margin-bottom: 15px; border-radius: 4px;">
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; row-gap: 10px;">
            `;
            
            // Generate Bubble Sheet Layout (4 MCQs per line)
            d.mcqs.forEach((mcq, idx) => {
                html += `
                        <div style="display: flex; align-items: center; gap: 5px; font-size: 0.9em;">
                            <span style="font-weight: bold; width: 22px; text-align: right;">${idx + 1}.</span>
                            ${mcq.options.map((_, oIdx) => {
                                let label = ['A', 'B', 'C', 'D'][oIdx];
                                if (s.mcqStyle === 'a') label = label.toLowerCase();
                                else if (s.mcqStyle === '1') label = oIdx + 1;
                                return `<div style="border: 1px solid #000; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; font-size: 0.75em;">${label}</div>`;
                            }).join('')}
                        </div>
                `;
            });
            
            html += `
                    </div>
                </div>
            `;
            
            // Objective Heading
            html += `
                <div style="text-align: center; font-weight: bold; font-size: 1.1em; border-top: 1px solid #000; border-bottom: 1px solid #000; margin: 0 0 10px 0; padding: 3px 0;">
                    ${d.objHeading}
                </div>
                <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 10px;">
                    <div>${d.objInstruction}</div>
                    <div>(${d.marksPerMcq} x ${d.mcqs.length} = ${objTotal})</div>
                </div>
            `;

            html += `<div style="margin-bottom: 20px;">`;
            d.mcqs.forEach((mcq, idx) => {
                html += `
                    <div style="margin-bottom: 10px; break-inside: avoid;">
                        <div style="margin-bottom: 4px;"><strong>${idx + 1}.</strong> ${mcq.q || '...'}</div>
                        <div style="display: flex; flex-wrap: wrap; column-gap: 15px; row-gap: 5px; padding-left: 20px;">
                            ${mcq.options.map((opt, oIdx) => {
                                let label = ['A', 'B', 'C', 'D'][oIdx];
                                if (s.mcqStyle === 'a') label = label.toLowerCase();
                                else if (s.mcqStyle === '1') label = oIdx + 1;
                                return `<div style="flex: 1 1 auto; min-width: 20%;">(${label}) ${opt || '...'}</div>`;
                            }).join('')}
                        </div>
                    </div>
                `;
            });
            html += `</div>`;
        }

        // Subjective Part
        if (d.shortQs.length > 0 || d.longQs.length > 0) {
            html += `
                <div style="text-align: center; font-weight: bold; font-size: 1.1em; border-top: 1px solid #000; border-bottom: 1px solid #000; margin: 15px 0 10px 0; padding: 3px 0;">
                    ${d.subjHeading}
                </div>
            `;
            
            // Short Qs
            if (d.shortQs.length > 0) {
                html += `
                    <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 10px;">
                        <div>${d.shortQInstruction}</div>
                        <div>(${d.marksPerShortQ} x ${d.shortQsToAttempt} = ${shortTotal})</div>
                    </div>
                    <div style="margin-bottom: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 15px; row-gap: 8px;">
                `;
                d.shortQs.forEach((sq, idx) => {
                    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][idx] || (idx + 1);
                    html += `
                        <div style="break-inside: avoid; display: flex; gap: 8px;">
                            <span style="font-weight: bold; min-width: 25px; text-align: right;">${roman}.</span>
                            <span>${sq.q || '...'}</span>
                        </div>
                    `;
                });
                html += `</div>`;
            }

            // Detailed / Long Qs
            if (d.longQs.length > 0) {
                html += `
                    <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 10px;">
                        <div>${d.longQInstruction}</div>
                        <div></div>
                    </div>
                    <div style="margin-bottom: 10px;">
                `;
                d.longQs.forEach((lq, idx) => {
                    html += `
                        <div style="margin-bottom: 10px; break-inside: avoid; display: flex; justify-content: space-between;">
                            <div style="display: flex; gap: 8px;">
                                <span style="font-weight: bold;">${idx + 1}.</span> 
                                <span>${lq.q || '...'}</span>
                            </div>
                            <div style="font-weight: bold;">(${lq.marks})</div>
                        </div>
                    `;
                });
                html += `</div>`;
            }
        }

        html += `</div>`; // Close relative wrapper

        container.innerHTML = html;
    },

    autoScalePreview() {
        const wrapper = document.getElementById('a4-wrapper');
        const container = document.getElementById('preview-container');
        if(!wrapper || !container || window.innerWidth < 1024) {
            container.style.transform = `scale(1)`;
            return; // Disable scale on mobile to let native zooming work
        }
        
        // standard A4 width in px at 96 dpi is ~794px
        const a4WidthPx = 794; 
        const availableWidth = wrapper.clientWidth - 64; // minus padding
        
        let scale = availableWidth / a4WidthPx;
        if(scale > 1) scale = 1; // max scale 1
        scale = scale * this.zoomLevel;

        container.style.transform = `scale(${scale})`;
        container.style.transformOrigin = "top center";
    },

    zoomPreview(amount) {
        this.zoomLevel += amount;
        if (this.zoomLevel < 0.3) this.zoomLevel = 0.3;
        if (this.zoomLevel > 2) this.zoomLevel = 2;
        this.autoScalePreview();
    },

    resetZoom() {
        this.zoomLevel = 1;
        this.autoScalePreview();
    },

    // --- Custom Modal System ---
    showConfirm(title, message, onConfirm) {
        const modal = document.getElementById('custom-modal');
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-message').textContent = message;
        const actions = document.getElementById('modal-actions');
        actions.innerHTML = `
            <button onclick="document.getElementById('custom-modal').classList.add('hidden')" class="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors">Cancel</button>
            <button id="modal-confirm-btn" class="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-blue-700 rounded transition-colors">Confirm</button>
        `;
        document.getElementById('modal-confirm-btn').onclick = () => {
            modal.classList.add('hidden');
            if(onConfirm) onConfirm();
        };
        modal.classList.remove('hidden');
    },

    showAlert(title, message) {
        const modal = document.getElementById('custom-modal');
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-message').textContent = message;
        const actions = document.getElementById('modal-actions');
        actions.innerHTML = `
            <button onclick="document.getElementById('custom-modal').classList.add('hidden')" class="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-blue-700 rounded transition-colors">OK</button>
        `;
        modal.classList.remove('hidden');
    },

    // --- Save / Load Paper System ---
    saveCurrentPaper() {
        let papers = JSON.parse(localStorage.getItem('savedPapers') || '[]');
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        
        if (this.currentPaperId) {
            // Update existing paper if we are already editing a loaded one
            const index = papers.findIndex(p => p.id === this.currentPaperId);
            if (index !== -1) {
                papers[index].dateSaved = dateStr;
                papers[index].title = this.data.paperTitle || 'Untitled Paper';
                papers[index].class = this.data.class || 'No Class';
                papers[index].data = JSON.parse(JSON.stringify(this.data));
            } else {
                this.createNewSavedPaper(papers, dateStr);
            }
        } else {
            // Create entirely new save
            this.createNewSavedPaper(papers, dateStr);
        }
        
        localStorage.setItem('savedPapers', JSON.stringify(papers));
        
        // Visual feedback on the Save button
        const saveBtn = document.getElementById('save-btn-text');
        if (saveBtn) {
            const originalText = saveBtn.innerHTML;
            saveBtn.innerHTML = '<i class="fa-solid fa-check"></i> Saved!';
            setTimeout(() => { saveBtn.innerHTML = originalText; }, 2000);
        }
        
        this.renderSavedPapers();
    },

    createNewSavedPaper(papers, dateStr) {
        const newId = Date.now().toString();
        this.currentPaperId = newId;
        papers.unshift({
            id: newId,
            dateSaved: dateStr,
            title: this.data.paperTitle || 'Untitled Paper',
            class: this.data.class || 'No Class',
            data: JSON.parse(JSON.stringify(this.data))
        });
    },

    renderSavedPapers() {
        const papers = JSON.parse(localStorage.getItem('savedPapers') || '[]');
        const container = document.getElementById('saved-papers-list');
        if(!container) return;
        
        if(papers.length === 0) {
            container.innerHTML = '<div class="text-sm text-slate-500 italic text-center py-8 border-2 border-dashed border-slate-200 rounded-lg">No saved papers found. Create and save a paper to see it here.</div>';
            return;
        }
        
        container.innerHTML = papers.map(p => `
            <div class="border border-slate-200 rounded-lg p-3 bg-slate-50 flex justify-between items-center hover:border-primary transition-colors group">
                <div class="overflow-hidden pr-2">
                    <div class="font-bold text-slate-800 text-sm truncate" title="${p.title}">${p.title}</div>
                    <div class="text-xs text-slate-500 mt-0.5">Class: ${p.class} | <i class="fa-regular fa-clock"></i> ${p.dateSaved}</div>
                </div>
                <div class="flex gap-2 flex-shrink-0">
                    <button onclick="app.loadPaper('${p.id}')" class="text-xs bg-blue-100 text-primary hover:bg-blue-200 px-3 py-1.5 rounded font-medium transition-colors"><i class="fa-solid fa-download mr-1"></i>Load</button>
                    <button onclick="app.deletePaper('${p.id}')" class="text-xs bg-red-50 text-red-500 hover:bg-red-100 px-2 py-1.5 rounded transition-colors" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        `).join('');
    },

    loadPaper(id) {
        this.showConfirm('Load Paper', 'Load this paper? Any unsaved changes to your currently active paper will be lost.', () => {
            const papers = JSON.parse(localStorage.getItem('savedPapers') || '[]');
            const paper = papers.find(p => p.id === id);
            if(paper) {
                this.currentPaperId = paper.id;
                this.data = JSON.parse(JSON.stringify(paper.data));
                this.syncFormFields();
                this.renderEditorLists();
                this.renderPreview();
                this.checkMarks();
                this.switchTab('info');
            }
        });
    },

    deletePaper(id) {
        // Changing Confirm button to Red strictly for deletions
        const origHtml = document.getElementById('modal-actions').innerHTML;
        
        this.showConfirm('Delete Paper', 'Are you sure you want to delete this saved paper permanently?', () => {
            let papers = JSON.parse(localStorage.getItem('savedPapers') || '[]');
            papers = papers.filter(p => p.id !== id);
            localStorage.setItem('savedPapers', JSON.stringify(papers));
            if (this.currentPaperId === id) this.currentPaperId = null; // Unlink if deleted while open
            this.renderSavedPapers();
        });
        
        // Color override for Danger action
        const confirmBtn = document.getElementById('modal-confirm-btn');
        if(confirmBtn) {
            confirmBtn.classList.remove('bg-primary', 'hover:bg-blue-700');
            confirmBtn.classList.add('bg-red-600', 'hover:bg-red-700');
        }
    },

    checkMarks() {
        const d = this.data;
        const obj = d.mcqs.length * (parseFloat(d.marksPerMcq) || 0);
        const short = (parseFloat(d.shortQsToAttempt) || 0) * (parseFloat(d.marksPerShortQ) || 0);
        const long = d.longQs.reduce((s, q) => s + (parseFloat(q.marks) || 0), 0);
        const calcTotal = obj + short + long;
        
        const declared = parseFloat(d.totalMarks) || 0;
        
        const badge = document.getElementById('marks-badge');
        if (declared > 0 && calcTotal !== declared) {
            badge.classList.remove('hidden');
            badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1"></i> Calc: ${calcTotal} / Set: ${declared}`;
        } else {
            badge.classList.add('hidden');
        }
    },

    resetPaper() {
        this.showConfirm('Clear Paper', 'Are you sure you want to clear all data and start fresh? This cannot be undone.', () => {
            this.currentPaperId = null;
            this.data = JSON.parse(JSON.stringify(defaultState));
            this.init();
            this.switchTab('info');
        });
    },
    
    toggleDarkMode() {
        const htmlEl = document.documentElement;
        const icon = document.getElementById('dark-mode-icon');
        if (htmlEl.classList.contains('dark')) {
            htmlEl.classList.remove('dark');
            icon.classList.remove('fa-sun');
            icon.classList.add('fa-moon');
            localStorage.setItem('theme', 'light');
        } else {
            htmlEl.classList.add('dark');
            icon.classList.remove('fa-moon');
            icon.classList.add('fa-sun');
            localStorage.setItem('theme', 'dark');
        }
    },

    printPaper() {
        window.print();
    }
};

// Initialize on load
window.addEventListener('DOMContentLoaded', () => app.init());
