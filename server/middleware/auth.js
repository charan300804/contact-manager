const jwt = require('jsonwebtoken');

/**
 * Resolve the JWT signing secret from environment variables.
 * Throws if JWT_SECRET is missing in production.
 * @returns {string}
 */
function getJwtSecret() {
    if (process.env.JWT_SECRET) {
        return process.env.JWT_SECRET;
    }
    if (process.env.NODE_ENV === 'test') {
        return 'test-jwt-secret-key';
    }
    throw new Error('JWT_SECRET environment variable is not configured');
}

/**
 * Express middleware that authenticates requests via Bearer JWT token.
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({ message: 'Authentication token missing' });
    }

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        req.user = {
            id: decoded.id,
            email: decoded.email,
            name: decoded.name,
        };
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
}

module.exports = {
    authenticateToken,
    getJwtSecret,
};
