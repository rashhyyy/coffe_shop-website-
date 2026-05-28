var createError = require('http-errors');
var express = require('express');
var path = require('path');
var fs = require('fs');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var multer = require('multer');
var db = require('./config/db');
var bcrypt = require('bcrypt');
 

// Ensure profile image directory exists
const profileImageDir = path.join(__dirname, 'public', 'images', 'profiles');
if (!fs.existsSync(profileImageDir)) {
  fs.mkdirSync(profileImageDir, { recursive: true });
}
 

const profileStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, profileImageDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `admin-profile-${Date.now()}${ext}`);
  }
});
const upload = multer({ storage: profileStorage });

// Initialize admin profile in global scope (will be updated from database)
global.adminProfile = {
  name: 'Rush Gamage',
  email: 'rush@gmail.com',
  role: 'Store Manager',
  initials: 'RG',
  phone: '+94 701 234 567',
  location: 'Sri Lanka',
  bio: 'Managing the daily operations and digital presence of The Tavern.',
  image: null
};

// Store admin credentials globally and update from database
global.adminCredentials = {
  name: 'Rush Gamage',
  email: 'Rush@gmail.com',
  password: '12345'
};

// Function to load admin credentials from database
function loadAdminCredentials() {
  db.query('SELECT * FROM admin_credentials LIMIT 1', (err, results) => {
    if (err) {
      console.error('Error loading admin credentials:', err);
      return;
    }
    
    if (results && results.length > 0) {
      const admin = results[0];
      global.adminCredentials = {
        name: admin.name,
        email: admin.email,
        password: admin.password
      };
      
      // Update global.adminProfile with all details from database
      global.adminProfile = {
        name: admin.name,
        email: admin.email,
        role: admin.role,
        initials: admin.initials,
        phone: admin.phone,
        location: admin.location,
        bio: admin.bio,
        image: admin.image
      };
      
      console.log('Admin credentials loaded from database');
    }
  });
}

// ROUTES
var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');

var app = express();

// VIEW ENGINE (Updated from jade to ejs)
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs'); 

// MIDDLEWARE
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(cookieParser());

// Simple session middleware for cart
app.use((req, res, next) => {
  // Generate or retrieve session ID from cookies
  const sessionId = req.cookies.sessionId || require('crypto').randomBytes(16).toString('hex');
  
  // Initialize session object if not exists
  if (!global.sessions) {
    global.sessions = {};
  }
  
  // Create/get session for this user
  if (!global.sessions[sessionId]) {
    global.sessions[sessionId] = { cart: [] };
  }
  
  req.session = global.sessions[sessionId];
  
  // Set session cookie if new
  if (!req.cookies.sessionId) {
    res.cookie('sessionId', sessionId, { maxAge: 7 * 24 * 60 * 60 * 1000, httpOnly: true });
  }
  
  // Add save method to req.session
  req.session.save = function(callback) {
    if (callback) callback();
  };
  
  next();
});

// Serve static files from 'public' folder
app.use(express.static(path.join(__dirname, 'public')));
// Ensure images are accessible via /images path
app.use('/images', express.static(path.join(__dirname, 'public/images')));

// ROUTES
app.use('/', indexRouter); 
app.use('/users', usersRouter);

// Load admin credentials from database
loadAdminCredentials();

// ✅ TEST ROUTE
app.get('/test', (req, res) => {
  res.send('Server is working!');
});

// ✅ DIRECT ROUTE TO HOME
app.get('/home', (req, res) => {
  res.render('home');
});

app.post('/send-message', (req, res) => {
    const { name, email, subject, message } = req.body;

    const sql = "INSERT INTO messages (name, email, subject, message) VALUES (?, ?, ?, ?)";
    
    db.query(sql, [name, email, subject, message], (err, result) => {
        if (err) {
            console.error("Error saving message:", err);
            return res.status(500).send("Internal Server Error");
        }
        
        res.send("<script>alert('Message sent successfully!'); window.location.href='/contact';</script>");
    });
});

app.get('/admin/customers', ensureAdminAuth, (req, res) => {
    const sql = "SELECT * FROM messages ORDER BY created_at DESC";
    db.query(sql, (err, results) => {
        if (err) throw err;
        res.render('admin-customers', { messages: results });
    });
});

app.get('/admin-customers', ensureAdminAuth, (req, res) => {
  res.redirect('/admin/customers');
});

app.get('/settings', ensureAdminAuth, (req, res) => {
  res.render('admin-settings', { title: 'Settings' });
});

app.get('/admin-settings', ensureAdminAuth, (req, res) => {
  res.render('admin-settings', { title: 'Settings' });
});

app.get('/admin-login', (req, res) => {
  if (req.session && req.session.isAdminAuthenticated) {
    return res.redirect('/AdminDashboard');
  }
  res.render('admin-login', { error: null, name: '', email: '' });
});

app.post('/admin-login', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.render('admin-login', {
      error: 'All fields are required.',
      name,
      email
    });
  }

  // UPDATED VALIDATION: Case-insensitive and trimmed checks
  const validName = name.trim().toLowerCase() === global.adminCredentials.name.trim().toLowerCase();
  const validEmail = email.trim().toLowerCase() === global.adminCredentials.email.trim().toLowerCase();
  const validPassword = password === global.adminCredentials.password;

  if (validName && validEmail && validPassword) {
    req.session.isAdminAuthenticated = true;
    req.session.save(() => {
      res.send("<script>alert('Login successful! Redirecting to admin dashboard.'); window.location.href='/home';</script>");
    });
    return;
  }

  res.render('admin-login', {
    error: 'Invalid credentials. Please check your details.',
    name,
    email
  });
});

function ensureAdminAuth(req, res, next) {
  if (req.session && req.session.isAdminAuthenticated) {
    return next();
  }
  res.redirect('/admin-login');
}

app.get('/admin/profile', ensureAdminAuth, (req, res) => {
    res.render('admin-profile', { adminProfile: global.adminProfile }); 
});

app.get('/admin-profile', ensureAdminAuth, (req, res) => {
    res.render('admin-profile', { adminProfile: global.adminProfile });
});

app.post('/update-profile-photo', ensureAdminAuth, upload.single('profileImage'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send("<script>alert('Please choose an image first.'); window.location.href='/admin-profile';</script>");
        }

        const imagePath = `/images/profiles/${req.file.filename}`;
        
        const updateImageSql = 'UPDATE admin_credentials SET image = ? WHERE id = 1';
        db.query(updateImageSql, [imagePath], (err) => {
            if (err) {
                console.error('Database image update error:', err);
                return res.status(500).send("<script>alert('Error updating profile photo in database'); window.location.href='/admin-profile';</script>");
            }
            
            global.adminProfile.image = imagePath;
            res.send("<script>alert('Profile photo updated successfully!'); window.location.href='/admin-profile';</script>");
        });
    } catch (err) {
        console.error('Profile photo update error:', err);
        res.status(500).send("<script>alert('Error updating profile photo'); window.location.href='/admin-profile';</script>");
    }
});

app.post('/update-profile', ensureAdminAuth, (req, res) => {
    try {
        const { name, email, phone, role, location, bio } = req.body;
        
        if (!name || name.trim() === '') {
            return res.status(400).send("<script>alert('Name is required!'); window.location.href='/admin-profile';</script>");
        }
        
        const initials = name.trim().split(' ').map(n => n[0]).join('').toUpperCase();
        
        const updateSql = 'UPDATE admin_credentials SET name = ?, email = ?, phone = ?, role = ?, location = ?, bio = ?, initials = ? WHERE id = 1';
        db.query(updateSql, [name.trim(), email, phone, role, location, bio, initials], (err) => {
            if (err) {
                console.error('Database update error:', err);
                return res.status(500).send("<script>alert('Error updating profile in database'); window.location.href='/admin-profile';</script>");
            }
            
            global.adminProfile = {
                name: name.trim(),
                email: email,
                phone: phone,
                role: role,
                location: location,
                bio: bio,
                initials: initials,
                image: global.adminProfile.image
            };
            
            global.adminCredentials.name = name.trim();
            global.adminCredentials.email = email;
            
            res.send("<script>alert('Account created! Please log in.'); window.location.href='/login';</script>");
        });
    } catch (err) {
        console.error('Profile update error:', err);
        res.status(500).send("<script>alert('Error updating profile'); window.location.href='/admin-profile';</script>");
    }

    req.session.user = { name: name }; 
req.session.save(() => {
    res.send("<script>alert('Welcome to The Tavern!'); window.location.href='/';</script>");
});
});

app.post('/change-password', ensureAdminAuth, (req, res) => {
    try {
        const { newPass, confirmPass } = req.body;
        
        if (!newPass || !confirmPass) {
            return res.status(400).send("<script>alert('Both password fields are required!'); window.location.href='/admin-profile';</script>");
        }
        
        if (newPass !== confirmPass) {
            return res.status(400).send("<script>alert('Passwords do not match!'); window.location.href='/admin-profile';</script>");
        }
        
        const updatePasswordSql = 'UPDATE admin_credentials SET password = ? WHERE id = 1';
        db.query(updatePasswordSql, [newPass.trim()], (err) => {
            if (err) {
                console.error('Password update error:', err);
                return res.status(500).send("<script>alert('Error updating password'); window.location.href='/admin-profile';</script>");
            }
            
            
        });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).send("<script>alert('Error changing password'); window.location.href='/admin-profile';</script>");
    }
});

// ✅ UPDATED DASHBOARD ROUTES
app.get('/AdminDashboard', ensureAdminAuth, (req, res) => {
    res.render('AdminDashboard', { adminProfile: global.adminProfile });
});

app.get('/admin-dashboard', ensureAdminAuth, (req, res) => {
    res.redirect('/AdminDashboard');
});

app.get('/admin', ensureAdminAuth, (req, res) => {
    res.redirect('/AdminDashboard');
});





// --- SIGNUP ROUTE ---
// Add this to display the Signup Page
app.get('/signup', (req, res) => {
  res.render('signup', { error: null });
});

app.get('/', (req, res) => {
    // Pass the user session to the home page template
    res.render('index', { user: req.session.user || null });
});

// Display the Login Page

// --- LOGIN POST ROUTE ---
app.post('/login', (req, res) => {
    // Added 'name' here so we can check it against the admin credentials
    const { name, email, password } = req.body;

    // 1. Basic Validation
    if (!email || !password) {
        return res.render('login', { error: 'Please enter both email and password.' });
    }

    // 2. UNIQUE ADMIN CHECK
    // This checks for the specific admin details you requested
    const isAdminName = name === "Rash Gamage";
    const isAdminEmail = email === "Rash@gmail.com";
    const isAdminPass = password === "12345";

    if (isAdminName && isAdminEmail && isAdminPass) {
        // Set Admin specific session flags
        req.session.isAdminAuthenticated = true;
        req.session.user = { name: name, role: 'admin' };
        
        return req.session.save(() => {
            res.send("<script>alert('Admin Login Successful!'); window.location.href='/AdminDashboard';</script>");
        });
    }

    // 3. REGULAR USER CHECK (If not admin, check the database)
    const sql = "SELECT * FROM users WHERE email = ?";
    db.query(sql, [email], async (err, results) => {
        if (err) {
            console.error("Login Error:", err);
            return res.render('login', { error: 'Database error occurred.' });
        }

        // Check if user exists in database
        if (results.length === 0) {
            return res.render('login', { error: 'Invalid email or password.' });
        }

        const user = results[0];

        // Compare hashed password for normal users
        const match = await bcrypt.compare(password, user.password);

        if (match) {
            // Success for normal user! Set session and redirect to home
            req.session.user = { 
                id: user.id,
                name: user.name,
                role: user.role 
            };
            
            req.session.save(() => {
                res.send("<script>alert('Login successful! Welcome back.'); window.location.href='/';</script>");
            });
        } else {
            res.render('login', { error: 'Invalid email or password.' });
        }
    });
});

app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

app.post('/signup', async (req, res) => {
    const { name, email, password } = req.body;

    // 1. Basic Validation
    if (!name || !email || !password) {
        return res.render('signup', { error: 'Please fill in all fields.' });
    }

    try {
        // 2. Check if user already exists
        const checkSql = "SELECT email FROM users WHERE email = ?";
        db.query(checkSql, [email], async (err, results) => {
            if (err) throw err;

            if (results.length > 0) {
                return res.render('signup', { error: 'Email is already registered.' });
            }

            // 3. Hash the password
            const saltRounds = 10;
            const hashedPassword = await bcrypt.hash(password, saltRounds);

            // 4. Insert into database (Role defaults to 'user')
            // Removed 'role' from the columns and values list
            const insertSql = "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";
            db.query(insertSql, [name, email, hashedPassword], (err, result) => {
                if (err) throw err;

                // 5. Success! Redirect to login
                res.send("<script>alert('Account created! Please log in.'); window.location.href='/login';</script>");
            });
        });
    } catch (error) {
        console.error("Signup Error:", error);
        res.render('signup', { error: 'Something went wrong. Please try again.' });
    }
});



// This ensures only those with isAdminAuthenticated = true can enter
app.get('/AdminDashboard', ensureAdminAuth, (req, res) => {
    res.render('AdminDashboard', { adminProfile: global.adminProfile });
});






// Locate this in your app.js

app.post('/place-order', async (req, res) => {
    console.log("Order Request Received:", req.body);

    try {
        const { firstName, lastName, email, phone, address, city, paymentMethod } = req.body;
        
        // 1. Get cart items from the SESSION instead of the form (More secure)
        const cartItems = req.session.cart || [];
       
        
        // 2. Calculate totals if they aren't coming from the form
        const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        const shipping = 250.00; // Match your EJS logic
        const total = subtotal + shipping;

        // 3. Save to Database
        const sql = "INSERT INTO orders (customer_name, email, phone, address, total_amount, status) VALUES (?, ?, ?, ?, ?, ?)";
        const fullName = `${firstName} ${lastName}`;
        const { sendLocalSMS } = require('./smsService');
        
        db.query(sql, [fullName, email, phone, `${address}, ${city}`, total, 'Pending'], async (err, result) => {
            if (err) {
                console.error("Database Insert Error:", err);
                return res.status(500).send("Database Error");
            }

            console.log("Order saved. ID:", result.insertId);

            // 4. Prepare data for SMS Service
            const orderData = {
                items: cartItems,
                subtotal: subtotal,
                total: total
            };

            // 5. Send the SMS
            await sendLocalSMS(phone, orderData);

            // 6. Clear the cart after successful order
            req.session.cart = [];

            // 7. Render success state (Matching your EJS logic)
            res.render('checkout', { 
                orderSuccess: true, 
                orderDetails: {
                    firstName,
                    lastName,
                    email,
                    phone,
                    totalAmount: total
                },
                cartItems: [],
                subtotal: 0,
                shipping: 0,
                total: 0
            });
        });

    } catch (error) {
        console.error("Place Order Crash:", error);
        res.status(500).send("Internal Server Error");
    }
});



// THIS IS THE MISSING ROUTE
app.post('/place-order', async (req, res) => {
    console.log("🚀 Order received in app.js!");
    console.log("Form Data:", req.body);

    const { firstName, lastName, email, phone, total, subtotal } = req.body;

    // Prepare data for the SMS service
    const orderData = {
        items: req.session.cart || [],
        total: total || "0.00",
        subtotal: subtotal || "0.00"
    };

    try {
        console.log("📲 Calling SMS Service...");
        await sendLocalSMS(phone, orderData);
        
        // Clear the cart after a successful order
        req.session.cart = [];
        
        // Render the success view
        res.render('checkout', { 
            orderSuccess: true, 
            orderDetails: { firstName, lastName, email, phone, totalAmount: parseFloat(total) },
            cartItems: [], subtotal: 0, shipping: 0, total: 0 
        });
    } catch (error) {
        console.error("❌ Critical Error in /place-order:", error);
        res.status(500).send("Internal Server Error");
    }
});


app.get('/checkout', (req, res) => {
    const cartItems = req.session.cart || [];
    const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    const shipping = cartItems.length > 0 ? 250.00 : 0;
    const total = subtotal + shipping;

    res.render('checkout', {
        orderSuccess: false,
        cartItems: cartItems,
        subtotal: subtotal,
        shipping: shipping,
        total: total,
        orderDetails: {} // Empty object
    });
});


// ❌ 404 HANDLER
app.use(function(req, res, next) {
  next(createError(404));
});

// ❌ ERROR HANDLER
app.use(function(err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;