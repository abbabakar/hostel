document.getElementById('registrationForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const reg_number = document.getElementById('reg_number').value;
    const first_name = document.getElementById('first_name').value;
    const last_name = document.getElementById('last_name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const hostel_name = document.getElementById('hostel_name').value;
    const room_number = document.getElementById('room_number').value;
    const level = document.getElementById('level').value;

    const messageElement = document.getElementById('message');
    messageElement.textContent = ''; // Clear previous messages
    messageElement.classList.remove('success');
    messageElement.classList.add('error');

    const studentData = {
        reg_number, 
        first_name, 
        last_name, 
        email, 
        password, 
        hostel_name, 
        room_number, 
        level
    };

    try {
        const response = await fetch('/api/students/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(studentData)
        });

        const data = await response.json();

        if (response.ok) {
            messageElement.textContent = data.message + ' Redirecting to login...';
            messageElement.classList.remove('error');
            messageElement.classList.add('success');
            // Redirect to login after a short delay
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000); 
        } else {
            messageElement.textContent = data.message || 'Registration failed.';
        }
    } catch (error) {
        console.error('Network error:', error);
        messageElement.textContent = 'Network connection failed. Try again.';
    }
});