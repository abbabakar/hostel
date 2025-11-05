const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../sql/database"); // MySQL connection pool
const { verifyStudentToken } = require("../middleware/auth"); // JWT Middleware
const upload = require("../middleware/multerConfig"); // Multer for file upload
const util = require("util"); // <--- ADDED: Node.js utility for promisify

// Promisify pool.query to use async/await
const queryPromise = util.promisify(pool.query).bind(pool); // <--- ADDED

const router = express.Router();
const secretKey = process.env.SECRET_KEY;

// --- Helper Function for JWT Generation ---
const generateToken = payload => {
    return jwt.sign(payload, secretKey, { expiresIn: "1h" });
};

// =========================================================
// 1. AUTHENTICATION ROUTES
// =========================================================

/**
 * @route POST /api/students/register
 * @desc Register a new student
 */
router.post("/register", (req, res) => {
    const {
        reg_number,
        first_name,
        last_name,
        email,
        password,
        hostel_name,
        room_number,
        level
    } = req.body;

    if (!reg_number || !email || !password || !first_name || !level) {
        return res.status(400).json({ message: "Missing required fields." });
    }

    // NOTE: Using plain text password as per instruction to skip bcrypt.
    const sql = `INSERT INTO Students (reg_number, first_name, last_name, email, password_hash, hostel_name, room_number, level) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    const values = [
        reg_number,
        first_name,
        last_name,
        email,
        password,
        hostel_name,
        room_number,
        level
    ];

    pool.query(sql, values, (err, result) => {
        if (err) {
            // Check for duplicate entry error (e.g., duplicate email or reg_number)
            if (err.code === "ER_DUP_ENTRY") {
                return res
                    .status(409)
                    .json({
                        message: "Registration number or email already exists."
                    });
            }
            console.error("Database error:", err);
            return res
                .status(500)
                .json({
                    message: "Registration failed due to a server error."
                });
        }
        res.status(201).json({ message: "Student registered successfully!" });
    });
});

/**
 * @route POST /api/students/login
 * @desc Login student and return JWT
 */
router.post("/login", (req, res) => {
    const { email, password } = req.body;

    const sql = `SELECT student_id, first_name, email, password_hash FROM Students WHERE email = ?`;

    pool.query(sql, [email], (err, results) => {
        if (err) {
            console.error("Database error during login:", err);
            return res
                .status(500)
                .json({ message: "Login failed due to a server error." });
        }

        if (results.length === 0) {
            return res
                .status(401)
                .json({ message: "Invalid email or password." });
        }

        const student = results[0];

        // NOTE: Direct password comparison since bcrypt is skipped
        if (student.password_hash !== password) {
            return res
                .status(401)
                .json({ message: "Invalid email or password." });
        }

        // Generate JWT
        const tokenPayload = {
            id: student.student_id,
            email: student.email,
            role: "student"
        };
        const token = generateToken(tokenPayload);

        res.json({
            message: "Login successful",
            token,
            student_id: student.student_id,
            first_name: student.first_name
        });
    });
});

// =========================================================
// 2. MAINTENANCE REQUEST CRUD (PROTECTED ROUTES)
// =========================================================

/**
 * @route POST /api/students/requests
 * @desc Submit a new maintenance request (CREATE)
 */
router.post("/requests", verifyStudentToken, upload, (req, res) => {
    const student_id = req.student.id;
    const { hostel_name, room_number, category, description } = req.body;

    // Multer stores the file path in req.file.filename
    const image_path = req.file ? `/uploads/${req.file.filename}` : null;

    if (!hostel_name || !room_number || !category || !description) {
        return res
            .status(400)
            .json({ message: "Missing required request details." });
    }

    const sql = `INSERT INTO Maintenance_Requests (student_id, hostel_name, room_number, category, description, image_path) VALUES (?, ?, ?, ?, ?, ?)`;
    const values = [
        student_id,
        hostel_name,
        room_number,
        category,
        description,
        image_path
    ];

    pool.query(sql, values, (err, result) => {
        if (err) {
            console.error("Database error submitting request:", err);
            return res
                .status(500)
                .json({ message: "Failed to submit request." });
        }
        res.status(201).json({
            message: "Maintenance request submitted successfully.",
            request_id: result.insertId
        });
    });
});

/**
 * @route GET /api/students/requests
 * @desc Get all maintenance requests submitted by the logged-in student (READ All)
 */
router.get("/requests", verifyStudentToken, (req, res) => {
    const student_id = req.student.id;

    const sql = `SELECT * FROM Maintenance_Requests WHERE student_id = ? ORDER BY created_at DESC`;

    pool.query(sql, [student_id], (err, results) => {
        if (err) {
            console.error("Database error fetching requests:", err);
            return res
                .status(500)
                .json({ message: "Failed to fetch requests." });
        }
        res.json(results);
    });
});

/**
 * @route GET /api/students/requests/:requestId
 * @desc Get a specific request by ID (READ One)
 */
router.get("/requests/:requestId", verifyStudentToken, (req, res) => {
    const student_id = req.student.id;
    const requestId = req.params.requestId;

    // Ensure the student can only view their own request
    const sql = `SELECT * FROM Maintenance_Requests WHERE request_id = ? AND student_id = ?`;

    pool.query(sql, [requestId, student_id], (err, results) => {
        if (err) {
            console.error("Database error fetching request:", err);
            return res
                .status(500)
                .json({ message: "Failed to fetch request." });
        }
        if (results.length === 0) {
            return res
                .status(404)
                .json({
                    message:
                        "Request not found or you do not have permission to view it."
                });
        }
        res.json(results[0]);
    });
});

/**
 * @route PUT /api/students/requests/:requestId
 * @desc Update/Modify a *pending* maintenance request (UPDATE)
 */
router.put("/requests/:requestId", verifyStudentToken, (req, res) => {
    const student_id = req.student.id;
    const requestId = req.params.requestId;
    const { category, description } = req.body;

    if (!category || !description) {
        return res
            .status(400)
            .json({
                message: "Category and description are required for update."
            });
    }

    // Students can only update requests that are still 'Pending'
    const sql = `UPDATE Maintenance_Requests SET category = ?, description = ? WHERE request_id = ? AND student_id = ? AND status = 'Pending'`;
    const values = [category, description, requestId, student_id];

    pool.query(sql, values, (err, result) => {
        if (err) {
            console.error("Database error updating request:", err);
            return res
                .status(500)
                .json({ message: "Failed to update request." });
        }
        if (result.affectedRows === 0) {
            return res
                .status(403)
                .json({
                    message:
                        "Request cannot be updated (either not found or status is not Pending)."
                });
        }
        res.json({ message: "Maintenance request updated successfully." });
    });
});

/**
 * @route DELETE /api/students/requests/:requestId
 * @desc Delete a *pending* maintenance request (DELETE)
 */
router.delete("/requests/:requestId", verifyStudentToken, (req, res) => {
    const student_id = req.student.id;
    const requestId = req.params.requestId;

    // Students can only delete requests that are still 'Pending'
    const sql = `DELETE FROM Maintenance_Requests WHERE request_id = ? AND student_id = ? AND status = 'Pending'`;

    pool.query(sql, [requestId, student_id], (err, result) => {
        if (err) {
            console.error("Database error deleting request:", err);
            return res
                .status(500)
                .json({ message: "Failed to delete request." });
        }
        if (result.affectedRows === 0) {
            return res
                .status(403)
                .json({
                    message:
                        "Request cannot be deleted (either not found or status is not Pending)."
                });
        }
        res.json({ message: "Maintenance request deleted successfully." });
    });
});

/**
 * @route GET /api/students/profile
 * @desc Get the authenticated student's profile details and request stats.
 */
router.get("/profile", verifyStudentToken, async (req, res) => {
    // FIX 2: Use req.student.id as set by verifyStudentToken middleware
    const studentId = req.student.id; 

    const profileQuery = `
        SELECT student_id, first_name, last_name, email, reg_number, hostel_name, room_number 
        FROM Students 
        WHERE student_id = ?`;

    // Queries to get the stats
    const statsQuery = `
        SELECT 
            COUNT(request_id) AS total_requests,
            SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_requests,
            SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved_requests
        FROM Maintenance_Requests
        WHERE student_id = ?;`;

    try {
        // FIX 1: Using the defined queryPromise for async/await functionality
        const profileResult = await queryPromise(profileQuery, [studentId]);
        const statsResult = await queryPromise(statsQuery, [studentId]);

        if (profileResult.length === 0) {
            return res
                .status(404)
                .json({ message: "Student profile not found." });
        }

        const profile = profileResult[0];
        const stats = statsResult[0]; // Should only have one row

        // Combine the results before sending to the frontend
        profile.stats = {
            total_requests: stats.total_requests || 0,
            pending_requests: stats.pending_requests || 0,
            resolved_requests: stats.resolved_requests || 0
        };

        res.json(profile);
    } catch (error) {
        console.error("Database error fetching student profile/stats:", error);
        res.status(500).json({
            message: "Failed to load student profile and statistics."
        });
    }
});

module.exports = router;