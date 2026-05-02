const { validationResult } = require('express-validator');

function validate(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const errorMsgs = errors.array().map(e => e.msg).join(', ');
        console.log(`❌ Validation Error in ${req.originalUrl}: ${errorMsgs}`);
        return res.status(400).json({ 
            error: errorMsgs,
            errors: errors.array() 
        });
    }
    next();
}

module.exports = { validate };