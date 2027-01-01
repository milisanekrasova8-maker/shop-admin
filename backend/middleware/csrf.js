const crypto = require('crypto');

function csrfProtection(req, res, next) {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

    if (safeMethods.includes(req.method)) {
        return next();
    }

    const sessionToken = req.session.csrfToken;
    const requestToken = req.headers['x-csrf-token'];

    if (!sessionToken || !requestToken) {
        return res.status(403).json({
            message: 'CSRF-токен отсутствует'
        });
    }

    const sessionBuffer = Buffer.from(sessionToken);
    const requestBuffer = Buffer.from(requestToken);

    if (
        sessionBuffer.length !== requestBuffer.length ||
        !crypto.timingSafeEqual(sessionBuffer, requestBuffer)
    ) {
        return res.status(403).json({
            message: 'Недействительный CSRF-токен'
        });
    }

    next();
}

module.exports = csrfProtection;
