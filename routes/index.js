const express = require('express');
const router = express.Router();
const db = require('../config/db'); // connect DB
const multer = require('multer');
const path = require('path');

/* --- MULTER CONFIGURATION FOR IMAGES --- */
const storage = multer.diskStorage({
    destination: './public/images/',
    filename: function(req, file, cb) {
        // Renames file to: 171265xxxx.jpg to avoid duplicates
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

/* --- Ensure orders tables exist --- */
const createOrdersTable = `
CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(50) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  zip VARCHAR(50) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  total DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;

const createOrderItemsTable = `
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  menu_item_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;

db.query(createOrdersTable, (err) => {
  if (err) console.error('Could not create orders table:', err);
});

db.query(createOrderItemsTable, (err) => {
  if (err) console.error('Could not create order_items table:', err);
});

/* GET home page. */
router.get('/', function(req, res, next) {
  db.query('SELECT * FROM users', (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Database error');
    }
    res.render('home', { users: results }); 
  });
});

/* --- ADMIN AUTH GUARD --- */
function ensureAdminAuth(req, res, next) {
    if (req.session && req.session.isAdminAuthenticated) {
        return next();
    }
    res.redirect('/admin-login');
}

/* --- ADMIN DASHBOARD --- */
router.get('/admin', ensureAdminAuth, function(req, res, next) {
    const menuSql = "SELECT * FROM menu_items ORDER BY created_at DESC";
    const totalOrdersSql = "SELECT COUNT(*) as totalOrders FROM orders";
    const totalRevenueSql = "SELECT SUM(total) as totalRevenue FROM orders";
    const topProductSql = "SELECT name, SUM(quantity) as totalSold FROM order_items GROUP BY name ORDER BY totalSold DESC LIMIT 1";

    db.query(menuSql, (err, menuResults) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database Error: " + err.sqlMessage);
        }

        db.query(totalOrdersSql, (err, orderResults) => {
            if (err) {
                console.error(err);
                return res.status(500).send("Database Error: " + err.sqlMessage);
            }

            db.query(totalRevenueSql, (err, revenueResults) => {
                if (err) {
                    console.error(err);
                    return res.status(500).send("Database Error: " + err.sqlMessage);
                }

                db.query(topProductSql, (err, topProductResults) => {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("Database Error: " + err.sqlMessage);
                    }

                    const totalOrders = orderResults[0].totalOrders || 0;
                    const totalRevenue = revenueResults[0].totalRevenue || 0;
                    const topProduct = topProductResults.length > 0 ? topProductResults[0].name : 'No orders yet';

                    res.render('AdminDashboard', {
                        menuItems: menuResults,
                        totalOrders,
                        totalRevenue,
                        topProduct,
                        adminProfile: global.adminProfile
                    });
                });
            });
        });
    });
});

/* --- MANAGE MENU PAGE --- */
router.get('/ManageMenu', ensureAdminAuth, function(req, res, next) {
    const sql = "SELECT * FROM menu_items ORDER BY created_at DESC";
    db.query(sql, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database Error: " + err.sqlMessage);
        }
        res.render('ManageMenu', { menuItems: results });
    });
});

router.get('/manage-menu', ensureAdminAuth, function(req, res) {
    res.redirect('/ManageMenu');
});

/* --- NEW POST ROUTE: FIXES THE 404 ERROR --- */
// This matches your form action: /admin/add-item
router.post('/admin/add-item', ensureAdminAuth, upload.single('productImage'), function(req, res) {
    // Note: Use the exact 'name' attributes from your form inputs here
    const { itemName, category, priceRegular, priceLarge } = req.body;
    
    // Use the newly uploaded filename, or a placeholder if empty
    const imageName = req.file ? req.file.filename : 'placeholder.jpg';

    const sql = "INSERT INTO menu_items (name, category, image, priceRegular, priceLarge) VALUES (?, ?, ?, ?, ?)";
    const values = [itemName, category, imageName, priceRegular, priceLarge];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error("Insert Error:", err);
            return res.status(500).send("Database Error while adding item");
        }
        console.log("New Item Added!");
        res.redirect('/admin'); // Redirect back to dashboard to see changes
    });
});

/* --- CATEGORY ROUTES --- */

// 1. Espresso Route
router.get('/menu/espresso', function(req, res, next) {
  db.query('SELECT * FROM menu_items WHERE category = "Espresso"', (err, results) => {
    if (err) return res.status(500).send(err);
    res.render('Espresso', { 
      title: 'Espresso Menu',
      category: 'Espresso',
      items: results 
    }); 
  });
});

// 2. Latte Route
router.get('/menu/latte', function(req, res, next) {
  db.query('SELECT * FROM menu_items WHERE category = "Latte"', (err, results) => {
    if (err) return res.status(500).send(err);
    res.render('Latte', { 
      title: 'Latte Menu',
      category: 'Latte', 
      items: results 
    }); 
  });
});

// 3. Cold Brew Route
router.get('/menu/coldbrew', function(req, res, next) {
  db.query('SELECT * FROM menu_items WHERE category = "Cold Brew"', (err, results) => {
    if (err) return res.status(500).send(err);
    res.render('ColdBrew', { 
      title: 'Cold Brew Menu', 
      category: 'Cold Brew', 
      items: results 
    });
  });
});

// Alias for old route variant
router.get('/menu/cold-brew', function(req, res, next) {
  res.redirect('/menu/coldbrew');
});

// 4. Bakery Route (UPDATED)
router.get('/menu/bakery', function(req, res, next) {
  db.query('SELECT * FROM menu_items WHERE category = "Bakery"', (err, results) => {
    if (err) return res.status(500).send(err);
    res.render('Bakery', { 
      title: 'Bakery Menu', 
      category: 'Bakery', 
      items: results 
    });
  });
});





// 1. FIXED DELETE ROUTE (Matches EJS form action)
router.post('/admin/delete/:id', ensureAdminAuth, (req, res) => {
    const id = req.params.id;
    const sql = "DELETE FROM menu_items WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Delete Error");
        }
        res.redirect('/admin');
    });
});

// 2. FIXED UPDATE ROUTE (Handles Image + Matches Body Names)
router.post('/admin/update-item/:id', ensureAdminAuth, upload.single('productImage'), (req, res) => {
    const id = req.params.id;
    const { itemName, category, priceRegular, priceLarge } = req.body;
    
    // Check if a new image was uploaded
    if (req.file) {
        const imageName = req.file.filename;
        const sql = "UPDATE menu_items SET name=?, category=?, priceRegular=?, priceLarge=?, image=? WHERE id=?";
        db.query(sql, [itemName, category, priceRegular, priceLarge, imageName, id], (err, result) => {
            if (err) throw err;
            res.redirect('/admin');
        });
    } else {
        // Update without changing the image
        const sql = "UPDATE menu_items SET name=?, category=?, priceRegular=?, priceLarge=? WHERE id=?";
        db.query(sql, [itemName, category, priceRegular, priceLarge, id], (err, result) => {
            if (err) throw err;
            res.redirect('/admin');
        });
    }
});



// GET Cart Page
router.get('/cart', (req, res) => {
    // Initialize cart in session if it doesn't exist
    if (!req.session.cart) {
        req.session.cart = [];
    }
    
    const cartItems = req.session.cart;
    const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    res.render('cart', { cartItems: cartItems, totalAmount: totalAmount });
});

// POST Add to Cart
router.post('/cart/add', (req, res) => {
    const productId = parseInt(req.body.productId, 10);
    const quantity = parseInt(req.body.quantity, 10) || 1;
    
    // Initialize cart in session if it doesn't exist
    if (!req.session.cart) {
        req.session.cart = [];
    }
    
    // Fetch product from database
    const sql = "SELECT id, name, image, priceRegular FROM menu_items WHERE id = ?";
    db.query(sql, [productId], (err, results) => {
        if (err) {
            console.error("Database error:", err);
            return res.status(500).send("Error adding item to cart");
        }
        
        if (!results || results.length === 0) {
            return res.status(404).send("Item not found");
        }
        
        const product = results[0];
        
        // Check if item already exists in cart
        const existingItem = req.session.cart.find(item => item.id === product.id);
        
        if (existingItem) {
            // Update quantity if item exists
            existingItem.quantity += quantity;
        } else {
            // Add new item to cart
            req.session.cart.push({
                id: product.id,
                name: product.name,
                image: product.image,
                price: product.priceRegular,
                quantity: quantity
            });
        }
        
        // Save session and redirect to cart
        req.session.save(() => {
            res.redirect('/cart');
        });
    });
});

// POST Remove from Cart
router.post('/cart/remove', (req, res) => {
    const productId = parseInt(req.body.productId, 10);
    
    if (req.session.cart) {
        req.session.cart = req.session.cart.filter(item => item.id !== productId);
        req.session.save(() => {
            res.redirect('/cart');
        });
    } else {
        res.redirect('/cart');
    }
});

// POST Update Cart Quantity
router.post('/cart/update', (req, res) => {
    const productId = parseInt(req.body.productId, 10);
    const quantity = parseInt(req.body.quantity, 10);

    if (!req.session.cart || !Array.isArray(req.session.cart)) {
        return res.status(400).send('Cart not found');
    }

    const cartItem = req.session.cart.find(item => item.id === productId);
    if (!cartItem) {
        return res.status(404).send('Item not found in cart');
    }

    cartItem.quantity = quantity > 0 ? quantity : 1;
    req.session.save(() => {
        res.json({ success: true });
    });
});

// GET Checkout Page
router.get('/checkout', (req, res) => {
    // Initialize cart in session if it doesn't exist
    if (!req.session.cart) {
        req.session.cart = [];
    }
    
    const cartItems = req.session.cart;
    const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = 500; // Fixed shipping cost
    const total = subtotal + shipping;
    
    res.render('checkout', { 
        cartItems: cartItems, 
        subtotal: subtotal,
        shipping: shipping,
        total: total,
        totalAmount: subtotal,
        orderSuccess: false,
        orderDetails: null
    });
});

// POST Place Order
router.post('/place-order', (req, res) => {
    const { email, firstName, lastName, address, city, state, zip, phone, paymentMethod } = req.body;
    
    // Validate cart
    if (!req.session.cart || req.session.cart.length === 0) {
        return res.status(400).send('Your cart is empty');
    }
    
    const cartItems = req.session.cart;
    const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const orderNumber = `ORD-${Date.now()}`;
    const customerName = `${firstName} ${lastName}`;
    
    const insertOrderSql = `INSERT INTO orders (order_number, customer_name, email, address, city, state, zip, phone, payment_method, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const orderValues = [orderNumber, customerName, email, address, city, state || '', zip, phone, paymentMethod, totalAmount];
    
    db.query(insertOrderSql, orderValues, (err, result) => {
        if (err) {
            console.error('Error saving order:', err);
            return res.status(500).send('Could not save order');
        }
        
        const orderId = result.insertId;
        const orderItems = cartItems.map(item => [orderId, item.id, item.name, item.quantity, item.price, item.price * item.quantity]);
        const insertItemsSql = `INSERT INTO order_items (order_id, menu_item_id, name, quantity, price, total) VALUES ?`;
        
        db.query(insertItemsSql, [orderItems], (err) => {
            if (err) {
                console.error('Error saving order items:', err);
                return res.status(500).send('Could not save order items');
            }

            req.session.cart = [];
            req.session.save(() => {
                res.render('checkout', { 
                    orderSuccess: true, 
                    orderDetails: {
                        email,
                        firstName,
                        lastName,
                        address,
                        city,
                        state,
                        zip,
                        phone,
                        cartItems,
                        totalAmount,
                        paymentMethod,
                        orderNumber
                    },
                    cartItems: [],
                    totalAmount: 0,
                    subtotal: 0,
                    shipping: 500,
                    total: 500
                });
            });
        });
    });
});


router.get('/orderAhead', (req, res) => {
    const sql = "SELECT * FROM menu_items"; // Fetch everything
    db.query(sql, (err, results) => {
        if (err) {
            console.error("Database error:", err);
            return res.status(500).send("Error fetching items");
        }
        // Pass the results to the 'orderAhead' ejs file
        res.render('orderAhead', { items: results, title: 'Order Ahead' });
    });
});

// GET single item details page
router.get('/item-details/:id', (req, res) => {
    const itemId = req.params.id;
    const sql = "SELECT * FROM menu_items WHERE id = ?";
    db.query(sql, [itemId], (err, results) => {
        if (err) {
            console.error("Database error:", err);
            return res.status(500).send("Error fetching item details");
        }
        if (!results || results.length === 0) {
            return res.status(404).send("Item not found");
        }
        res.render('orderitem', { product: results[0] });
    });
});

// Legacy order link alias
router.get('/order/:id', (req, res) => {
    res.redirect(`/item-details/${req.params.id}`);
});


/* --- REST OF YOUR ROUTES --- */

router.get('/about', function(req, res, next) {
  res.render('AboutUs', { title: 'About Us' }); 
});

router.get('/orders', function(req, res, next) {
  const sql = `
    SELECT
      o.id,
      o.order_number,
      o.customer_name,
      o.total,
      o.status,
      o.created_at,
      GROUP_CONCAT(CONCAT(oi.quantity, 'x ', oi.name) SEPARATOR ', ') AS items
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `;

  const totalIncomeSql = "SELECT SUM(total) as totalIncome FROM orders";

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching orders:', err);
      return res.status(500).send('Unable to load orders');
    }

    db.query(totalIncomeSql, (err, incomeResults) => {
      if (err) {
        console.error('Error fetching total income:', err);
        return res.status(500).send('Unable to load revenue data');
      }

      const totalOrders = results.length;
      const pendingOrders = results.filter(order => order.status.toLowerCase() === 'pending').length;
      const totalIncome = incomeResults[0].totalIncome || 0;

      res.render('orders', {
        title: 'Orders Management',
        orders: results,
        totalOrders,
        pendingOrders,
        totalIncome
      });
    });
  });
});

router.get('/orders/:id', function(req, res, next) {
  const orderId = req.params.id;
  const sql = `
    SELECT
      o.id,
      o.order_number,
      o.customer_name,
      o.email,
      o.address,
      o.city,
      o.state,
      o.zip,
      o.phone,
      o.payment_method,
      o.status,
      o.total,
      o.created_at,
      oi.quantity,
      oi.name AS item_name,
      oi.price,
      oi.total AS item_total
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
    WHERE o.id = ?
  `;

  db.query(sql, [orderId], (err, results) => {
    if (err) {
      console.error('Error fetching order details:', err);
      return res.status(500).send('Unable to load order details');
    }

    if (!results || results.length === 0) {
      return res.status(404).send('Order not found');
    }

    const order = {
      id: results[0].id,
      order_number: results[0].order_number,
      customer_name: results[0].customer_name,
      email: results[0].email,
      address: results[0].address,
      city: results[0].city,
      state: results[0].state,
      zip: results[0].zip,
      phone: results[0].phone,
      payment_method: results[0].payment_method,
      status: results[0].status,
      total: results[0].total,
      created_at: results[0].created_at,
      items: results.map(row => ({
        name: row.item_name,
        quantity: row.quantity,
        price: row.price,
        total: row.item_total
      }))
    };

    res.render('orderDetail', {
      title: 'Order Detail',
      order
    });
  });
});

router.get('/contact', function(req, res, next) {
  res.render('Contact', { title: 'Contact Us' });
});




router.get('/admin/messages', (req, res) => {
    const sql = "SELECT * FROM messages ORDER BY created_at DESC";
    
    db.query(sql, (err, results) => {
        if (err) throw err;
        res.render('admin-messages', { messages: results });
    });
});

module.exports = router;