const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');
const organizationId = new URLSearchParams(location.search).get('id');

const loading = document.getElementById('loadingState');
const error = document.getElementById('errorState');
const page = document.getElementById('organizationPage');

document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    location.href = '../login.html';
});

function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

function renderSubmission(submission) {
    if (!submission) {
        return '<p class="text-muted mt-2 mb-0">Not submitted</p>';
    }

    const statusLabels = {
        pending: 'Pending review',
        approved: 'Approved',
        revision_requested: 'Revision requested',
        rejected: 'Rejected'
    };
    const statusClasses = {
        pending: 'text-bg-warning',
        approved: 'text-bg-success',
        revision_requested: 'text-bg-info',
        rejected: 'text-bg-danger'
    };

    const links = [
        ['Repository', submission.repository_url],
        ['Demo', submission.demo_url],
        ['Document', submission.document_url]
    ].filter(([, url]) => url).map(([label, url]) =>
        `<a class="me-2" href="${safe(url)}" target="_blank" rel="noopener noreferrer">${safe(label)}</a>`
    ).join('');

    const buttons = submission.status === 'pending'
        ? `
            <button type="button" class="btn btn-success btn-sm review-submission" data-id="${submission.id}" data-status="approved">Approve</button>
            <button type="button" class="btn btn-warning btn-sm review-submission" data-id="${submission.id}" data-status="revision_requested">Request revision</button>
            <button type="button" class="btn btn-danger btn-sm review-submission" data-id="${submission.id}" data-status="rejected">Reject</button>
        `
        : '';

    return `
        <div class="mt-3 pt-3 border-top">
            <span class="badge ${statusClasses[submission.status] || 'text-bg-secondary'}">${safe(statusLabels[submission.status] || submission.status)}</span>
            ${links ? `<div class="mt-2">${links}</div>` : ''}
            ${submission.notes ? `<p class="mt-2 mb-1">${safe(submission.notes)}</p>` : ''}
            ${submission.feedback ? `<p class="mb-2"><strong>Feedback:</strong> ${safe(submission.feedback)}</p>` : ''}
            ${buttons ? `<div class="d-flex gap-2 mt-2">${buttons}</div>` : ''}
        </div>
    `;
}

async function loadOverview() {
    if (!token || user?.role !== 'teacher') {
        location.href = '../login.html';
        return;
    }

    if (!organizationId) {
        error.textContent = 'Organization ID is missing.';
        error.classList.remove('d-none');
        loading.classList.add('d-none');
        return;
    }

    try {
        const response = await fetch(
            `http://localhost:5000/api/organizations/${encodeURIComponent(organizationId)}/overview`,
            { headers: { Authorization: `Bearer ${token}` } }
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not load organization.');
        }

        const { organization, students = [], groups = [], stats = {} } = result;

        document.getElementById('organizationName').textContent = organization.name;
        document.getElementById('organizationMeta').textContent =
            `${organization.academic_year} · ${organization.department}`;
        document.getElementById('organizationDescription').textContent =
            organization.description || 'No description provided.';
        document.getElementById('organizationCode').textContent = organization.join_code;

        document.getElementById('studentCount').textContent = stats.studentCount ?? students.length;
        document.getElementById('groupCount').textContent = stats.groupCount ?? groups.length;
        document.getElementById('unassignedCount').textContent = stats.studentsWithoutGroup ?? 0;
        document.getElementById('groupsLabel').textContent = `${groups.length} groups`;
        document.getElementById('studentsLabel').textContent = `${students.length} students`;

        document.getElementById('groupsList').innerHTML = groups.length
            ? groups.map(group => `
                <article class="group-panel">
                    <h3>${safe(group.name)}</h3>
                    ${group.projectTitle ? `<p><strong>Project:</strong> ${safe(group.projectTitle)}</p>` : ''}
                    ${group.description ? `<p>${safe(group.description)}</p>` : ''}
                    <p>${(group.members || []).length} students</p>
                    ${renderSubmission(group.submission)}
                    ${(group.members || []).map(member =>
                `<div class="group-member">${safe(member.name)} · ${safe(member.rollno || '')}</div>`
            ).join('')}
                </article>
            `).join('')
            : '<p>No groups yet.</p>';

        document.querySelectorAll('.review-submission').forEach(button => {
            button.addEventListener('click', async () => {
                const submissionId = button.dataset.id;
                const status = button.dataset.status;
                const defaultPrompt = status === 'revision_requested'
                    ? 'Describe the changes required'
                    : status === 'rejected'
                        ? 'Optional rejection reason'
                        : 'Optional approval feedback';
                const feedback = prompt(defaultPrompt, '') || '';

                button.disabled = true;
                try {
                    const response = await fetch(
                        `http://localhost:5000/api/submissions/${encodeURIComponent(submissionId)}/review`,
                        {
                            method: 'PATCH',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`
                            },
                            body: JSON.stringify({ status, feedback })
                        }
                    );
                    const result = await response.json();
                    if (!response.ok || !result.success) {
                        throw new Error(result.message || 'Could not review submission');
                    }
                    await loadOverview();
                } catch (reviewError) {
                    button.disabled = false;
                    alert(reviewError.message);
                }
            });
        });

        const groupNames = new Map();
        groups.forEach(group => (group.members || []).forEach(member => {
            groupNames.set(member.id, group.name);
        }));

        document.getElementById('studentsTableBody').innerHTML = students.length
            ? students.map(student => `
                <tr>
                    <td>${safe(student.name)}</td>
                    <td>${safe(student.rollno || '—')}</td>
                    <td>${safe(groupNames.get(student.id) || 'Not assigned')}</td>
                    <td>${student.joinedAt ? new Date(student.joinedAt).toLocaleDateString() : '—'}</td>
                </tr>
            `).join('')
            : '<tr><td colspan="4">No students have joined yet.</td></tr>';

        loading.classList.add('d-none');
        page.classList.remove('d-none');
    } catch (err) {
        loading.classList.add('d-none');
        error.textContent = err.message || 'Could not connect to the backend.';
        error.classList.remove('d-none');
    }
}

loadOverview();

const deleteOrgBtn = document.getElementById('deleteOrgBtn');
if (deleteOrgBtn) {
    deleteOrgBtn.addEventListener('click', async () => {
        const orgName = document.getElementById('organizationName').textContent;
        if (!confirm(`Are you sure you want to delete "${orgName}"? All members and groups will also be deleted.`)) {
            return;
        }

        try {
            const response = await fetch(`http://localhost:5000/api/organizations/${encodeURIComponent(organizationId)}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const result = await response.json();

            if (response.ok && result.success) {
                window.location.href = 'teacher-dashboard.html';
            } else {
                alert('Failed to delete organization: ' + result.message);
            }
        } catch (err) {
            console.error('Error deleting organization:', err);
            alert('Could not connect to the backend server.');
        }
    });
}