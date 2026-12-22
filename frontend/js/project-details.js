let supabaseClient = null;
// Check user login
const token = localStorage.getItem('token');
const savedUser = localStorage.getItem('user');
const user = savedUser ? JSON.parse(savedUser) : null;
console.log("Current URL:", window.location.href);
console.log("Search Params:", window.location.search);
const API_URL = "https://typroject-huyg.onrender.com/api/tasks";

const headers = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
};


if (!token || !user) {
    window.location.href = '../login.html';
}

// Read parameters from URL (projectId & orgId)
const urlParams = new URLSearchParams(window.location.search);
const projectId = urlParams.get('projectId');
const orgId = urlParams.get('orgId');
console.log("Project ID:", projectId);
console.log("Organization ID:", orgId);
console.log("User ID:", user.id);
// Back button handler
const backBtn = document.getElementById('backBtn');
if (backBtn) {
    backBtn.addEventListener('click', () => {
        if (orgId) {
            window.location.href = `organization.html?id=${encodeURIComponent(orgId)}`;
        } else {
            window.location.href = 'student-dashboard.html';
        }
    });
}

// Logout handler
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '../login.html';
    });
}

// UI Elements
const todoList = document.getElementById('todo-list');
const inProgressList = document.getElementById('in_progress-list');
const completedList = document.getElementById('completed-list');

const todoCount = document.getElementById('todo-count');
const inProgressCount = document.getElementById('in_progress-count');
const completedCount = document.getElementById('completed-count');

const taskForm = document.getElementById('taskForm');
const taskIdInput = document.getElementById('taskId');
const taskTitleInput = document.getElementById('taskTitle');
const taskDescriptionInput = document.getElementById('taskDescription');
const taskStatusInput = document.getElementById('taskStatus');
const taskAssigneeInput = document.getElementById('taskAssignee');
const taskModalLabel = document.getElementById('taskModalLabel');
const taskModalElement = document.getElementById('taskModal');
const taskModal = new bootstrap.Modal(taskModalElement);
const submissionModalElement = document.getElementById('submissionModal');
const submissionModal = submissionModalElement
    ? new bootstrap.Modal(submissionModalElement)
    : null;
const submissionForm = document.getElementById('submissionForm');
const repositoryUrlInput = document.getElementById('repositoryUrl');
const demoUrlInput = document.getElementById('demoUrl');
const documentUrlInput = document.getElementById('documentUrl');
const submissionNotesInput = document.getElementById('submissionNotes');
const submissionError = document.getElementById('submissionError');
const saveSubmissionBtn = document.getElementById('saveSubmissionBtn');
const submitProjectBtn = document.getElementById('submitProjectBtn');
const withdrawSubmissionBtn = document.getElementById('withdrawSubmissionBtn');
const submissionStatus = document.getElementById('submissionStatus');
const submissionLinks = document.getElementById('submissionLinks');

let projectMembers = [];

async function loadProjectMembers() {
    try {
        const response = await fetch(
            `https://typroject-huyg.onrender.com/api/students/my-project/${orgId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Could not load members");
        }

        projectMembers = result.members || [];
        if (result.project) {
            const projectTitle = result.project.project_title || 'Project Tasks';
            document.getElementById('pageProjectTitle').textContent = projectTitle;
            document.getElementById('projectTitleDisplay').textContent = projectTitle;
        }

        taskAssigneeInput.innerHTML =
            '<option value="">Unassigned</option>';

        projectMembers.forEach(member => {
            const option = document.createElement("option");

            option.value = member.id;
            option.textContent = member.name;

            taskAssigneeInput.appendChild(option);
        });

    } catch (error) {
        console.error("Error loading members:", error);
    }
}

function showSubmissionError(message) {
    if (!submissionError) return;
    submissionError.textContent = message;
    submissionError.classList.remove('d-none');
}

async function loadSubmission() {
    if (!projectId) return;

    try {
        const response = await fetch(
            `https://typroject-huyg.onrender.com/api/submissions/group/${encodeURIComponent(projectId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not load submission');
        }

        const submission = result.submission;
        submissionLinks.replaceChildren();

        if (!submission) {
            submissionStatus.textContent = 'No submission yet';
            withdrawSubmissionBtn.classList.add('d-none');
            submitProjectBtn.textContent = 'Submit Project';
            return;
        }

        const labels = {
            pending: 'Pending teacher review',
            approved: 'Approved',
            revision_requested: 'Revision requested',
            rejected: 'Rejected'
        };
        submissionStatus.textContent = labels[submission.status] || submission.status;
        if (submission.feedback) {
            submissionStatus.textContent += ` - ${submission.feedback}`;
        }

        [
            ['Repository', submission.repository_url],
            ['Demo', submission.demo_url],
            ['Document', submission.document_url]
        ].forEach(([label, url]) => {
            if (!url) return;
            const link = document.createElement('a');
            link.className = 'btn btn-outline-secondary btn-sm me-2';
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = label;
            submissionLinks.appendChild(link);
        });

        repositoryUrlInput.value = submission.repository_url || '';
        demoUrlInput.value = submission.demo_url || '';
        documentUrlInput.value = submission.document_url || '';
        submissionNotesInput.value = submission.notes || '';
        submitProjectBtn.textContent = submission.status === 'approved'
            ? 'Approved Submission'
            : 'Update Submission';
        submitProjectBtn.disabled = submission.status === 'approved';
        withdrawSubmissionBtn.classList.toggle(
            'd-none',
            submission.status === 'approved'
        );
    } catch (error) {
        submissionStatus.textContent = error.message;
    }
}

if (submissionForm) {
    submissionForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (submissionError) {
            submissionError.classList.add('d-none');
        }

        saveSubmissionBtn.disabled = true;
        saveSubmissionBtn.textContent = 'Submitting...';

        try {
            const response = await fetch(
                `https://typroject-huyg.onrender.com/api/submissions/group/${encodeURIComponent(projectId)}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        repositoryUrl: repositoryUrlInput.value.trim(),
                        demoUrl: demoUrlInput.value.trim(),
                        documentUrl: documentUrlInput.value.trim(),
                        notes: submissionNotesInput.value.trim()
                    })
                }
            );
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Could not submit project');
            }

            submissionModal.hide();
            await loadSubmission();
            Toastify({
                text: result.message,
                duration: 3000,
                gravity: 'top',
                position: 'right'
            }).showToast();
        } catch (error) {
            showSubmissionError(error.message);
        } finally {
            saveSubmissionBtn.disabled = false;
            saveSubmissionBtn.textContent = 'Submit Project';
        }
    });
}

if (withdrawSubmissionBtn) {
    withdrawSubmissionBtn.addEventListener('click', async () => {
        if (!confirm('Withdraw this project submission?')) return;

        try {
            const submissionResponse = await fetch(
                `https://typroject-huyg.onrender.com/api/submissions/group/${encodeURIComponent(projectId)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const submissionResult = await submissionResponse.json();
            if (!submissionResponse.ok || !submissionResult.submission) {
                throw new Error(submissionResult.message || 'Submission not found');
            }

            const response = await fetch(
                `https://typroject-huyg.onrender.com/api/submissions/${encodeURIComponent(submissionResult.submission.id)}`,
                {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` }
                }
            );
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Could not withdraw submission');
            }

            await loadSubmission();
            submitProjectBtn.disabled = false;
        } catch (error) {
            alert(error.message);
        }
    });
}

// Tasks list (starts empty)
let tasks = [];
async function loadTasks() {
    try {
        const response = await fetch(`${API_URL}/${projectId}`, {
            method: "GET",
            headers
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

       tasks = result.tasks.map(task => ({
    ...task,
    assignee: projectMembers.find(
        member => member.id === task.assigned_to
    )?.name || ""
}));
        renderTasks();

    } catch (error) {
        console.error("Error loading tasks:", error);
    }
}
let taskChannel = null;
function subscribeToTaskChanges() {
    if (!projectId || !supabaseClient) {
        throw new Error("Realtime cannot start without a project and Supabase client.");
    }

    taskChannel = supabaseClient
        .channel(`tasks-group-${projectId}`)
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'project_tasks',
                filter: `group_id=eq.${projectId}`
            },
            (payload) => {
                console.info("Task change received:", payload.eventType);
                void loadTasks();
            }
        )
        .subscribe((status, error) => {
            if (status === 'SUBSCRIBED') {
                console.info("Realtime connected for project tasks.");
                void loadTasks();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                console.error("Realtime subscription failed:", error || status);
            } else if (status === 'CLOSED') {
                console.info("Realtime subscription closed.");
            }
        });
}

async function initializeRealtime() {
    const response = await fetch('https://typroject-huyg.onrender.com/api/realtime-config');
    const config = await response.json();

    if (!response.ok || !config.success) {
        throw new Error(config.message || 'Could not load Supabase configuration.');
    }

    if (!window.supabase || !config.supabaseUrl || !config.supabasePublishableKey) {
        throw new Error('Supabase browser client or configuration is unavailable.');
    }

    supabaseClient = window.supabase.createClient(
        config.supabaseUrl,
        config.supabasePublishableKey
    );
    await supabaseClient.realtime.setAuth(token);
    subscribeToTaskChanges();
}

window.addEventListener('pagehide', () => {
    if (taskChannel && supabaseClient) {
        void supabaseClient.removeChannel(taskChannel);
    }
});
// Function to render all tasks into their respective columns
function renderTasks() {
    // Clear lists
    todoList.innerHTML = '';
    inProgressList.innerHTML = '';
    completedList.innerHTML = '';

    let todoTotal = 0;
    let inProgressTotal = 0;
    let completedTotal = 0;

    tasks.forEach(task => {
        const card = createTaskCardElement(task);

        if (task.status === 'todo') {
            todoList.appendChild(card);
            todoTotal++;
        } else if (task.status === 'in_progress') {
            inProgressList.appendChild(card);
            inProgressTotal++;
        } else if (task.status === 'completed') {
            completedList.appendChild(card);
            completedTotal++;
        }
    });

    // Update count badges
    todoCount.textContent = todoTotal;
    inProgressCount.textContent = inProgressTotal;
    completedCount.textContent = completedTotal;
}

// Function to create a minimal horizontal task card
function createTaskCardElement(task) {
    const card = document.createElement('div');
    card.className = 'task-card';

    card.innerHTML = `
        <div class="d-flex justify-content-between align-items-start mb-2">
            <h6 class="fw-bold mb-0 text-dark">${task.title}</h6>
            <div class="task-actions d-flex gap-1">
                <button class="btn btn-outline-primary btn-sm border-0 edit-btn" title="Edit Task">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-outline-danger btn-sm border-0 delete-btn" title="Delete Task">
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        </div>

        ${task.description ? `<p class="text-muted small mb-2">${task.description}</p>` : ''}

        <div class="d-flex justify-content-between align-items-center pt-2 border-top">
            <span class="text-muted small">
                <i class="bi bi-person me-1"></i>${task.assignee || 'Unassigned'}
            </span>

            <!-- Quick status mover buttons -->
            <div class="dropdown">
                <button class="btn btn-light btn-sm dropdown-toggle py-0 px-2 text-muted small" type="button" data-bs-toggle="dropdown">
                    Move
                </button>
                <ul class="dropdown-menu dropdown-menu-end">
                    <li><button class="dropdown-item small move-status-btn" data-status="todo">To Do</button></li>
                    <li><button class="dropdown-item small move-status-btn" data-status="in_progress">In Progress</button></li>
                    <li><button class="dropdown-item small move-status-btn" data-status="completed">Completed</button></li>
                </ul>
            </div>
        </div>
    `;

    // Edit button click
    card.querySelector('.edit-btn').addEventListener('click', () => {
        openEditTaskModal(task);
    });

    // Delete button click
    card.querySelector('.delete-btn').addEventListener('click', () => {
        deleteTask(task.id);
    });

    // Move status quick action
    card.querySelectorAll('.move-status-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const nextStatus = e.target.getAttribute('data-status');
            updateTaskStatus(task.id, nextStatus);
        });
    });

    return card;
}

// Reset form for "Add Task"
document.getElementById('createTaskBtn').addEventListener('click', () => {
    taskForm.reset();
    taskIdInput.value = '';
    taskModalLabel.textContent = 'Create New Task';
});

// Open modal pre-filled for "Edit Task"
function openEditTaskModal(task) {
    taskIdInput.value = task.id;
    taskTitleInput.value = task.title;
    taskDescriptionInput.value = task.description || '';
    taskStatusInput.value = task.status;
    taskAssigneeInput.value = task.assigned_to || '';

    taskModalLabel.textContent = 'Update Task';
    taskModal.show();
}
// Handle Form Submission (Create or Update)
taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = taskIdInput.value;
    const title = taskTitleInput.value.trim();
    const description = taskDescriptionInput.value.trim();
    const status = taskStatusInput.value;
    if (!title) return;
    try {
        const url = id
            ? `${API_URL}/${id}`
            : `${API_URL}/${projectId}`;
        const response = await fetch(url, {
            method: id ? "PUT" : "POST",
            headers,
            body: JSON.stringify({
                title,
                description,
                status, assigned_to: taskAssigneeInput.value || null
            })
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message);
        }
        taskModal.hide();
        await loadTasks();
        Toastify({
            text: id ? "Task updated!" : "Task created!",
            duration: 2000,
            gravity: "top",
            position: "right"
        }).showToast();
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
});
// Delete Task
async function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) {
        return;
    }
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
            headers
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message);
        }
        await loadTasks();
        Toastify({
            text: "Task deleted successfully!",
            duration: 2000
        }).showToast();
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}
// Quick status update from card dropdown
async function updateTaskStatus(id, newStatus) {
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "PUT",
            headers,
            body: JSON.stringify({
                status: newStatus
            })
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message);
        }
        await loadTasks();
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}
// Initial render
document.addEventListener('DOMContentLoaded', async () => {
    await loadProjectMembers();
    await loadSubmission();
    await loadTasks();

    try {
        await initializeRealtime();
    } catch (error) {
        console.error("Could not initialize Supabase Realtime:", error);
        Toastify({
            text: "Live task updates are unavailable. Reload the page to retry.",
            duration: 5000,
            gravity: "top",
            position: "right",
            style: { background: "#ff2134", borderRadius: "8px" }
        }).showToast();
    }
});