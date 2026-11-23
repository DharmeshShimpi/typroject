// Check user login
const token = localStorage.getItem('token');
const savedUser = localStorage.getItem('user');
const user = savedUser ? JSON.parse(savedUser) : null;

if (!token || !user) {
    window.location.href = '../login.html';
}

// Read parameters from URL (projectId & orgId)
const urlParams = new URLSearchParams(window.location.search);
const projectId = urlParams.get('projectId');
const orgId = urlParams.get('orgId');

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

// Tasks list (starts empty)
let tasks = [];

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
    taskAssigneeInput.value = task.assignee || '';

    taskModalLabel.textContent = 'Update Task';
    taskModal.show();
}

// Handle Form Submission (Create or Update)
taskForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const id = taskIdInput.value;
    const title = taskTitleInput.value.trim();
    const description = taskDescriptionInput.value.trim();
    const status = taskStatusInput.value;
    const assignee = taskAssigneeInput.value.trim();

    if (!title) return;

    if (id) {
        // Update existing task
        const existingTask = tasks.find(t => t.id === id);
        if (existingTask) {
            existingTask.title = title;
            existingTask.description = description;
            existingTask.status = status;
            existingTask.assignee = assignee;
        }

        Toastify({
            text: "Task updated successfully!",
            duration: 2000,
            gravity: "top",
            position: "right",
            style: { background: "#00b09b", borderRadius: "8px" }
        }).showToast();
    } else {
        // Create new task
        const newTask = {
            id: Date.now().toString(),
            title,
            description,
            status,
            assignee
        };
        tasks.push(newTask);

        Toastify({
            text: "Task created successfully!",
            duration: 2000,
            gravity: "top",
            position: "right",
            style: { background: "#00b09b", borderRadius: "8px" }
        }).showToast();
    }

    taskModal.hide();
    renderTasks();
});

// Delete Task
function deleteTask(id) {
    if (confirm("Are you sure you want to delete this task?")) {
        tasks = tasks.filter(t => t.id !== id);
        renderTasks();

        Toastify({
            text: "Task deleted.",
            duration: 2000,
            gravity: "top",
            position: "right",
            style: { background: "#ff2134", borderRadius: "8px" }
        }).showToast();
    }
}

// Quick status update from card dropdown
function updateTaskStatus(id, newStatus) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.status = newStatus;
        renderTasks();
    }
}

// Initial render
document.addEventListener('DOMContentLoaded', () => {
    renderTasks();
});
