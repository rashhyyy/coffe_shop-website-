const mysql = require('mysql2');

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'addingmachine', // your MySQL password
  database: 'coffee_shop'
});

connection.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err);
    return;
  }
  console.log('Connected to MySQL');

  const createAdminCredentialsTable = `
    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(100) DEFAULT 'Store Manager',
      phone VARCHAR(50),
      location VARCHAR(255),
      bio TEXT,
      image VARCHAR(500),
      initials VARCHAR(10),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;

  const createMessagesTable = `
    CREATE TABLE IF NOT EXISTS messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      subject VARCHAR(255),
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;

  // Create admin credentials table
  connection.query(createAdminCredentialsTable, (err) => {
    if (err) {
      console.error('Could not create admin_credentials table:', err);
      return;
    }
    console.log('Admin credentials table ready');

    // Check if default admin exists, if not insert it
    const checkAdminSql = "SELECT COUNT(*) as count FROM admin_credentials";
    connection.query(checkAdminSql, (err, results) => {
      if (err) {
        console.error('Could not check admin credentials:', err);
        return;
      }
      
      if (results[0].count === 0) {
        const insertDefaultAdminSql = `
          INSERT INTO admin_credentials (name, email, password, role, phone, location, bio, initials)
          VALUES ('Rush Gamage', 'rush@gmail.com', '12345', 'Store Manager', '+94 701 234 567', 'Sri Lanka', 'Managing the daily operations and digital presence of The Tavern.', 'RG')
        `;
        connection.query(insertDefaultAdminSql, (err) => {
          if (err) {
            console.error('Could not insert default admin:', err);
            return;
          }
          console.log('Default admin credentials inserted');
        });
      }
    });
  });

  connection.query(createMessagesTable, (err) => {
    if (err) {
      console.error('Could not create messages table:', err);
      return;
    }
    console.log('Messages table ready');
  });
});

module.exports = connection;