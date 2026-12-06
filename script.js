'use strict';

// ============================================================================
// Constants & Configuration
// ============================================================================

const STORAGE_KEYS = {
    THEME: 'gpa_calc_theme',
    STATE: 'gpa_calc_state'
};

const GAUGE_RADIUS = 76;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

const DEFAULT_VALUES = {
    creditHours: '4',
    includeLab: true,
    midterm: '20',
    final: '42',
    labMid: '20',
    labFinal: '42',
    assignments: [
        { maxMarks: 5, score: '4' },
        { maxMarks: 5, score: '4' },
        { maxMarks: 10, score: '8' },
        { maxMarks: 10, score: '8' }
    ],
    quizzes: [
        { maxMarks: 5, score: '4' },
        { maxMarks: 5, score: '4' },
        { maxMarks: 10, score: '8' },
        { maxMarks: 10, score: '8' }
    ],
    labAssignments: ['8', '9', '7', '8']
};

const GPA_TIERS = [
    { min: 85, gpa: 4.0, grade: 'A',  status: 'Outstanding Performance', color: '#4ade80' },
    { min: 80, gpa: 3.7, grade: 'A-', status: 'Strong Performance',      color: '#4ade80' },
    { min: 75, gpa: 3.3, grade: 'B+', status: 'Very Good Standing',      color: '#60a5fa' },
    { min: 70, gpa: 3.0, grade: 'B',  status: 'Good Academic Standing',  color: '#60a5fa' },
    { min: 65, gpa: 2.7, grade: 'B-', status: 'Above Average',           color: '#38bdf8' },
    { min: 60, gpa: 2.3, grade: 'C+', status: 'Satisfactory',            color: '#fbbf24' },
    { min: 55, gpa: 2.0, grade: 'C',  status: 'Passing Standing',        color: '#fbbf24' },
    { min: 50, gpa: 1.7, grade: 'C-', status: 'Minimum Pass',            color: '#fb923c' },
    { min: 0,  gpa: 0.0, grade: 'F',  status: 'Needs Improvement',       color: '#f87171' }
];

// ============================================================================
// DOM References
// ============================================================================

const dom = {
    themeToggle: document.getElementById('themeToggle'),
    resetBtn: document.getElementById('resetBtn'),
    creditHours: document.getElementById('creditHours'),
    includeLab: document.getElementById('includeLab'),
    labToggleHint: document.getElementById('labToggleHint'),
    labCard: document.getElementById('labCard'),
    weightageInfo: document.getElementById('weightageInfo'),
    theoryWeightBar: document.getElementById('theoryWeightBar'),
    labWeightBar: document.getElementById('labWeightBar'),

    midterm: document.getElementById('midterm'),
    final: document.getElementById('final'),
    midtermProgress: document.getElementById('midtermProgress'),
    finalProgress: document.getElementById('finalProgress'),
    theoryBadge: document.getElementById('theoryBadge'),
    sessionalSubtotal: document.getElementById('sessionalSubtotal'),
    assignmentsContainer: document.getElementById('assignmentsContainer'),
    quizzesContainer: document.getElementById('quizzesContainer'),

    labMid: document.getElementById('labMid'),
    labFinal: document.getElementById('labFinal'),
    labMidProgress: document.getElementById('labMidProgress'),
    labFinalProgress: document.getElementById('labFinalProgress'),
    labBadge: document.getElementById('labBadge'),
    labAssignmentsContainer: document.getElementById('labAssignmentsContainer'),

    gpaDisplay: document.getElementById('gpaDisplay'),
    gpaGaugeRing: document.getElementById('gpaGaugeRing'),
    gradeBadge: document.getElementById('gradeBadge'),
    gpaStatusText: document.getElementById('gpaStatusText'),
    theoryResult: document.getElementById('theoryResult'),
    labResult: document.getElementById('labResult'),
    labResultTile: document.getElementById('labResultTile'),
    totalResult: document.getElementById('totalResult'),
    totalProgressBar: document.getElementById('totalProgressBar'),
    theoryWeightage: document.getElementById('theoryWeightage'),
    labWeightage: document.getElementById('labWeightage'),
    finalWeightage: document.getElementById('finalWeightage'),
    gpaScaleList: document.getElementById('gpaScaleList'),
    toast: document.getElementById('toast')
};

// Runtime component collections
let assignmentData = [];
let quizData = [];
let labAssignmentData = [];
let toastTimer = null;

// ============================================================================
// Initialization
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    const savedState = loadSavedState();
    initTheme();
    generateAllInputs(savedState || DEFAULT_VALUES);
    applyConfigState(savedState || DEFAULT_VALUES);
    setupEventListeners();
    refreshAll();
});

function setupEventListeners() {
    dom.themeToggle.addEventListener('click', toggleTheme);
    dom.resetBtn.addEventListener('click', resetCalculator);

    dom.creditHours.addEventListener('change', () => {
        refreshAll();
        saveState();
    });

    dom.includeLab.addEventListener('change', () => {
        refreshAll();
        saveState();
    });

    [dom.midterm, dom.final, dom.labMid, dom.labFinal].forEach((input) => {
        input.addEventListener('input', () => {
            clampInput(input, parseFloat(input.max));
            calculateTotals();
            saveState();
        });
    });
}

// ============================================================================
// Input Generation
// ============================================================================

function generateAllInputs(state) {
    assignmentData = renderSessionalGroup({
        container: dom.assignmentsContainer,
        prefix: 'assignment',
        labelPrefix: 'Assignment',
        items: state.assignments
    });

    quizData = renderSessionalGroup({
        container: dom.quizzesContainer,
        prefix: 'quiz',
        labelPrefix: 'Quiz',
        items: state.quizzes
    });

    renderLabAssignments(state.labAssignments);
}

/**
 * Generates a list of 4 sessional items (Assignments or Quizzes) with 5/10 mark selectors.
 */
function renderSessionalGroup({ container, prefix, labelPrefix, items }) {
    container.innerHTML = '';
    const collection = [];

    items.forEach((itemConfig, idx) => {
        const number = idx + 1;
        const maxMarks = itemConfig.maxMarks === 5 ? 5 : 10;
        const row = document.createElement('div');
        row.className = 'assessment-item';

        row.innerHTML = `
            <div class="assessment-meta">
                <span class="item-label">${labelPrefix} ${number}</span>
                <div class="mark-selector" role="group" aria-label="${labelPrefix} ${number} max marks">
                    <button type="button" class="mark-option ${maxMarks === 5 ? 'active' : ''}" data-mark="5">5 pts</button>
                    <button type="button" class="mark-option ${maxMarks === 10 ? 'active' : ''}" data-mark="10">10 pts</button>
                </div>
            </div>
            <input
                type="number"
                class="compact-score-input"
                id="${prefix}Score${number}"
                min="0"
                max="${maxMarks}"
                step="0.5"
                value="${itemConfig.score}"
                aria-label="${labelPrefix} ${number} score"
            >
        `;

        container.appendChild(row);

        const scoreInput = row.querySelector(`#${prefix}Score${number}`);
        const entry = { maxMarks, scoreInput, buttons: row.querySelectorAll('.mark-option') };
        collection.push(entry);

        scoreInput.addEventListener('input', () => {
            clampInput(scoreInput, entry.maxMarks);
            calculateTotals();
            saveState();
        });

        entry.buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const newMax = parseInt(btn.dataset.mark, 10);
                setSessionalMaxMarks(entry, newMax);
                calculateTotals();
                saveState();
            });
        });
    });

    return collection;
}

function setSessionalMaxMarks(entry, newMax) {
    entry.maxMarks = newMax;
    entry.scoreInput.max = newMax;

    entry.buttons.forEach((btn) => {
        btn.classList.toggle('active', parseInt(btn.dataset.mark, 10) === newMax);
    });

    const current = parseFloat(entry.scoreInput.value);
    if (!Number.isNaN(current) && current > newMax) {
        entry.scoreInput.value = newMax;
    }
}

function renderLabAssignments(values) {
    dom.labAssignmentsContainer.innerHTML = '';
    labAssignmentData = [];

    values.forEach((score, idx) => {
        const number = idx + 1;
        const row = document.createElement('div');
        row.className = 'assessment-item';

        row.innerHTML = `
            <span class="item-label">Lab Assignment ${number}</span>
            <input
                type="number"
                class="compact-score-input"
                id="labAssignmentScore${number}"
                min="0"
                max="10"
                step="0.5"
                value="${score}"
                aria-label="Lab Assignment ${number} score out of 10"
            >
        `;

        dom.labAssignmentsContainer.appendChild(row);

        const scoreInput = row.querySelector(`#labAssignmentScore${number}`);
        labAssignmentData.push({ maxMarks: 10, scoreInput });

        scoreInput.addEventListener('input', () => {
            clampInput(scoreInput, 10);
            calculateTotals();
            saveState();
        });
    });
}

function applyConfigState(state) {
    dom.creditHours.value = state.creditHours;
    dom.includeLab.checked = Boolean(state.includeLab);
    dom.midterm.value = state.midterm;
    dom.final.value = state.final;
    dom.labMid.value = state.labMid;
    dom.labFinal.value = state.labFinal;
}

// ============================================================================
// Calculations & UI Updates
// ============================================================================

function refreshAll() {
    updateLabVisibility();
    updateWeightageInfo();
    calculateTotals();
}

function getWeightage() {
    const creditHrs = parseInt(dom.creditHours.value, 10);
    const labActive = creditHrs !== 0 && dom.includeLab.checked;

    if (!labActive) {
        return { theoryWeight: 100, labWeight: 0, labActive: false };
    }
    if (creditHrs === 3) {
        return { theoryWeight: 67, labWeight: 33, labActive: true };
    }
    return { theoryWeight: 75, labWeight: 25, labActive: true };
}

function updateLabVisibility() {
    const creditHrs = parseInt(dom.creditHours.value, 10);

    if (creditHrs === 0) {
        dom.includeLab.checked = false;
        dom.includeLab.disabled = true;
        dom.labCard.classList.add('is-hidden');
        dom.labToggleHint.textContent = 'Disabled for Theory-only courses';
    } else {
        dom.includeLab.disabled = false;
        const showLab = dom.includeLab.checked;
        dom.labCard.classList.toggle('is-hidden', !showLab);
        dom.labToggleHint.textContent = showLab
            ? 'Lab counts toward final GPA'
            : 'Lab excluded from final GPA';
    }
}

function updateWeightageInfo() {
    const { theoryWeight, labWeight } = getWeightage();

    dom.weightageInfo.innerHTML = `
        <span class="weight-pill">
            <span class="dot dot-theory"></span>
            Theory: <strong>${theoryWeight}%</strong>
        </span>
        <span class="weight-pill">
            <span class="dot dot-lab"></span>
            Lab: <strong>${labWeight}%</strong>
        </span>
    `;

    dom.theoryWeightBar.style.width = `${theoryWeight}%`;
    dom.labWeightBar.style.width = `${labWeight}%`;

    dom.theoryWeightage.textContent = `Weightage: ${theoryWeight}%`;
    dom.labWeightage.textContent = labWeight > 0 ? `Weightage: ${labWeight}%` : 'Excluded';
    dom.labResultTile.classList.toggle('is-disabled', labWeight === 0);
}

function calculateTotals() {
    // 1. Theory Exams
    const midtermScore = readScore(dom.midterm, 25);
    const finalScore = readScore(dom.final, 50);

    updateMiniProgress(dom.midtermProgress, midtermScore, 25);
    updateMiniProgress(dom.finalProgress, finalScore, 50);

    // 2. Theory Assignments & Quizzes (scaled to 25 marks)
    const assignments = sumCollection(assignmentData);
    const quizzes = sumCollection(quizData);
    const sessionalRaw = assignments.score + quizzes.score;
    const sessionalMax = assignments.max + quizzes.max;
    const sessionalContribution = sessionalMax > 0 ? (sessionalRaw / sessionalMax) * 25 : 0;

    dom.sessionalSubtotal.textContent = `${formatClean(sessionalRaw)} / ${sessionalMax} → ${sessionalContribution.toFixed(1)} pts`;

    const theoryTotal = midtermScore + finalScore + sessionalContribution;
    dom.theoryBadge.textContent = `${theoryTotal.toFixed(1)} / 100`;

    // 3. Lab Component (Assignments 40 + Mid 25 + Final 50 = 115, scaled to 100)
    const { theoryWeight, labWeight, labActive } = getWeightage();
    let labTotal = 0;

    if (labActive) {
        const labAssignments = sumCollection(labAssignmentData);
        const labMidScore = readScore(dom.labMid, 25);
        const labFinalScore = readScore(dom.labFinal, 50);

        updateMiniProgress(dom.labMidProgress, labMidScore, 25);
        updateMiniProgress(dom.labFinalProgress, labFinalScore, 50);

        const labRawTotal = labAssignments.score + labMidScore + labFinalScore;
        labTotal = (labRawTotal / 115) * 100;
        dom.labBadge.textContent = `${labTotal.toFixed(1)} / 100`;
    } else {
        dom.labBadge.textContent = 'Excluded';
    }

    // 4. Weighted Final Course Score
    const finalCourseMarks = (theoryTotal * theoryWeight / 100) + (labTotal * labWeight / 100);

    // 5. GPA & Tier Resolution
    const tier = resolveGpaTier(finalCourseMarks);

    // 6. Update Results UI
    dom.gpaDisplay.textContent = tier.gpa.toFixed(1);
    dom.gpaDisplay.style.color = tier.color;
    dom.gradeBadge.textContent = `Grade ${tier.grade}`;
    dom.gpaStatusText.textContent = tier.status;

    updateGaugeRing(tier.gpa, tier.color);

    dom.theoryResult.textContent = theoryTotal.toFixed(1);
    dom.labResult.textContent = labActive ? labTotal.toFixed(1) : '—';
    dom.totalResult.innerHTML = `${finalCourseMarks.toFixed(1)}<span> / 100</span>`;
    dom.totalProgressBar.style.width = `${Math.min(100, Math.max(0, finalCourseMarks))}%`;

    // Weighted Formula Breakdown
    const theoryContrib = (theoryTotal * theoryWeight / 100).toFixed(1);
    const labContrib = (labTotal * labWeight / 100).toFixed(1);

    dom.finalWeightage.innerHTML = `
        <div class="weight-item">
            <div>Theory: ${theoryTotal.toFixed(1)} × ${theoryWeight}%</div>
            <div class="formula-eq">= ${theoryContrib}</div>
        </div>
        ${labWeight > 0 ? `
        <div class="weight-item">
            <div>Lab: ${labTotal.toFixed(1)} × ${labWeight}%</div>
            <div class="formula-eq">= ${labContrib}</div>
        </div>
        ` : ''}
    `;

    highlightActiveScaleTier(finalCourseMarks);
}

function sumCollection(collection) {
    return collection.reduce(
        (acc, item) => {
            acc.score += readScore(item.scoreInput, item.maxMarks);
            acc.max += item.maxMarks;
            return acc;
        },
        { score: 0, max: 0 }
    );
}

function readScore(input, max) {
    const val = parseFloat(input.value);
    if (Number.isNaN(val) || val < 0) return 0;
    return Math.min(val, max);
}

function clampInput(input, max) {
    if (input.value === '') return;
    const val = parseFloat(input.value);
    if (Number.isNaN(val)) return;
    if (val < 0) input.value = 0;
    else if (val > max) input.value = max;
}

function updateMiniProgress(element, value, max) {
    const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
    element.style.width = `${pct}%`;
}

function resolveGpaTier(score) {
    return GPA_TIERS.find((tier) => score >= tier.min) || GPA_TIERS[GPA_TIERS.length - 1];
}

function updateGaugeRing(gpa, color) {
    const ratio = Math.min(1, Math.max(0, gpa / 4.0));
    const offset = GAUGE_CIRCUMFERENCE * (1 - ratio);
    dom.gpaGaugeRing.style.strokeDashoffset = offset.toFixed(2);
    dom.gpaGaugeRing.style.stroke = color;
    dom.gpaGaugeRing.style.filter = `drop-shadow(0 0 10px ${color}66)`;
}

function highlightActiveScaleTier(score) {
    const items = dom.gpaScaleList.querySelectorAll('.scale-item');
    items.forEach((item) => {
        const min = parseFloat(item.dataset.min);
        const max = parseFloat(item.dataset.max);
        const isActive = score >= min && score <= max;
        item.classList.toggle('active-tier', isActive);
    });
}

function formatClean(num) {
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

// ============================================================================
// Theme, Persistence & Reset
// ============================================================================

function initTheme() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = savedTheme ? savedTheme === 'dark' : prefersDark;

    document.body.classList.toggle('dark-mode', useDark);
    updateThemeButton(useDark);
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    updateThemeButton(isDark);
}

function updateThemeButton(isDark) {
    dom.themeToggle.innerHTML = isDark
        ? '<i class="fas fa-sun"></i><span>Light Mode</span>'
        : '<i class="fas fa-moon"></i><span>Dark Mode</span>';
}

function saveState() {
    try {
        const state = {
            creditHours: dom.creditHours.value,
            includeLab: dom.includeLab.checked,
            midterm: dom.midterm.value,
            final: dom.final.value,
            labMid: dom.labMid.value,
            labFinal: dom.labFinal.value,
            assignments: assignmentData.map((item) => ({
                maxMarks: item.maxMarks,
                score: item.scoreInput.value
            })),
            quizzes: quizData.map((item) => ({
                maxMarks: item.maxMarks,
                score: item.scoreInput.value
            })),
            labAssignments: labAssignmentData.map((item) => item.scoreInput.value)
        };
        localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(state));
    } catch {
        // Ignore storage quota or private-mode errors
    }
}

function loadSavedState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.STATE);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (
            !Array.isArray(parsed.assignments) ||
            !Array.isArray(parsed.quizzes) ||
            !Array.isArray(parsed.labAssignments)
        ) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

function resetCalculator() {
    localStorage.removeItem(STORAGE_KEYS.STATE);
    generateAllInputs(DEFAULT_VALUES);
    applyConfigState(DEFAULT_VALUES);
    dom.includeLab.disabled = false;
    refreshAll();
    showToast('Calculator reset to default values');
}

function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        dom.toast.classList.remove('show');
    }, 2400);
}
