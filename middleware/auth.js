const jwt = require('jsonwebtoken');
require('dotenv').config();

const secretKey = process.env.SECRET_KEY;

/**
 * Middleware to verify Student's JWT
 */
exports.verifyStudentToken = (req, res, next) => {
    const token = req.headers['authorization'];

    if (!token) {
        return res.status(401).json({ message: 'Access Denied: No Token Provided.' });
    }

    try {
        // Remove 'Bearer ' prefix if present
        const tokenValue = token.startsWith('Bearer ') ? token.slice(7, token.length) : token;
        
        const decoded = jwt.verify(tokenValue, secretKey);
        
        // Attach user info to the request object
        req.student = decoded; 
        next();
    } catch (ex) {
        // Token is invalid or expired
        res.status(400).json({ message: 'Invalid Token.' });
    }
};

/**
 * Middleware to verify Admin's JWT
 */
exports.verifyAdminToken = (req, res, next) => {
    const token = req.headers['authorization'];

    if (!token) {
        return res.status(401).json({ message: 'Access Denied: No Token Provided.' });
    }

    try {
        const tokenValue = token.startsWith('Bearer ') ? token.slice(7, token.length) : token;
        
        const decoded = jwt.verify(tokenValue, secretKey);
        
        // Check if the token payload identifies an admin
        if (decoded.role !== 'admin') {
            return res.status(403).json({ message: 'Forbidden: Admin access required.' });
        }
        
        // Attach user info to the request object
        req.admin = decoded; 
        next();
    } catch (ex) {
        res.status(400).json({ message: 'Invalid Token.' });
    }
};