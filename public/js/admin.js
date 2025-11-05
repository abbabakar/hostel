// --- Global State and Utility (Unchanged) ---
const API_URL = '/api/admin';
const authToken = localStorage.getItem('authToken');

if (!authToken || localStorage.getItem('userType') !== 'admin') {
    window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('profileEmailDisplay').textContent = 'admin@gmail.com'; 
    
    setupNavigation();
    
    // Initial load for both main sections
    fetchRequests();
    fetchTechnicians();
    
    // Event Listeners for Forms/Modals (Unchanged)
    document.getElementById('assignRequestForm').addEventListener('submit', handleAssignRequestSubmission);
    document.getElementById('statusUpdateForm').addEventListener('submit', handleStatusUpdateSubmission);
    document.getElementById('technicianForm').addEventListener('submit', handleTechnicianSubmission);
});

function handleLogout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userType');
    window.location.href = 'login.html';
}

function setupNavigation() {
    const navBtns = document.querySelectorAll('.nav-btn');
    const contentSections = document.querySelectorAll('.content-section');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-content');

            navBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            contentSections.forEach(section => section.classList.add('hidden'));

            const targetSection = document.getElementById(targetId);
            if (targetSection) {
                targetSection.classList.remove('hidden');
            }

            // Reload data specific to the section
            if (targetId === 'all-requests-section') {
                fetchRequests();
            } else if (targetId === 'technicians-section') {
                fetchTechnicians();
            } else if (targetId === 'stats-section') { // NEW
                fetchStats(); 
            }
        });
    });
}

function displayMessage(elementId, message, isSuccess = true) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.classList.remove('hidden', 'success', 'error');
    if (isSuccess) {
        el.classList.add('success');
    } else {
        el.classList.add('error');
    }
    setTimeout(() => {
        el.classList.add('hidden');
    }, 4000);
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
}

// =========================================================
// 1. STATS OVERVIEW MANAGEMENT (NEW)
// =========================================================

async function fetchStats() {
    const statsGrid = document.getElementById('stats-grid');
    const messageEl = document.getElementById('stats-message');
    statsGrid.innerHTML = '';
    messageEl.classList.add('hidden');

    try {
        const response = await fetch(`${API_URL}/stats`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.status === 401 || response.status === 403) {
             handleLogout();
             return;
        }

        const stats = await response.json();
        
        // Example stats data structure expected from backend:
        // { total_requests: 15, pending_requests: 5, resolved_requests: 8, technician_count: 2 }

        const statData = [
            { label: 'Total Complaints', value: stats.total_requests || 0, class: 'total' },
            { label: 'Pending Requests', value: stats.pending_requests || 0, class: 'pending' },
            { label: 'Resolved Requests', value: stats.resolved_requests || 0, class: 'resolved' },
            { label: 'Active Technicians', value: stats.technician_count || 0, class: 'technicians' }
        ];

        statsGrid.innerHTML = statData.map(createStatBox).join('');
        
    } catch (error) {
        console.error('Stats fetch error:', error);
        displayMessage('stats-message', 'Failed to load system statistics.', false);
    }
}

function createStatBox(stat) {
    return `
        <div class="stat-box ${stat.class}">
            <h4>${stat.label}</h4>
            <div class="stat-value">${stat.value}</div>
        </div>
    `;
}

// =========================================================
// 2. MAINTENANCE REQUEST MANAGEMENT (fetchRequests, createRequestCard, etc. - Unchanged)
// =========================================================

async function fetchRequests() {
    const listArea = document.getElementById('all-requests-list-area');
    listArea.innerHTML = '<p>Loading all maintenance requests...</p>';

    const statusFilter = document.getElementById('statusFilter').value;
    
    try {
        const response = await fetch(`${API_URL}/requests`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.status === 401 || response.status === 403) {
             handleLogout();
             return;
        }

        let requests = await response.json();

        if (statusFilter !== 'all') {
            requests = requests.filter(req => req.status === statusFilter);
        }

        if (requests.length === 0) {
            listArea.innerHTML = `<p>No requests found for status: ${statusFilter}.</p>`;
            return;
        }

        listArea.innerHTML = requests.map(request => createRequestCard(request)).join('');
        
    } catch (error) {
        console.error('Fetch error:', error);
        listArea.innerHTML = '<p class="error">Failed to load maintenance requests.</p>';
    }
}

function createRequestCard(request) {
    const isPending = request.status === 'Pending';
    const isInProgress = request.status === 'In Progress';
    const imageDisplay = request.image_path 
        ? `<p><a href="${request.image_path}" target="_blank">View Image</a></p>`
        : '';
    
    const submittedDate = new Date(request.created_at).toLocaleString();
    const assignedTech = request.technician_first_name 
        ? `${request.technician_first_name} ${request.technician_last_name}` 
        : 'Unassigned';

    return `
        <div class="request-card status-${request.status.replace(/\s/g, '-')}" data-request-id="${request.request_id}">
            <h3>[${request.category}] ${request.hostel_name}, Room ${request.room_number}</h3>
            <p><strong>Student:</strong> ${request.student_first_name} ${request.student_last_name} (${request.reg_number})</p>
            <p><strong>Description:</strong> ${request.description}</p>
            ${imageDisplay}
            <p class="request-meta">
                Status: <strong>${request.status}</strong> | 
                Assigned To: ${assignedTech} |
                Submitted: ${submittedDate}
            </p>
            
            <div class="request-actions">
                ${isPending ? 
                    `<button class="edit-btn small-btn" onclick="openAssignModal(${request.request_id}, '${request.category}', '${request.hostel_name}', '${request.room_number}')">Assign</button>` 
                    : ''
                }
                ${isInProgress ? 
                    `<button class="green-btn small-btn" onclick="openStatusUpdateModal(${request.request_id}, '${request.category}', '${request.hostel_name}', '${request.room_number}')">Resolve/Reject</button>` 
                    : ''
                }
                ${isPending ? 
                    `<button class="delete-btn small-btn" onclick="deleteRequest(${request.request_id})">Reject (Quick)</button>` 
                    : ''
                }
            </div>
        </div>
    `;
}

// --- Request Assignment (openAssignModal, handleAssignRequestSubmission - Functionality Unchanged) ---
async function openAssignModal(id, category, hostel, room) {
    document.getElementById('assignRequestId').value = id;
    document.getElementById('assignRequestSummary').textContent = `${category} in ${hostel}, Room ${room}`;

    await fillTechnicianSelect(document.getElementById('technicianSelect'));

    document.getElementById('assignRequestModal').classList.remove('hidden');
    document.getElementById('assign-message').classList.add('hidden');
}

async function handleAssignRequestSubmission(e) {
    e.preventDefault();
    const requestId = document.getElementById('assignRequestId').value;
    const technician_id = document.getElementById('technicianSelect').value;
    
    const requestData = { technician_id };

    try {
        const response = await fetch(`${API_URL}/requests/${requestId}/assign`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();
        if (response.ok) {
            displayMessage('assign-message', data.message, true);
            setTimeout(() => {
                closeModal('assignRequestModal');
                fetchRequests();
            }, 1000);
        } else {
            displayMessage('assign-message', data.message || 'Failed to assign request.', false);
        }
    } catch (error) {
        displayMessage('assign-message', 'Network error. Could not assign request.', false);
    }
}

// --- Status Update (openStatusUpdateModal, handleStatusUpdateSubmission, deleteRequest - Functionality Unchanged) ---
function openStatusUpdateModal(id, category, hostel, room) {
    document.getElementById('updateRequestId').value = id;
    document.getElementById('updateRequestSummary').textContent = `${category} in ${hostel}, Room ${room}`;
    document.getElementById('resolutionNotes').value = ''; 
    document.getElementById('statusUpdateModal').classList.remove('hidden');
    document.getElementById('status-message').classList.add('hidden');
}

async function handleStatusUpdateSubmission(e) {
    e.preventDefault();
    const requestId = document.getElementById('updateRequestId').value;
    const status = document.getElementById('statusAction').value;
    const resolution_notes = document.getElementById('resolutionNotes').value;

    if (!resolution_notes) {
        displayMessage('status-message', 'Resolution notes are required.', false);
        return;
    }
    
    const requestData = { status, resolution_notes };

    try {
        const response = await fetch(`${API_URL}/requests/${requestId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();
        if (response.ok) {
            displayMessage('status-message', data.message, true);
            setTimeout(() => {
                closeModal('statusUpdateModal');
                fetchRequests();
            }, 1000);
        } else {
            displayMessage('status-message', data.message || 'Failed to update status.', false);
        }
    } catch (error) {
        displayMessage('status-message', 'Network error. Could not update status.', false);
    }
}

async function deleteRequest(requestId) {
    if (!confirm('Are you sure you want to REJECT this PENDING request? This will mark it as Rejected and add notes.')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/requests/${requestId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ status: 'Rejected', resolution_notes: 'Rejected by admin during quick review.' })
        });

        const data = await response.json();
        
        if (response.ok) {
             alert('Request rejected successfully.');
             fetchRequests();
        } else {
             alert(data.message || 'Failed to reject request.');
        }
    } catch (error) {
        alert('Network error. Could not reject request.');
    }
}

// =========================================================
// 3. TECHNICIAN MANAGEMENT (CRUD - Unchanged)
// =========================================================
let allTechnicians = [];
async function fetchTechnicians() {
    const listArea = document.getElementById('technicians-list-area');
    listArea.innerHTML = '<p>Loading technicians...</p>';

    try {
        const response = await fetch(`${API_URL}/technicians`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.status === 401 || response.status === 403) {
             handleLogout();
             return;
        }

        const technicians = await response.json();
        allTechnicians = technicians;

        if (technicians.length === 0) {
            listArea.innerHTML = '<p>No technicians registered yet.</p>';
            return;
        }

        listArea.innerHTML = createTechnicianTable(technicians);
        
    } catch (error) {
        console.error('Fetch error:', error);
        listArea.innerHTML = '<p class="error">Failed to load technicians.</p>';
    }
}

async function fillTechnicianSelect(selectElement) {
    if (allTechnicians.length === 0) {
        await fetchTechnicians();
    }

    selectElement.innerHTML = '<option value="" disabled selected>Select a Technician</option>';
    allTechnicians.forEach(tech => {
        const option = document.createElement('option');
        option.value = tech.technician_id;
        option.textContent = `${tech.first_name} ${tech.last_name} (${tech.expertise})`;
        selectElement.appendChild(option);
    });
}

function createTechnicianTable(technicians) {
    let tableHTML = `
        <table>
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Expertise</th>
                    <th>Phone</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
    `;

    technicians.forEach(tech => {
        tableHTML += `
            <tr>
                <td>${tech.first_name} ${tech.last_name}</td>
                <td>${tech.email}</td>
                <td>${tech.expertise}</td>
                <td>${tech.phone_number || 'N/A'}</td>
                <td>
                    <button class="edit-btn small-btn" onclick="openTechnicianModal('edit', ${tech.technician_id})">Edit</button>
                    <button class="delete-btn small-btn" onclick="deleteTechnician(${tech.technician_id})">Delete</button>
                </td>
            </tr>
        `;
    });

    tableHTML += `
            </tbody>
        </table>
    `;
    return tableHTML;
}

function openTechnicianModal(mode, techId = null) {
    const modalTitle = document.getElementById('technicianModalTitle');
    const submitBtn = document.getElementById('techSubmitBtn');
    const form = document.getElementById('technicianForm');
    form.reset();
    document.getElementById('techId').value = '';
    document.getElementById('tech-message').classList.add('hidden');

    if (mode === 'create') {
        modalTitle.textContent = 'Add New Technician';
        submitBtn.textContent = 'Add Technician';
        submitBtn.classList.add('green-btn');
    } else if (mode === 'edit') {
        modalTitle.textContent = 'Edit Technician';
        submitBtn.textContent = 'Update Technician';
        submitBtn.classList.remove('green-btn');

        const tech = allTechnicians.find(t => t.technician_id === techId);
        if (tech) {
            document.getElementById('techId').value = tech.technician_id;
            document.getElementById('techFirstName').value = tech.first_name;
            document.getElementById('techLastName').value = tech.last_name;
            document.getElementById('techEmail').value = tech.email;
            document.getElementById('techPhone').value = tech.phone_number || '';
            document.getElementById('techExpertise').value = tech.expertise;
        }
    }
    document.getElementById('technicianModal').classList.remove('hidden');
}

async function handleTechnicianSubmission(e) {
    e.preventDefault();
    const techId = document.getElementById('techId').value;
    const isEditing = !!techId;
    
    const technicianData = {
        first_name: document.getElementById('techFirstName').value,
        last_name: document.getElementById('techLastName').value,
        email: document.getElementById('techEmail').value,
        phone_number: document.getElementById('techPhone').value,
        expertise: document.getElementById('techExpertise').value,
    };

    const url = isEditing ? `${API_URL}/technicians/${techId}` : `${API_URL}/technicians`;
    const method = isEditing ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(technicianData)
        });

        const data = await response.json();
        const msgEl = document.getElementById('tech-message');

        if (response.ok) {
            displayMessage('tech-message', data.message, true);
            setTimeout(() => {
                closeModal('technicianModal');
                fetchTechnicians();
            }, 1000);
        } else {
            displayMessage('tech-message', data.message || `Failed to ${isEditing ? 'update' : 'add'} technician.`, false);
        }
    } catch (error) {
        displayMessage('tech-message', 'Network error. Could not connect to server.', false);
    }
}

async function deleteTechnician(techId) {
    if (!confirm('Are you sure you want to delete this technician? Note: This will NOT delete existing assignments, they will be set to UNASSIGNED.')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/technicians/${techId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const data = await response.json();
        
        if (response.ok) {
             alert('Technician deleted successfully.');
             fetchTechnicians();
        } else {
             alert(data.message || 'Failed to delete technician.');
        }
    } catch (error) {
        alert('Network error. Could not delete technician.');
    }
}