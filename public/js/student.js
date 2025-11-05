// --- Global State and Utility ---
const API_URL = "/api/students";
const authToken = localStorage.getItem("authToken");
// We need these keys for the profile and display
const userId = localStorage.getItem("userId");
const userEmail = localStorage.getItem("email");

// Ensure user is authenticated and is a student
if (!authToken || localStorage.getItem("userType") !== "student") {
    window.location.href = "login.html";
}

document.getElementById("profileEmailDisplay").innerHTML = userEmail;

document.addEventListener("DOMContentLoaded", () => {
    // Set up initial user info and fetch full profile/stats
    fetchProfile();

    // Setup Navigation
    setupNavigation();

    // Load requests when the page loads (to fill the request-message element needed for delete feedback)
    fetchRequests();

    // Event Listeners for Forms
    document
        .getElementById("newRequestForm")
        .addEventListener("submit", handleNewRequestSubmission);
    document
        .getElementById("editRequestForm")
        .addEventListener("submit", handleEditRequestSubmission);
});

function handleLogout() {
    localStorage.removeItem("authToken");
    localStorage.removeItem("userType");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userId");
    window.location.href = "login.html";
}

function setupNavigation() {
    const navBtns = document.querySelectorAll(".nav-btn");
    const contentSections = document.querySelectorAll(".content-section");

    navBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const targetId = btn.getAttribute("data-content");

            // 1. Update active class on buttons
            navBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            // 2. Hide all sections
            contentSections.forEach(section => section.classList.add("hidden"));

            // 3. Show the target section
            const targetSection = document.getElementById(targetId);
            if (targetSection) {
                targetSection.classList.remove("hidden");
            }

            // 4. Reload data specific to the section
            if (targetId === "requests-list-section") {
                fetchRequests();
            } else if (targetId === "profile-section") {
                fetchProfile(); // Re-fetch profile/stats when viewing the profile
            }
        });
    });
}

function displayMessage(elementId, message, isSuccess = true) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.classList.remove("hidden", "success", "error");
    if (isSuccess) {
        el.classList.add("success");
    } else {
        el.classList.add("error");
    }
    setTimeout(() => {
        el.classList.add("hidden");
    }, 4000);
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add("hidden");
}

// =========================================================
// 1. PROFILE AND STATS MANAGEMENT
// =========================================================

async function fetchProfile() {
    // FIX: Set email only in the header (as per requirement: Student | email)
    document.getElementById("profileEmailDisplay").textContent =
        userEmail || "N/A";

    // Ensure the profile section shows loading state
    const profileSection = document.getElementById("student-profile-details");
    profileSection.innerHTML = "<p>Loading profile details...</p>";

    try {
        const response = await fetch(`${API_URL}/profile`, {
            headers: { Authorization: `Bearer ${authToken}` }
        });

        if (response.status === 401 || response.status === 403) {
            handleLogout();
            return;
        }

        const profile = await response.json();

        // 2. Populate the 'My Profile' section
        displayProfileCard(profile);
    } catch (error) {
        console.error("Profile fetch error:", error);
        // Show an error message if fetch fails
        profileSection.innerHTML =
            '<p class="error">Failed to load profile details and statistics. Please try again later.</p>';
    }
}

function displayProfileCard(profile) {
    const profileSection = document.getElementById("student-profile-details");

    // Check if stats are available; if not, use empty object
    const stats = profile.stats || {};

    profileSection.innerHTML = `
        <div class="profile-card">
            <h3 style="color : blue;">Student Profile</h3>
            
            <div class="profile-info-grid">
                <p><strong>Name:</strong> ${profile.first_name} ${
                    profile.last_name
                }</p>
                <p><strong>Reg Number:</strong> ${
                    profile.reg_number || "N/A"
                }</p>
                <p><strong>Email:</strong> ${profile.email}</p>
                <p><strong>Hostel:</strong> ${profile.hostel_name || "N/A"}</p>
                <p><strong>Room:</strong> ${profile.room_number || "N/A"}</p>
            </div>
            
            <hr class="stats-divider">

            <h4 style="color : blue;">Complaint Statistics</h4>
            <div class="stats-grid">
                <div class="stat-box total">
                    <h4>Total Submitted</h4>
                    <div class="stat-value" style="color: orangered;">${stats.total_requests || 0}</div>
                </div>
                 <div class="stat-box pending">
                    <h4>Pending</h4>
                    <div class="stat-value" style="color: blue;">${stats.pending_requests || 0}</div>
                </div>
               <div class="stat-box resolved" style="color: green;">
                    <h4>Resolved</h4>
                    <div class="stat-value">${
                        stats.resolved_requests || 0
                    }</div>
                    </div>
                 
            </div>
        </div>
    `;
}

// =========================================================
// 2. REQUEST SUBMISSION, LISTING, EDITING, AND DELETING
// =========================================================

// --- Request Submission ---
async function handleNewRequestSubmission(e) {
    e.preventDefault();

    const formData = new FormData(e.target);

    // Add required text fields to the FormData object
    formData.append(
        "hostel_name",
        document.getElementById("reqHostelName").value
    );
    formData.append(
        "room_number",
        document.getElementById("reqRoomNumber").value
    );
    formData.append("category", document.getElementById("reqCategory").value);
    formData.append(
        "description",
        document.getElementById("reqDescription").value
    );

    try {
        const response = await fetch(`${API_URL}/requests`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${authToken}`
            },
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            displayMessage(
                "request-message",
                "Request submitted successfully!",
                true
            );
            e.target.reset();
        } else {
            displayMessage(
                "request-message",
                data.message || "Failed to submit request.",
                false
            );
        }
    } catch (error) {
        console.error("Submission error:", error);
        displayMessage(
            "request-message",
            "Network error. Could not connect to server.",
            false
        );
    }
}

// --- Request Listing ---
async function fetchRequests() {
    const listArea = document.getElementById("requests-list-area");
    listArea.innerHTML = "<p>Loading requests...</p>";

    try {
        const response = await fetch(`${API_URL}/requests`, {
            headers: { Authorization: `Bearer ${authToken}` }
        });

        if (response.status === 401 || response.status === 403) {
            handleLogout();
            return;
        }

        const requests = await response.json();

        if (requests.length === 0) {
            listArea.innerHTML =
                "<p>You have not submitted any maintenance requests yet.</p>";
            return;
        }

        listArea.innerHTML = requests
            .map(request => createRequestCard(request))
            .join("");
    } catch (error) {
        console.error("Fetch error:", error);
        listArea.innerHTML = '<p class="error">Failed to load requests.</p>';
    }
}

function createRequestCard(request) {
    const isPending = request.status === "Pending";
    const isResolved = request.status === "Resolved";
    const imageDisplay = request.image_path
        ? `<p><a href="${request.image_path}" target="_blank">View Attached Image</a></p>`
        : "";

    const submittedDate = new Date(request.created_at).toLocaleString();

    return `
        <div class="request-card status-${request.status.replace(
            /\s/g,
            "-"
        )}" data-request-id="${request.request_id}">
            <h3>${request.category} Issue in ${request.hostel_name}, Room ${
                request.room_number
            }</h3>
            <p class="request-meta">
                Status: <strong>${request.status}</strong> | 
                Submitted: ${submittedDate}
            </p>
            <p>Description: ${request.description}</p>
            ${imageDisplay}

            ${
                isResolved && request.resolution_notes
                    ? `<p>Resolution Notes: <em>${request.resolution_notes}</em></p>`
                    : ""
            }
            
            <div class="request-actions">
                ${
                    isPending
                        ? // Added type="button" for safety
                          `<button type="button" class="edit-btn small-btn" onclick="openEditModal(${request.request_id}, '${request.category}', \`${request.description}\`)">Edit</button>
                    <button type="button" class="delete-btn small-btn" onclick="deleteRequest(${request.request_id})">Delete</button>`
                        : ""
                }
            </div>
        </div>
    `;
}

// --- Request Editing and Deleting ---
function openEditModal(id, category, description) {
    document.getElementById("editRequestId").value = id;
    document.getElementById("editCategory").value = category;
    document.getElementById("editDescription").value = description;
    document.getElementById("editRequestModal").classList.remove("hidden");
}

async function handleEditRequestSubmission(e) {
    e.preventDefault();
    const requestId = document.getElementById("editRequestId").value;
    const category = document.getElementById("editCategory").value;
    const description = document.getElementById("editDescription").value;

    const requestData = { category, description };

    try {
        const response = await fetch(`${API_URL}/requests/${requestId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${authToken}`
            },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();

        if (response.ok) {
            displayMessage(
                "edit-message",
                "Request updated successfully!",
                true
            );
            // Give time for user to see success message before closing modal
            setTimeout(() => {
                closeModal("editRequestModal");
                fetchRequests();
            }, 1000);
        } else {
            displayMessage(
                "edit-message",
                data.message || "Failed to update request.",
                false
            );
        }
    } catch (error) {
        displayMessage(
            "edit-message",
            "Network error. Could not update request.",
            false
        );
    }
}

async function deleteRequest(requestId) {
    if (
        !confirm(
            "Are you sure you want to delete this PENDING request? This action cannot be undone."
        )
    ) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/requests/${requestId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${authToken}` }
        });

        const data = await response.json();

        if (response.ok) {
            displayMessage(
                "request-message",
                "Request deleted successfully.",
                true
            );
            fetchRequests();
        } else {
            displayMessage(
                "request-message",
                data.message || "Failed to delete request.",
                false
            );
        }
    } catch (error) {
        displayMessage(
            "request-message",
            "Network error. Could not delete request.",
            false
        );
    }
}
