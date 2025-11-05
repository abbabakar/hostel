const multer = require('multer');
const path = require('path');

// Set Storage Engine
const storage = multer.diskStorage({
    destination: './public/uploads/', // Files will be stored in public/uploads
    filename: function(req, file, cb){
        // Format: fieldname-timestamp.ext (e.g., complaintImage-176845623.jpeg)
        cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
    }
});

// Init Upload
const upload = multer({
    storage: storage,
    limits: { fileSize: 5000000 }, // Limit file size to 5MB
    fileFilter: function(req, file, cb){
        checkFileType(file, cb);
    }
}).single('complaintImage'); // The field name expected from the form/client

// Check File Type
function checkFileType(file, cb){
    // Allowed extensions
    const filetypes = /jpeg|jpg|png|gif/;
    // Check extension
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    // Check mime type
    const mimetype = filetypes.test(file.mimetype);

    if(mimetype && extname){
        return cb(null, true);
    } else {
        cb('Error: Images Only (jpeg, jpg, png, gif)!');
    }
}

module.exports = upload;