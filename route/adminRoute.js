const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../sql/database");
const { verifyAdminToken } = require("../middleware/auth"); // Admin JWT Middleware

const router = express.Router();
const secretKey = process.env.SECRET_KEY;

// --- Helper Function for JWT Generation ---
const generateToken = payload => {
    return jwt.sign(payload, secretKey, { expiresIn: "2h" }); // Longer admin token expiry
};

// =========================================================
// 1. AUTHENTICATION ROUTE
// =========================================================

/**
 * @route POST /api/admin/login
 * @desc Login admin (using hardcoded credentials) and return JWT
 */
router.post("/login", (req, res) => {
    const { email, password } = req.body;

    // Hardcoded check
    const hardcodedEmail = "admin@gmail.com";
    const hardcodedPassword = "12345678";

    if (email === hardcodedEmail && password === hardcodedPassword) {
        // Find the admin in the DB to get their ID (optional, but good practice)
        const sql = `SELECT admin_id FROM Admins WHERE email = ?`;
        pool.query(sql, [hardcodedEmail], (err, results) => {
            if (err || results.length === 0) {
                console.error("Admin hardcoded but not found in DB:", err);
                return res
                    .status(500)
                    .json({ message: "Authentication setup error." });
            }

            const tokenPayload = {
                id: results[0].admin_id,
                email: hardcodedEmail,
                role: "admin"
            };
            const token = generateToken(tokenPayload);

            return res.json({
                message: "Admin login successful",
                token,
                admin_id: results[0].admin_id
            });
        });
    } else {
        res.status(401).json({ message: "Invalid credentials." });
    }
});

// =========================================================
// 2. MAINTENANCE REQUEST MANAGEMENT (READ, UPDATE)
// =========================================================

/**
 * @route GET /api/admin/requests
 * @desc Get ALL maintenance requests with student and technician details (READ All)
 */
router.get("/requests", verifyAdminToken, (req, res) => {
    // Join tables to get comprehensive data
    const sql = `
        SELECT 
            r.*, 
            s.first_name AS student_first_name, 
            s.last_name AS student_last_name, 
            s.reg_number,
            t.first_name AS technician_first_name, 
            t.last_name AS technician_last_name 
        FROM Maintenance_Requests r
        JOIN Students s ON r.student_id = s.student_id
        LEFT JOIN Technicians t ON r.assigned_to_id = t.technician_id
        ORDER BY r.created_at DESC`;

    pool.query(sql, (err, results) => {
        if (err) {
            console.error("Database error fetching requests:", err);
            return res
                .status(500)
                .json({ message: "Failed to fetch maintenance requests." });
        }
        res.json(results);
    });
});

/**
 * @route PUT /api/admin/requests/:requestId/assign
 * @desc Assign a request to a technician (UPDATE)
 */
router.put("/requests/:requestId/assign", verifyAdminToken, (req, res) => {
    const requestId = req.params.requestId;
    const { technician_id } = req.body; // ID of the technician to assign

    if (!technician_id) {
        return res
            .status(400)
            .json({ message: "Technician ID is required for assignment." });
    }

    // Set technician and update status to 'In Progress'
    const sql = `UPDATE Maintenance_Requests SET assigned_to_id = ?, status = 'In Progress' WHERE request_id = ? AND status = 'Pending'`;
    const values = [technician_id, requestId];

    pool.query(sql, values, (err, result) => {
        if (err) {
            console.error("Database error assigning request:", err);
            return res
                .status(500)
                .json({ message: "Failed to assign request." });
        }
        if (result.affectedRows === 0) {
            return res
                .status(404)
                .json({
                    message:
                        "Request not found or cannot be assigned (status not Pending)."
                });
        }
        res.json({
            message: `Request ${requestId} assigned successfully and set to In Progress.`
        });
    });
});

/**
 * @route PUT /api/admin/requests/:requestId/status
 * @desc Update the status of a request (Resolved/Rejected) (UPDATE)
 */
router.put("/requests/:requestId/status", verifyAdminToken, (req, res) => {
    const requestId = req.params.requestId;
    const { status, resolution_notes } = req.body;

    // Admin can set status to 'Resolved' or 'Rejected'
    if (!["Resolved", "Rejected"].includes(status)) {
        return res
            .status(400)
            .json({
                message: "Invalid status. Must be 'Resolved' or 'Rejected'."
            });
    }

    // Set resolved_at timestamp only if status is 'Resolved'
    const setResolvedAt = status === "Resolved" ? "resolved_at = NOW()," : "";

    const sql = `UPDATE Maintenance_Requests SET status = ?, resolution_notes = ?, ${setResolvedAt} assigned_to_id = NULL WHERE request_id = ?`;
    const values = [status, resolution_notes, requestId];

    pool.query(sql, values, (err, result) => {
        if (err) {
            console.error("Database error updating status:", err);
            return res
                .status(500)
                .json({ message: "Failed to update request status." });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Request not found." });
        }
        res.json({
            message: `Request ${requestId} status updated to ${status}.`
        });
    });
});

// =========================================================
// 3. TECHNICIAN MANAGEMENT CRUD
// =========================================================

/**
 * @route POST /api/admin/technicians
 * @desc Add a new technician (CREATE)
 */
router.post("/technicians", verifyAdminToken, (req, res) => {
    const { first_name, last_name, email, phone_number, expertise } = req.body;

    if (!first_name || !email || !expertise) {
        return res
            .status(400)
            .json({ message: "Missing required technician fields." });
    }

    const sql = `INSERT INTO Technicians (first_name, last_name, email, phone_number, expertise) VALUES (?, ?, ?, ?, ?)`;
    const values = [first_name, last_name, email, phone_number, expertise];

    pool.query(sql, values, (err, result) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res
                    .status(409)
                    .json({ message: "Technician email already exists." });
            }
            console.error("Database error adding technician:", err);
            return res
                .status(500)
                .json({ message: "Failed to add technician." });
        }
        res.status(201).json({
            message: "Technician added successfully.",
            technician_id: result.insertId
        });
    });
});

/**
 * @route GET /api/admin/technicians
 * @desc Get all technicians (READ All)
 */
router.get("/technicians", verifyAdminToken, (req, res) => {
    const sql = `SELECT technician_id, first_name, last_name, email, phone_number, expertise FROM Technicians ORDER BY last_name`;

    pool.query(sql, (err, results) => {
        if (err) {
            console.error("Database error fetching technicians:", err);
            return res
                .status(500)
                .json({ message: "Failed to fetch technicians." });
        }
        res.json(results);
    });
});

/**
 * @route PUT /api/admin/technicians/:technicianId
 * @desc Update technician details (UPDATE)
 */
router.put("/technicians/:technicianId", verifyAdminToken, (req, res) => {
    const technicianId = req.params.technicianId;
    const { first_name, last_name, email, phone_number, expertise } = req.body;

    if (!first_name || !email || !expertise) {
        return res
            .status(400)
            .json({ message: "Missing required update fields." });
    }

    const sql = `UPDATE Technicians SET first_name = ?, last_name = ?, email = ?, phone_number = ?, expertise = ? WHERE technician_id = ?`;
    const values = [
        first_name,
        last_name,
        email,
        phone_number,
        expertise,
        technicianId
    ];

    pool.query(sql, values, (err, result) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res
                    .status(409)
                    .json({
                        message:
                            "Email update conflict: email already used by another technician."
                    });
            }
            console.error("Database error updating technician:", err);
            return res
                .status(500)
                .json({ message: "Failed to update technician." });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Technician not found." });
        }
        res.json({ message: "Technician details updated successfully." });
    });
});

/**
 * @route DELETE /api/admin/technicians/:technicianId
 * @desc Delete a technician (DELETE)
 */
router.delete("/technicians/:technicianId", verifyAdminToken, (req, res) => {
    const technicianId = req.params.technicianId;

    // Note: ON DELETE SET NULL constraint in Maintenance_Requests handles orphaned requests
    const sql = `DELETE FROM Technicians WHERE technician_id = ?`;

    pool.query(sql, [technicianId], (err, result) => {
        if (err) {
            console.error("Database error deleting technician:", err);
            return res
                .status(500)
                .json({ message: "Failed to delete technician." });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Technician not found." });
        }
        res.json({ message: "Technician deleted successfully." });
    });
});


// =========================================================
// 4. ADMIN STATS ROUTE (NEW)
// =========================================================

// Helper function to promisify pool.query for easier async/await use
const queryPromise = (sql, values) => {
    return new Promise((resolve, reject) => {
        pool.query(sql, values, (err, results) => {
            if (err) return reject(err);
            resolve(results);
        });
    });
};


/**
 * @route GET /api/admin/stats
 * @desc Get system statistics: total requests, pending, resolved, technician count.
 */
router.get("/stats", verifyAdminToken, async (req, res) => {
    try {
        // Corrected SQL queries for MySQL COUNT aggregation
        const totalRequestsQuery = `SELECT COUNT(request_id) AS count FROM Maintenance_Requests;`;
        const pendingRequestsQuery = `SELECT COUNT(request_id) AS count FROM Maintenance_Requests WHERE status = 'Pending';`;
        const resolvedRequestsQuery = `SELECT COUNT(request_id) AS count FROM Maintenance_Requests WHERE status = 'Resolved';`;
        const technicianCountQuery = `SELECT COUNT(technician_id) AS count FROM Technicians;`;

        // Execute all queries concurrently using the helper function
        const [
            totalRequestsResult,
            pendingRequestsResult,
            resolvedRequestsResult,
            technicianCountResult
        ] = await Promise.all([
            queryPromise(totalRequestsQuery),
            queryPromise(pendingRequestsQuery),
            queryPromise(resolvedRequestsQuery),
            queryPromise(technicianCountQuery)
        ]);

        // Extract the counts from the results (MySQL returns an array of RowDataPacket objects, [ { count: N } ])
        const stats = {
            // Use [0].count to extract the value correctly from the MySQL result
            total_requests: totalRequestsResult[0].count || 0,
            pending_requests: pendingRequestsResult[0].count || 0,
            resolved_requests: resolvedRequestsResult[0].count || 0,
            technician_count: technicianCountResult[0].count || 0
        };

        res.json(stats);
    } catch (error) {
        console.error("Error fetching admin stats:", error);
        res.status(500).json({ message: "Failed to fetch system statistics." });
    }
});



module.exports = router;
