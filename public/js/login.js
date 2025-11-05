document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const messageElement = document.getElementById('message');
    messageElement.textContent = ''; // Clear previous messages

    const credentials = { email, password };

    // Try Student Login first
    let userType = 'student';
    let response = await attemptLogin('/api/students/login', credentials);

    // If student login fails, try Admin Login
    if (!response.ok) {
        userType = 'admin';
        response = await attemptLogin('/api/admin/login', credentials);
    }
    
    // Process the final response
    if (response.ok) {
        const data = await response.json();
        const token = data.token;

        // Store token in localStorage for subsequent API calls
        localStorage.setItem('authToken', token);
        localStorage.setItem('userType', userType);

        // Determine redirection based on user type
        if (userType === 'student') {
          localStorage.setItem('email', email);
            window.location.href = 'student.html'; // Redirect to student dashboard
        } else if (userType === 'admin') {
            window.location.href = 'admin.html'; // Redirect to admin dashboard
        }
    } else {
        const errorData = await response.json();
        messageElement.textContent = errorData.message || 'Login failed. Please check your credentials.';
    }
});

async function attemptLogin(endpoint, credentials) {
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(credentials)
        });
        return response;
    } catch (error) {
        console.error('Network error:', error);
        return { ok: false, json: async () => ({ message: 'Network connection failed.' }) };
    }
}