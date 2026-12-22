const token = localStorage.getItem('token');
const savedUser = localStorage.getItem('user');
const user = savedUser ? JSON.parse(savedUser) : null;

if (!token || !user) {
    window.location.href = '../login.html';
}

const urlParams = new URLSearchParams(window.location.search);
const organizationId = urlParams.get('id');

if (!organizationId) {
    window.location.href = 'student-dashboard.html';
}

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '../login.html';
    });
}
let currentGroupId = null;
const loadingIndicator = document.getElementById('loadingIndicator');
const createProjectCard = document.getElementById('createProjectCard');
const createProjectForm = document.getElementById('createProjectForm');
const createProjectBtn = document.getElementById('createProjectBtn');
const projectTitleInput = document.getElementById('projectTitle');
const groupNameInput = document.getElementById('groupName');
const projectDescInput = document.getElementById('projectDesc');

const projectDetailsCard = document.getElementById('projectDetailsCard');
const displayProjectTitle = document.getElementById('displayProjectTitle');
const displayGroupName = document.getElementById('displayGroupName');
const displayProjectDesc = document.getElementById('displayProjectDesc');
const inviteMembersBtn = document.getElementById('inviteMembersBtn');
const projectMembersList = document.getElementById('projectMembersList');
const openProjectDetailsBtn = document.getElementById('openProjectDetailsBtn');

const inviteModal = document.getElementById('inviteMembersModal');
const inviteStudentSelect = document.getElementById('inviteStudentSelect');
const inviteStudentForm = document.getElementById('inviteStudentForm');
const inviteError = document.getElementById('inviteError');
const sendInviteBtn = document.getElementById('sendInviteBtn');

function showProjectDetails(project, isLeader, members) {
    if (!project) return;

    currentGroupId = project.id;

    displayProjectTitle.textContent = project.project_title;
    displayGroupName.textContent = project.name;
    displayProjectDesc.textContent =
        project.description || 'No description provided.';

    inviteMembersBtn.classList.toggle('d-none', !isLeader);

    if (Array.isArray(members)) {
        projectMembersList.innerHTML = members.map(member => `
            <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 bg-light">
                <div>
                    <span class="fw-semibold">${member.name}</span>
                    ${member.rollno
                ? `<span class="text-muted small ms-2">(Roll No: ${member.rollno})</span>`
                : ''}
                </div>
                ${member.isLeader ? 'Leader' : 'Member'}
            </div>
        `).join('');
    }

    createProjectCard.classList.add('d-none');
    projectDetailsCard.classList.remove('d-none');
}

inviteModal.addEventListener('show.bs.modal', async () => {
    inviteStudentSelect.innerHTML =
        '<option value="">Loading students...</option>';
    inviteStudentSelect.disabled = true;
    inviteError.textContent = '';
    inviteError.classList.add('d-none');

    try {
        const response = await fetch(
            `https://typroject-huyg.onrender.com/api/students/organization-details/${encodeURIComponent(organizationId)}/inviteable-students`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not load students.');
        }

        if (!Array.isArray(result.students)) {
            throw new Error('The server returned an invalid student list.');
        }

        inviteStudentSelect.innerHTML =
            '<option value="">Choose a student</option>';

        result.students.forEach(student => {
            const option = document.createElement('option');
            option.value = student.id;
            option.textContent =
                `${student.name} (${student.rollno || 'no roll number'})`;
            inviteStudentSelect.appendChild(option);
        });

        if (result.students.length === 0) {
            inviteStudentSelect.innerHTML =
                '<option value="">No eligible students</option>';
        } else {
            inviteStudentSelect.disabled = false;
        }
    } catch (error) {
        inviteStudentSelect.innerHTML =
            '<option value="">Could not load students</option>';
        inviteError.textContent = error.message;
        inviteError.classList.remove('d-none');
    }
});

inviteStudentForm.addEventListener('submit', async event => {
    event.preventDefault();

    const studentId = inviteStudentSelect.value;
    inviteError.textContent = '';
    inviteError.classList.add('d-none');

    if (!currentGroupId || !studentId) {
        inviteError.textContent = 'Choose a student to invite.';
        inviteError.classList.remove('d-none');
        return;
    }

    sendInviteBtn.disabled = true;
    sendInviteBtn.textContent = 'Sending...';

    try {
        const response = await fetch(
            `https://typroject-huyg.onrender.com/api/students/groups/${encodeURIComponent(currentGroupId)}/invitations`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ studentId })
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not send invitation.');
        }

        bootstrap.Modal.getOrCreateInstance(inviteModal).hide();
        inviteStudentForm.reset();

        Toastify({
            text: result.message || 'Invitation sent successfully.',
            duration: 3000,
            gravity: 'top',
            position: 'right',
            style: { background: '#00b09b', borderRadius: '10px' }
        }).showToast();
    } catch (error) {
        inviteError.textContent =
            error.message || 'Could not connect to the backend.';
        inviteError.classList.remove('d-none');
    } finally {
        sendInviteBtn.disabled = false;
        sendInviteBtn.textContent = 'Send invite';
    }
});


async function loadMyProject() {
    if (loadingIndicator) loadingIndicator.classList.remove('d-none');
    if (createProjectCard) createProjectCard.classList.add('d-none');
    if (projectDetailsCard) projectDetailsCard.classList.add('d-none');

    try {
        const response = await fetch(`https://typroject-huyg.onrender.com/api/students/my-project/${organizationId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (response.ok && result.success && result.hasProject) {
            showProjectDetails(result.project, result.isLeader, result.members);
        } else {
            createProjectCard.classList.remove('d-none');
        }
    } catch (err) {
        console.error('Failed to load project details:', err);
        createProjectCard.classList.remove('d-none');
    } finally {
        if (loadingIndicator) loadingIndicator.classList.add('d-none');
    }
}

if (createProjectForm) {
    createProjectForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const projectTitle = projectTitleInput.value.trim();
        const groupName = groupNameInput.value.trim();
        const projectDesc = projectDescInput.value.trim();

        if (!projectTitle || !groupName) {
            Toastify({
                text: "Project title and group name are required.",
                duration: 2500,
                gravity: "top",
                position: "right",
                style: { background: "#ff2134ff", borderRadius: "10px" }
            }).showToast();
            return;
        }

        createProjectBtn.disabled = true;
        createProjectBtn.innerText = "Creating Project...";

        try {
            const response = await fetch('https://typroject-huyg.onrender.com/api/students/create-project', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    organization_id: organizationId,
                    project_title: projectTitle,
                    group_name: groupName,
                    description: projectDesc
                })
            });

            const result = await response.json();

            if (response.ok && result.success) {
                Toastify({
                    text: result.message || "Project created successfully!",
                    duration: 2500,
                    gravity: "top",
                    position: "right",
                    style: { background: "#00b09b", borderRadius: "10px" }
                }).showToast();

                showProjectDetails(result.group, result.isLeader, result.members);
            } else {
                Toastify({
                    text: result.message || "Failed to create project.",
                    duration: 3000,
                    gravity: "top",
                    position: "right",
                    style: { background: "#ff2134ff", borderRadius: "10px" }
                }).showToast();

                createProjectBtn.disabled = false;
                createProjectBtn.innerText = "Create Project";
            }

        } catch (err) {
            console.error('Create project error:', err);
            Toastify({
                text: "Network error. Please try again.",
                duration: 3000,
                gravity: "top",
                position: "right",
                style: { background: "#ff2134ff", borderRadius: "10px" }
            }).showToast();

            createProjectBtn.disabled = false;
            createProjectBtn.innerText = "Create Project";
        }
    });
}

if (openProjectDetailsBtn) {
    openProjectDetailsBtn.addEventListener('click', () => {
        if (!currentGroupId) {
            Toastify({
                text: "Project ID not found.",
                duration: 2500,
                gravity: "top",
                position: "right",
                style: { background: "#ff2134", borderRadius: "10px" }
            }).showToast();
            return;
        }

        // Navigate to project details page with project and organization id
        window.location.href = `project-details.html?projectId=${encodeURIComponent(currentGroupId)}&orgId=${encodeURIComponent(organizationId)}`;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadMyProject();
});
