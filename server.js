/*
 * server.js
 * Main entry point for the Lost and Found application.
 */

require('dotenv').config();

const express = require('express');
const session = require('express-session');

const path = require('path');

const app = express();

// Server configuration
const PORT = process.env.PORT || 3000;

// Configure EJS as the template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(session({
    secret: process.env.SESSION_SECRET || 'development-secret-change-this',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 30
    }
}));

// Middleware configuration
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Lets every page (the menu in the header) know if the admin is logged in
app.use((req, res, next) => {
    res.locals.isAdmin = Boolean(req.session && req.session.isAdmin);
    next();
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Member 2: Lost and found reporting
app.use('/', require('./routes/reportRoutes'));

// Member 3: Homepage, browsing and item details
app.use('/', require('./routes/itemRoutes'));

// Member 4: Student claim routes
app.use('/items', require('./routes/claimRoutes'));

app.use('/admin', require('./routes/adminRoutes'));

// Health check route
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'success',
        message: 'Server is operational',
        timestamp: new Date().toISOString()
    });
});

// Handle undefined routes
app.use((req, res) => {
    res.status(404).send('404 - Page not found');
});

// Start server
app.listen(PORT, () => {
    console.log(`
    =====================================
       LOST AND FOUND MANAGEMENT SYSTEM
    =====================================
       Server: http://localhost:${PORT}
       Environment: ${process.env.NODE_ENV || 'development'}
       Status: Running
    =====================================
    `);
});

